import { Logger } from '@nestjs/common';
import {
  ProfileValues,
  TopConcept,
  UnitFullMetadataDto,
  UnitItemWithMetadataDto,
  UnitMetadataDto,
  UnitMetadataValues
} from '@studio-lite-lib/api-dto';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager, Raw, Repository
} from 'typeorm';
import {
  HIDDEN_PROFILE_ORDER, orderFromCurrent, profileIdsMatch, reconcileProfilesByProfileId, toW3idProfileId
} from '@studio-lite/shared-code';
import UnitMetadata from '../entities/unit-metadata.entity';
import Unit from '../entities/unit.entity';
import Workspace from '../entities/workspace.entity';
import { UnitItemService } from './unit-item.service';
import { MetadataProfileService } from './metadata-profile.service';
import { UnitMetadataToDeleteService } from './unit-metadata-to-delete.service';
import { UnitNotFoundException } from '../exceptions/unit-not-found.exception';
import { ItemUuidLookup } from '../interfaces/item-uuid-lookup.interface';
import { ensureValueAsText } from '../utils/metadata-value-as-text';
import { groupedByUnit } from '../utils/grouped-by-unit';
import { idsByProfile } from '../utils/ids-by-profile';
import {
  StoredProfile, fieldTextsOf, profilesOf, vocabularyUrlsInUse, withTermLabels
} from '../utils/metadata-field-texts';
import { MetadataVocabularyService } from './metadata-vocabulary.service';

// Dedupes profile lookups within a single request (a units list shares the same
// profiles across units). Caches the pending promise so parallel unit reads
// under Promise.all reuse one DB fetch instead of each firing its own.
export type ProfileFetchCache = Map<string, ReturnType<MetadataProfileService['getStoredMetadataProfileFromDb']>>;
type VocabularyFetchCache =
  Map<string, ReturnType<MetadataVocabularyService['getStoredMetadataVocabularyFromDb']>>;

/** The stored profiles and vocabularies one request reads, shared by every unit it reads. */
export interface MetadataReadCache {
  profiles: ProfileFetchCache;
  vocabularies: VocabularyFetchCache;
}

export function newMetadataReadCache(): MetadataReadCache {
  return { profiles: new Map(), vocabularies: new Map() };
}

function cached<T>(cache: Map<string, Promise<T>>, key: string, read: () => Promise<T>): Promise<T> {
  let pending = cache.get(key);
  if (!pending) {
    pending = read();
    cache.set(key, pending);
  }
  return pending;
}

/**
 * The metadata of units: the rows of {@link UnitMetadata}, one per unit and profile, and above them
 * reading, saving and copying a unit's whole metadata -- its profiles and its items.
 *
 * Metadata has two homes and this service knows which one holds the truth for a given unit: the
 * older jsonb column on {@link Unit}, or the normalized tables, once the unit carries the marker
 * {@link UnitMetadataToDelete}. Reads ask the marker first; the write path fills the tables and
 * sets the marker in the same transaction.
 *
 * The row CRUD takes an optional EntityManager, because the whole metadata of a unit is written in
 * one transaction. What the write has to supply itself is written at {@link addMetadata}.
 */
export class UnitMetadataService {
  private readonly logger = new Logger(UnitMetadataService.name);

  constructor(
    @InjectRepository(UnitMetadata)
    private unitMetadataRepository: Repository<UnitMetadata>,
    @InjectRepository(Unit)
    private unitsRepository: Repository<Unit>,
    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
    private unitItemService: UnitItemService,
    private unitMetadataToDeleteService: UnitMetadataToDeleteService,
    private metadataProfileService: MetadataProfileService,
    private metadataVocabularyService: MetadataVocabularyService
  ) {}

  // When a transactional manager is passed the write joins that transaction;
  // otherwise the injected repository (default connection) is used.
  private repo(manager?: EntityManager): Repository<UnitMetadata> {
    return manager ? manager.getRepository(UnitMetadata) : this.unitMetadataRepository;
  }

  /**
   * The profiles of a unit in the order they were created. Unsorted, the rows came in the order the database
   * found them in, and that changes when rows are written anew, as a change of the current profile does (#2503).
   */
  async getAllByUnitId(unitId: number, manager?: EntityManager): Promise<UnitMetadataDto[]> {
    return (await this.repo(manager).findBy({ unitId: unitId })).sort((a, b) => a.id - b.id);
  }

