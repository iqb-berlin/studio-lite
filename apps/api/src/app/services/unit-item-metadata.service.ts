import { Logger } from '@nestjs/common';
import { UnitItemMetadataDto } from '@studio-lite-lib/api-dto';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Raw, Repository } from 'typeorm';
import { HIDDEN_PROFILE_ORDER, orderFromCurrent, profileIdsMatch } from '@studio-lite/shared-code';
import UnitItemMetadata from '../entities/unit-item-metadata.entity';
import { idsByProfile } from '../utils/ids-by-profile';
import { inChunks } from '../utils/in-chunks';

/**
 * The metadata rows of items -- the same CRUD as {@link UnitMetadataService} one level down, over
 * {@link UnitItemMetadata}, and equally transaction-aware.
 */
export class UnitItemMetadataService {
  private readonly logger = new Logger(UnitItemMetadataService.name);

  constructor(
    @InjectRepository(UnitItemMetadata)
    private unitItemMetadataRepository: Repository<UnitItemMetadata>
  ) {}

  // When a transactional manager is passed the write joins that transaction;
  // otherwise the injected repository (default connection) is used.
  private repo(manager?: EntityManager): Repository<UnitItemMetadata> {
    return manager ? manager.getRepository(UnitItemMetadata) : this.unitItemMetadataRepository;
  }

  /**
   * The profiles of an item in the order they were created. Unsorted, the rows came in the order the database
   * found them in, and that changes when rows are written anew, as a change of the current profile does (#2503).
   */
  async getAllByItemId(unitItemUuid: string, manager?: EntityManager): Promise<UnitItemMetadataDto[]> {
    return (await this.repo(manager).findBy({ unitItemUuid: unitItemUuid })).sort((a, b) => a.id - b.id);
  }

  /**
   * The metadata rows of all the given items, in one query where {@link getAllByItemId} asks once
   * per item (#2288), in the order they were created (#2503). The uuids go as one array: a workspace
   * can have more items than a query takes parameters.
   */
  async getAllByItemIds(unitItemUuids: string[]): Promise<UnitItemMetadataDto[]> {
    if (!unitItemUuids.length) return [];
    return (await this.unitItemMetadataRepository.findBy({
      unitItemUuid: Raw(uuid => `${uuid} = ANY(:unitItemUuids)`, { unitItemUuids })
    })).sort((a, b) => a.id - b.id);
  }

  /**
   * Marks which profile of the items' metadata is the current one, the rows of each profile in one
   * statement -- see `UnitMetadataService.patchMetadataCurrentProfile` (#2288).
   */
  async patchCurrentProfile(unitItemUuids: string[], itemProfile: string, manager?: EntityManager): Promise<void> {
    if (!unitItemUuids.length) return;
    const profiles = await this.repo(manager).find({
      where: { unitItemUuid: Raw(uuid => `${uuid} = ANY(:unitItemUuids)`, { unitItemUuids }) },
      select: { id: true, profileId: true }
    });
    const changedAt = new Date();
    await Promise.all(idsByProfile(profiles).map(({ profileId, ids }) => this.repo(manager).update(
      { id: Raw(id => `${id} = ANY(:ids)`, { ids }) },
      { profileId, order: orderFromCurrent(profileIdsMatch(profileId, itemProfile)), changedAt }
    )));
  }

  /** Whether the metadata row is one of the item's -- false as well for a row that does not exist. */
  async isOfItem(id: number, unitItemUuid: string): Promise<boolean> {
    return this.unitItemMetadataRepository.exists({ where: { id: id, unitItemUuid: unitItemUuid } });
  }

  async addItemMetadata(unitItemUuid: string, metadata: UnitItemMetadataDto, manager?: EntityManager): Promise<number> {
    const newItemMetadata = this.repo(manager)
      .create(UnitItemMetadataService.newRow(unitItemUuid, metadata, new Date()));
    await this.repo(manager).save(newItemMetadata);
    return newItemMetadata.id;
  }

  /**
   * The profiles of items just created, one statement for all of them where each was written on its own
   * (#2299). In packages, so that none carries more parameters than PostgreSQL takes.
   */
  async addItemsMetadata(rows: { unitItemUuid: string, metadata: UnitItemMetadataDto }[]): Promise<void> {
    const now = new Date();
    const newRows = rows.map(({ unitItemUuid, metadata }) => this.unitItemMetadataRepository
      .create(UnitItemMetadataService.newRow(unitItemUuid, metadata, now)));
    await inChunks(newRows, 1000).reduce(
      (written, chunk) => written.then(() => this.unitItemMetadataRepository.insert(chunk).then(() => undefined)),
      Promise.resolve()
    );
  }

  /**
   * A new metadata row of the item. created_at and changed_at are NOT NULL columns without a DB default and the
   * client cannot supply them (the profile form re-emits without them), so they are set here -- otherwise the
   * INSERT violates NOT NULL. `order` defaults to -1 (hidden) when the client omits it.
   */
  private static newRow(
    unitItemUuid: string,
    metadata: UnitItemMetadataDto,
    now: Date
  ): Omit<UnitItemMetadataDto, 'id'> {
    const { id, ...metadataWithoutId } = metadata;
    return {
      ...metadataWithoutId,
      unitItemUuid,
      order: metadataWithoutId.order ?? HIDDEN_PROFILE_ORDER,
      createdAt: metadataWithoutId.createdAt ?? now,
      changedAt: now
    };
  }

  /**
   * Overwrites the row with this id. It stays with its item: a `unitItemUuid` in the payload -- the
   * metadata save passes on what the client sent -- used to hang it on any item (#1816).
   */
  async updateItemMetadata(id: number, metadata: UnitItemMetadataDto, manager?: EntityManager): Promise<number> {
    const { unitItemUuid, ...values } = metadata;
    await this.repo(manager).update(id, { ...values, changedAt: new Date() });
    return id;
  }

  async removeItemMetadata(id: number, manager?: EntityManager): Promise<void> {
    await this.repo(manager).delete(id);
  }
}
