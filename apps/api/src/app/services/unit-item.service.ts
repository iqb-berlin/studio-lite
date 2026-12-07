import { Logger } from '@nestjs/common';
import {
  UnitItemDto, UnitItemInViewDto, UnitItemMetadataDto, UnitItemWithMetadataDto
} from '@studio-lite-lib/api-dto';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager, Raw, Repository, SelectQueryBuilder
} from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import {
  byText, reconcileProfilesByProfileId
} from '@studio-lite/shared-code';
import UnitItem from '../entities/unit-item.entity';
import { UnitItemMetadataService } from './unit-item-metadata.service';
import { ItemCommentService } from './item-comment.service';
import UnitCommentUnitItem from '../entities/unit-comment-unit-item.entity';
import { ItemUuidLookup } from '../interfaces/item-uuid-lookup.interface';
import { inChunks } from '../utils/in-chunks';

/**
 * The items of a unit: reading them (with or without their metadata, which is much the more
 * expensive read), adding, updating and removing one, and the item metadata that hangs off them.
 *
 * {@link compare} is what a save is built on: incoming items are sorted into unchanged, removed and
 * added, so an edit keeps the uuids of the items that stayed -- comments and notes point at them.
 */
export class UnitItemService {
  private readonly logger = new Logger(UnitItemService.name);

  constructor(
    @InjectRepository(UnitItem)
    private unitItemRepository: Repository<UnitItem>,
    private unitItemMetadataService: UnitItemMetadataService,
    private itemCommentService: ItemCommentService
  ) {}

  // When a transactional manager is passed the write joins that transaction;
  // otherwise the injected repository (default connection) is used.
  private repo(manager?: EntityManager): Repository<UnitItem> {
    return manager ? manager.getRepository(UnitItem) : this.unitItemRepository;
  }

  /**
   * All items of all workspaces, for the admin view. Each carries its unit and workspace, because
   * the view links to the unit, and a unit's address in the frontend is `/a/<workspace>/<unit>`
   * (#1698).
   */
  async getAll(): Promise<UnitItemInViewDto[]> {
    return (await this.itemsInView().getMany()).map(UnitItemService.inView);
  }

  async findAllForGroup(workspaceGroupId: number): Promise<UnitItemInViewDto[]> {
    return (await this.itemsInView()
      .where('workspace.groupId = :workspaceGroupId', { workspaceGroupId })
      .getMany()
    ).map(UnitItemService.inView);
  }

  /**
   * The items with of their unit only what {@link inView} reads. Loaded as a relation, each unit
   * came with its coding scheme, variables and metadata, and all of them at once (#2288).
   */
  private itemsInView(): SelectQueryBuilder<UnitItem> {
    return this.unitItemRepository.createQueryBuilder('item')
      .leftJoin('item.unit', 'unit')
      .addSelect(['unit.id', 'unit.key', 'unit.name', 'unit.workspaceId'])
      .leftJoin('unit.workspace', 'workspace')
      .addSelect(['workspace.id', 'workspace.name']);
  }

  /**
   * An item as the admin and the group admin views show it: with the key and name of its unit and
   * the id and name of its workspace. The loaded unit itself is left out: neither view reads it.
   */
  private static inView({ unit, ...item }: UnitItem): UnitItemInViewDto {
    return {
      ...item,
      unitKey: unit?.key || '',
      unitName: unit?.name || '',
      workspaceId: unit?.workspaceId || 0,
      workspaceName: unit?.workspace?.name || ''
    };
  }

  /**
   * The items of a unit by `id`, which is the item id as its author typed it: in dictionary order,
   * those without an id last -- the order the frontend sorts them in (#1872).
   */
  async getAllByUnitId(unitId: number, manager?: EntityManager): Promise<UnitItemDto[]> {
    return (await this.repo(manager).find({ where: { unitId: unitId } }))
      .sort(byText(item => item.id, true));
  }

  async getOneByUuid(uuid: string, manager?: EntityManager): Promise<UnitItemDto> {
    return this.repo(manager).findOneBy({ uuid: uuid });
  }