  /** The unit-level profiles of all the given units, in one query, in the order they were created (#2503). */
  async getAllByUnitIds(unitIds: number[]): Promise<UnitMetadataDto[]> {
    if (!unitIds.length) return [];
    return (await this.unitMetadataRepository.findBy({
      unitId: Raw(unitId => `${unitId} = ANY(:unitIds)`, { unitIds })
    })).sort((a, b) => a.id - b.id);
  }

  async addMetadata(unitId: number, metadata: UnitMetadataDto, manager?: EntityManager): Promise<number> {
    const newMetadata = this.repo(manager).create(UnitMetadataService.newRow(unitId, metadata, new Date()));
    await this.repo(manager).save(newMetadata);
    return newMetadata.id;
  }

  /**
   * A new metadata row of the unit. created_at and changed_at are NOT NULL columns without a DB default and the
   * client cannot supply them (the profile form re-emits without them), so they are set here -- otherwise the
   * INSERT violates NOT NULL. `order` defaults to -1 (hidden) when the client omits it.
   */
  private static newRow(unitId: number, metadata: UnitMetadataDto, now: Date): Omit<UnitMetadataDto, 'id'> {
    const { id, ...metadataWithoutId } = metadata;
    return {
      ...metadataWithoutId,
      unitId,
      order: metadataWithoutId.order ?? HIDDEN_PROFILE_ORDER,
      createdAt: metadataWithoutId.createdAt ?? now,
      changedAt: now
    };
  }

  /**
   * Overwrites the row with this id. It stays with its unit: a `unitId` in the payload -- the
   * metadata save passes on what the client sent -- used to hang it on any unit (#1816).
   */
  async updateMetadata(id: number, metadata: UnitMetadataDto, manager?: EntityManager): Promise<number> {
    const { unitId, ...values } = metadata;
    await this.repo(manager).update(id, { ...values, changedAt: new Date() });
    return id;
  }

  async removeMetadata(id: number, manager?: EntityManager): Promise<void> {
    await this.repo(manager).delete(id);
  }

  async getModifiedMetadataForUnit(
    unit: Unit,
    workspace: Workspace,
    cache: MetadataReadCache = newMetadataReadCache()
  ): Promise<Unit> {
    unit.metadata = await this.currentMetadata(unit, workspace, cache);
    return unit;
  }

  /**
   * The metadata of one unit, wherever they are held -- as the properties have always read them. The
   * tables alone answer nothing for a unit not saved since they came in 12.0.0: its metadata are still
   * in its column, and a tab showing none would have the next save write over them (#2200).
   */
  async findOnesCurrentMetadata(unitId: number, workspaceId: number): Promise<UnitFullMetadataDto> {
    const unit = await this.unitsRepository.findOne({
      where: { id: unitId, workspaceId: workspaceId },
      select: { id: true, metadata: true }
    });
    if (!unit) throw new UnitNotFoundException(unitId, workspaceId, 'GET');
    const workspace = await this.workspaceRepository.findOne({ where: { id: workspaceId } });
    return await this.currentMetadata(unit, workspace) as unknown as UnitFullMetadataDto;
  }

  /**
   * Writes the unit's metadata on their own, and answers them as stored: the items the save created
   * come with their uuids, so that the next save names them as existing ones (#1830, #2200). It sets
   * when and by whom the metadata were last changed, as a save of the properties does.
   */
  async patchMetadataOfUnit(
    unitId: number,
    workspaceId: number,
    metadata: UnitMetadataValues,
    userName: string | null
  ): Promise<UnitFullMetadataDto> {
    await this.patchMetadata(unitId, metadata, userName);
    await this.unitsRepository.update(unitId, {
      lastChangedMetadata: new Date(),
      lastChangedMetadataUser: userName
    });
    return this.findOnesCurrentMetadata(unitId, workspaceId);
  }

  /** The current metadata of one unit, as {@link findAllCurrentMetadata} gives them. */
  private async currentMetadata(
    unit: Pick<Unit, 'id' | 'metadata'>,
    workspace: Workspace | null,
    cache: MetadataReadCache = newMetadataReadCache()
  ): Promise<UnitMetadataValues> {
    return (await this.findAllCurrentMetadata([unit], workspace, cache)).get(unit.id);
  }

  /**
   * The current metadata of units of one workspace: from the tables once a unit carries the marker,
   * its items sorted by `id`; else from its column with the workspace's current profiles marked. The
   * texts of the values are resolved in both. Four queries for all the units, where each unit used
   * to ask for its marker, its profiles, its items and every item's profiles (#2288).
   */
  async findAllCurrentMetadata(
    units: Pick<Unit, 'id' | 'metadata'>[],
    workspace: Workspace | null,
    cache: MetadataReadCache = newMetadataReadCache()
  ): Promise<Map<number, UnitMetadataValues>> {
    const marked = await this.unitMetadataToDeleteService.findMarkedUnitIds(units.map(unit => unit.id));
    const [profiles, items] = await Promise.all([
      this.getAllByUnitIds([...marked]),
      this.unitItemService.getAllByUnitIdsWithMetadata([...marked])
    ]);
    const profilesByUnit = groupedByUnit(profiles);
    const itemsByUnit = groupedByUnit(items);
    return new Map(await Promise.all(units.map(async unit => [
      unit.id,
      await this.resolveValueAsText(
        marked.has(unit.id) ?
          {
            profiles: profilesByUnit.get(unit.id) ?? [],
            items: (itemsByUnit.get(unit.id) ?? []) as unknown as UnitMetadataValues['items']
          } :
          UnitMetadataService.setCurrentProfiles(
            workspace?.settings?.unitMDProfile,
            workspace?.settings?.itemMDProfile,
            unit.metadata as UnitMetadataValues
          ),
        cache
      )
    ] as const)));
  }

  static setCurrentProfiles(
    unitProfile: string, itemProfile: string, metadata: UnitMetadataValues
  ): UnitMetadataValues {
    if (!metadata) return metadata;
    return {
      ...metadata,
      ...(metadata.profiles && {
        profiles: metadata.profiles.map(profile => UnitMetadataService.setCurrentProfile(unitProfile, profile))
      }),
      ...(metadata.items && {
        items: metadata.items.map(item => ({
          ...item,
          ...(item.profiles && {
            profiles: item.profiles.map(profile => UnitMetadataService.setCurrentProfile(itemProfile, profile))
          })
        }))
      })
    };
  }

  // Also canonicalizes the profile id to its w3id form (#1570). setCurrentProfiles
  // sits on every path that reads or writes a metadata block — the units read
  // (including the legacy unit.metadata blob, which the 19.0.0 migration deliberately
  // leaves alone: rewriting its two nested profile arrays in jsonb would be the
  // riskiest statement of the changelog, for data that is canonical on every read
  // anyway and moves into the normalized tables on the next save), the metadata
  // save, the unit copy and the import — so a single rewrite
  // here is what makes the form, hideNumbering and the export agree on one
  // spelling even for units whose metadata was never re-saved.
  private static setCurrentProfile<T extends ProfileValues>(profileId: string, profile: T): T {
    return {
      ...profile,
      profileId: toW3idProfileId(profile.profileId),
      order: orderFromCurrent(profileIdsMatch(profile.profileId, profileId))
    };
  }

  // Applies valueAsText (incl. hideNumbering) for display. The hideNumbering
  // flags come from the stored profile definitions, so vocabulary numbering is
  // suppressed consistently in every read-only view that consumes valueAsText.
  // The names, terms and yes/no texts in every language the stored profiles and
  // vocabularies have replace the copy stored with the values (#2207).
  private async resolveValueAsText(
    metadata: UnitMetadataValues,
    cache: MetadataReadCache = newMetadataReadCache()
  ): Promise<UnitMetadataValues> {
    const profiles = await this.readStoredProfiles(metadata, cache.profiles);
    const texts = fieldTextsOf(profiles);
    const concepts = await this.readStoredVocabularies(vocabularyUrlsInUse(metadata, texts), cache.vocabularies);
    return ensureValueAsText(metadata, UnitMetadataService.hideNumberingOf(profiles), withTermLabels(texts, concepts));
  }

  /**
   * Builds profileId -> entryId -> hideNumbering from the DB-stored profile definitions of every
   * profile referenced by the metadata (unit and item profiles). DB-only reads keep this cheap on
   * list endpoints. Public so the XML export can fold the numbering back the same way (see
   * toLegacyMetadataBlob).
   */
  async buildHideNumberingMap(
    metadata: UnitMetadataValues | undefined,
    profileCache: ProfileFetchCache = new Map()
  ): Promise<Record<string, Record<string, boolean>>> {
    return UnitMetadataService.hideNumberingOf(await this.readStoredProfiles(metadata, profileCache));
  }