  /** Whether the item is one of the unit's -- false as well for an item that does not exist. */
  async isInUnit(uuid: string, unitId: number): Promise<boolean> {
    return this.unitItemRepository.exists({ where: { uuid: uuid, unitId: unitId } });
  }

  /** The items of all the given units, without their metadata, in one query. */
  async getAllByUnitIds(unitIds: number[], manager?: EntityManager): Promise<UnitItemDto[]> {
    if (!unitIds.length) return [];
    return this.repo(manager).find({ where: { unitId: Raw(unitId => `${unitId} = ANY(:unitIds)`, { unitIds }) } });
  }

  /**
   * The items of all the given units with their metadata, sorted by `id` as {@link getAllByUnitId}
   * sorts them. Two queries, where {@link getAllByUnitIdWithMetadata} asks once per item (#2288).
   */
  async getAllByUnitIdsWithMetadata(unitIds: number[]): Promise<UnitItemWithMetadataDto[]> {
    const items = (await this.getAllByUnitIds(unitIds)).sort(byText(item => item.id, true));
    const profiles = await this.unitItemMetadataService.getAllByItemIds(items.map(item => item.uuid));
    const profilesOf = new Map<string, UnitItemMetadataDto[]>();
    profiles.forEach(profile => profilesOf.set(
      profile.unitItemUuid, [...(profilesOf.get(profile.unitItemUuid) ?? []), profile]
    ));
    return items.map(item => ({ ...item, profiles: profilesOf.get(item.uuid) ?? [] }));
  }

  async getAllByUnitIdWithMetadata(unitId: number, manager?: EntityManager): Promise<UnitItemWithMetadataDto[]> {
    return Promise.all((await this.getAllByUnitId(unitId, manager))
      .map(async item => ({
        ...item,
        profiles: await this.unitItemMetadataService.getAllByItemId(item.uuid, manager)
      }))
    );
  }

  /**
   * Sorts the items of a save against the stored ones: `unchanged` are incoming items with a key the
   * unit has, `removed` the stored ones the save no longer names, `added` incoming items without a
   * key. An incoming key the unit does not have -- an item of another unit, or one deleted since --
   * is `unknown`, and neither updated nor created. It used to count as unchanged, and the item it
   * named was updated wherever it was (#1816).
   */
  static compare<T>(
    savedItems: T[],
    newItems: T[],
    key: string
  ): { unchanged: T[]; removed: T[]; added: T[]; unknown: T[] } {
    const savedIds = savedItems
      .map(item => item[key])
      .filter(id => id !== undefined);
    const newIds = newItems
      .map(item => item[key])
      .filter(id => id !== undefined);
    const unchanged = newItems
      .filter(item => item[key] !== undefined && savedIds.includes(item[key]));
    const unknown = newItems
      .filter(item => item[key] !== undefined && !savedIds.includes(item[key]));
    const removed = savedItems
      .filter(item => item[key] !== undefined && !newIds.includes(item[key]));
    const added = newItems
      .filter(item => item[key] === undefined);
    return {
      unchanged, removed, added, unknown
    };
  }

  async updateItem(uuid: string, item: UnitItemWithMetadataDto, manager?: EntityManager): Promise<void> {
    const updateItem = await this.getOneByUuid(uuid, manager);
    if (updateItem) {
      // The item stays in its unit: a unitId in the body used to move it there (#1816).
      const { profiles, unitId, ...unitItem } = item;
      await this.repo(manager).update(uuid, this.toColumnValues(unitItem, manager));
      await this.reconcileItemProfiles(uuid, profiles || [], manager);
    }
  }