  // The stored definition of every profile the metadata refers to (unit and item profiles), by id.
  private async readStoredProfiles(
    metadata: UnitMetadataValues | undefined,
    profileCache: ProfileFetchCache
  ): Promise<Record<string, StoredProfile>> {
    if (!metadata) return {};
    const profileIds = new Set<string>();
    profilesOf(metadata).forEach(profile => {
      if (profile.profileId) profileIds.add(profile.profileId);
    });
    const profiles: Record<string, StoredProfile> = {};
    await Promise.all([...profileIds].map(async profileId => {
      const profile = await cached(
        profileCache,
        profileId,
        () => this.metadataProfileService.getStoredMetadataProfileFromDb(profileId)
      );
      if (profile?.groups) profiles[profileId] = profile;
    }));
    return profiles;
  }

  // The stored concept tree of every vocabulary named, by its URL; a vocabulary not stored is left out.
  private async readStoredVocabularies(
    urls: string[],
    vocabularyCache: VocabularyFetchCache
  ): Promise<Record<string, TopConcept[] | null>> {
    const concepts: Record<string, TopConcept[] | null> = {};
    await Promise.all(urls.map(async url => {
      const vocabulary = await cached(
        vocabularyCache,
        url,
        () => this.metadataVocabularyService.getStoredMetadataVocabularyFromDb(url)
      );
      if (vocabulary) concepts[url] = vocabulary.hasTopConcept;
    }));
    return concepts;
  }

  private static hideNumberingOf(
    profiles: Record<string, StoredProfile>
  ): Record<string, Record<string, boolean>> {
    const map: Record<string, Record<string, boolean>> = {};
    Object.entries(profiles).forEach(([profileId, profile]) => {
      const entryMap: Record<string, boolean> = {};
      profile.groups.forEach(group => (group.entries ?? []).forEach(entry => {
        const parameters = entry.parameters as { hideNumbering?: boolean } | null;
        if (parameters?.hideNumbering) entryMap[entry.id] = true;
      }));
      map[profileId] = entryMap;
    });
    return map;
  }

  // Reconcile unit metadata by profileId (the profile form re-emits without the
  // row id), so an edit updates the existing row instead of delete + re-insert.
  async patchUnitMetadata(unitId: number, profiles: UnitMetadataDto[], manager?: EntityManager): Promise<void> {
    const existingProfiles = await this.getAllByUnitId(unitId, manager);
    await reconcileProfilesByProfileId(existingProfiles, profiles, {
      remove: id => this.removeMetadata(id, manager),
      update: (id, metadata) => this.updateMetadata(id, metadata, manager),
      add: metadata => this.addMetadata(unitId, metadata, manager)
    });
  }

  /**
   * Brings the unit's items in line with a save. An item the save names by a uuid the unit does not
   * have -- another unit's, or one deleted since -- is left alone and logged: it used to be updated
   * wherever it was (#1816). Skipping rather than refusing keeps a save that raced a deletion.
   */
  async patchItemsMetadata(
    unitId: number,
    items: UnitItemWithMetadataDto[],
    manager?: EntityManager,
    userName?: string | null
  ): Promise<void> {
    const itemsToUpdate = await this.unitItemService.getAllByUnitIdWithMetadata(unitId, manager);
    const {
      unchanged, removed, added, unknown
    } = UnitItemService.compare(itemsToUpdate, items, 'uuid');
    if (unknown.length) {
      this.logger.warn(`Metadata save of unit ${unitId} by ${userName || 'unknown user'} names items ` +
        `the unit does not have, left alone: ${unknown.map(item => item.uuid).join(', ')}`);
    }
    await Promise.all([
      ...unchanged.map(item => this.unitItemService.updateItem(item.uuid, item, manager)),
      ...removed.map(item => this.unitItemService.removeItem(item.uuid, manager)),
      ...added.map(item => this.unitItemService.addItem(unitId, item, manager))
    ]);
  }

  /**
   * The whole metadata of a unit just created, by the import or as a copy: its profiles, its items and their
   * profiles, each with one statement, one after the other, and last the marker that the tables hold it (#2299).
   * Each was written on its own before, every one in a transaction of its own. The items get new uuids; the
   * lookup says which old one became which, for the comments and notes that name them.
   *
   * Takes the internal write shape: the ids and uuids it carries are replaced -- hence the casts at the DTO
   * boundary below.
   */
  async copyItemsWithMetadata(
    unitId: number,
    metadata: UnitMetadataValues
  ): Promise<ItemUuidLookup[]> {
    const now = new Date();
    const profiles = (metadata.profiles || []).map(profile => this.unitMetadataRepository
      .create(UnitMetadataService.newRow(unitId, profile as UnitMetadataDto, now)));
    if (profiles.length) await this.unitMetadataRepository.insert(profiles);
    const itemUuids = await this.unitItemService
      .addItemsOfNewUnit(unitId, (metadata.items || []) as unknown as UnitItemWithMetadataDto[]);
    await this.unitMetadataToDeleteService.upsertOneForUnit(unitId);
    return itemUuids;
  }