  /**
   * A save may carry keys that are not (or no longer) entity columns: a client still holding item
   * objects from before a field was dropped, or a legacy metadata blob that stores the internal
   * shape verbatim. TypeORM's update() throws EntityPropertyNotFoundError on unknown property
   * paths, which would fail the whole metadata save, so keep only mapped columns. create()
   * (addItem) already ignores unknown keys.
   */
  private toColumnValues(
    item: Omit<UnitItemWithMetadataDto, 'profiles'>,
    manager?: EntityManager
  ): QueryDeepPartialEntity<UnitItem> {
    const columnNames = new Set(this.repo(manager).metadata.columns.map(column => column.propertyName));
    return Object.fromEntries(
      Object.entries(item).filter(([key]) => columnNames.has(key))
    ) as QueryDeepPartialEntity<UnitItem>;
  }

  // Reconcile item metadata by profileId (the profile form re-emits without the
  // row id), so an edit updates the existing row instead of delete + re-insert.
  private async reconcileItemProfiles(
    uuid: string,
    profiles: UnitItemMetadataDto[],
    manager?: EntityManager
  ): Promise<void> {
    const existingProfiles = await this.unitItemMetadataService.getAllByItemId(uuid, manager);
    await reconcileProfilesByProfileId(existingProfiles, profiles, {
      remove: id => this.unitItemMetadataService.removeItemMetadata(id, manager),
      update: (id, metadata) => this.unitItemMetadataService.updateItemMetadata(id, metadata, manager),
      add: metadata => this.unitItemMetadataService.addItemMetadata(uuid, metadata, manager)
    });
  }

  /** Marks which profile of the metadata of the units' items is the current one (#2288), within the transaction. */
  async patchItemMetadataCurrentProfile(
    unitIds: number[],
    itemProfile: string,
    manager?: EntityManager
  ): Promise<void> {
    const items = await this.getAllByUnitIds(unitIds, manager);
    await this.unitItemMetadataService.patchCurrentProfile(items.map(item => item.uuid), itemProfile, manager);
  }

  async addItem(unitId: number, item: UnitItemWithMetadataDto, manager?: EntityManager): Promise<string> {
    item.unitId = unitId;
    const { uuid, ...itemWithoutUuid } = item;
    const newItem = this.repo(manager).create(itemWithoutUuid);
    await this.repo(manager).save(newItem);
    if (item.profiles) {
      await Promise.all(item.profiles
        .map(profile => this.unitItemMetadataService
          .addItemMetadata(newItem.uuid, profile, manager)));
    }
    return newItem.uuid;
  }

  /**
   * The items of a unit just created, with their profiles: one statement for the items and one for the profiles,
   * where each was written on its own (#2299). In packages, so that none carries more parameters than
   * PostgreSQL takes. The uuids are given here rather than by the database, so that it is certain which old
   * uuid became which; the columns are named for that, since TypeORM leaves out a generated one.
   */
  async addItemsOfNewUnit(unitId: number, items: UnitItemWithMetadataDto[]): Promise<ItemUuidLookup[]> {
    const added = items.map(({ uuid, profiles, ...item }) => ({
      oldUuid: uuid,
      row: this.unitItemRepository.create({ ...item, unitId, uuid: crypto.randomUUID() }),
      profiles: profiles ?? []
    }));
    const columns = this.unitItemRepository.metadata.columns.map(column => column.propertyPath);
    await inChunks(added.map(({ row }) => row), 1000).reduce(
      (written, chunk) => written.then(() => this.unitItemRepository.createQueryBuilder()
        .insert()
        .into(UnitItem, columns)
        .values(chunk)
        .execute()
        .then(() => undefined)),
      Promise.resolve()
    );
    await this.unitItemMetadataService.addItemsMetadata(added.flatMap(({ row, profiles }) => profiles
      .map(metadata => ({ unitItemUuid: row.uuid, metadata }))));
    return added.map(({ row, oldUuid }) => ({ oldUuid, newUuid: row.uuid }));
  }

  async removeItem(uuid: string, manager?: EntityManager): Promise<void> {
    await this.repo(manager).delete(uuid);
  }

  async findItemCommentsByUnitId(unitId: number): Promise<UnitCommentUnitItem[]> {
    return this.itemCommentService.findItemCommentsByUnitId(unitId);
  }
}