  /**
   * The whole metadata save runs in one transaction so a mid-sequence failure (e.g. a constraint
   * error on one profile) rolls back every write instead of leaving the unit's profiles/items
   * half-updated.
   *
   * The profile form re-emits profiles without `order`, so the current profile must be flagged here
   * from the workspace settings — otherwise a newly stored profile keeps the -1 (hidden) insert
   * default and, because the read path uses the normalized tables (permanent
   * unit_metadata_to_delete marker) without re-deriving, it would be read back as hidden.
   */
  async patchMetadata(unitId: number, metadata: UnitMetadataValues, userName?: string | null): Promise<void> {
    const unit = await this.unitsRepository.findOne({ where: { id: unitId } });
    if (!unit) throw new UnitNotFoundException(unitId, 0, 'PATCH');
    const workspace = await this.workspaceRepository.findOne({ where: { id: unit.workspaceId } });
    const withOrder = UnitMetadataService.setCurrentProfiles(
      workspace?.settings?.unitMDProfile,
      workspace?.settings?.itemMDProfile,
      metadata
    );
    const profiles = withOrder.profiles || [];
    const items = withOrder.items || [];
    await this.unitsRepository.manager.transaction(async manager => {
      await this.patchUnitMetadata(unitId, profiles as UnitMetadataDto[], manager);
      await this.patchItemsMetadata(unitId, items as unknown as UnitItemWithMetadataDto[], manager, userName);
      await this.unitMetadataToDeleteService.upsertOneForUnit(unitId, manager);
    });
  }

  /**
   * Marks in the tables which profile of the units' metadata, and of their items' metadata, is the
   * current one. The rows of one profile are written together, with the profile id in its w3id
   * spelling and the time of the change, as the update of each single row wrote them (#2288).
   * Matched with `profileIdsMatch` and not in the query: a profile can be stored in either spelling.
   * With a `manager`, within its transaction: moving a unit writes this together with the unit (#2334).
   */
  async patchMetadataCurrentProfile(
    unitIds: number[],
    unitProfile: string = '',
    itemProfile: string = '',
    manager?: EntityManager
  ): Promise<void> {
    if (!unitIds.length) return;
    const repository = manager ? manager.getRepository(UnitMetadata) : this.unitMetadataRepository;
    const profiles = await repository.find({
      where: { unitId: Raw(unitId => `${unitId} = ANY(:unitIds)`, { unitIds }) },
      select: { id: true, profileId: true }
    });
    const changedAt = new Date();
    await Promise.all(idsByProfile(profiles).map(({ profileId, ids }) => repository.update(
      { id: Raw(id => `${id} = ANY(:ids)`, { ids }) },
      { profileId, order: orderFromCurrent(profileIdsMatch(profileId, unitProfile)), changedAt }
    )));
    await this.unitItemService.patchItemMetadataCurrentProfile(unitIds, itemProfile, manager);
  }

  async getMetadataOfUnit(unit: Unit, createFrom: number): Promise<UnitMetadataValues> {
    const unitMetadataToDelete = await this.unitMetadataToDeleteService.getOneByUnit(createFrom);
    if (unitMetadataToDelete) {
      // the read DTO is a runtime superset of the internal write shape; only
      // the index signature of ItemsMetadataValues blocks direct assignment
      return await this.findOnesMetadata(createFrom) as unknown as UnitMetadataValues;
    }
    return this.resolveValueAsText(unit.metadata as UnitMetadataValues);
  }

  async findOnesMetadata(
    unitId: number,
    cache: MetadataReadCache = newMetadataReadCache()
  ): Promise<UnitFullMetadataDto> {
    const metadata: UnitMetadataValues = {
      profiles: await this.getAllByUnitId(unitId),
      items: await this.unitItemService
        .getAllByUnitIdWithMetadata(unitId) as unknown as UnitMetadataValues['items']
    };
    return await this.resolveValueAsText(metadata, cache) as unknown as UnitFullMetadataDto;
  }
}
