import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnitItemMetadataDto, UnitItemWithMetadataDto } from '@studio-lite-lib/api-dto';
import { UnitItemService } from './unit-item.service';
import UnitItem from '../entities/unit-item.entity';
import { UnitItemMetadataService } from './unit-item-metadata.service';
import { ItemCommentService } from './item-comment.service';

describe('UnitItemService', () => {
  let service: UnitItemService;
  let repository: Repository<UnitItem>;
  let unitItemMetadataService: UnitItemMetadataService;

  // the items of the admin views are read with a query builder (#2288)
  const itemsQuery = {
    leftJoin: jest.fn(),
    addSelect: jest.fn(),
    where: jest.fn(),
    getMany: jest.fn()
  };
  const mockRepository = {
    createQueryBuilder: jest.fn(() => itemsQuery),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    exists: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    // updateItem filters the payload against the mapped columns
    metadata: {
      columns: [
        'uuid', 'id', 'order', 'locked', 'position', 'unitId', 'variableId',
        'variableReadOnlyId', 'description', 'createdAt', 'changedAt'
      ].map(propertyName => ({ propertyName, propertyPath: propertyName }))
    }
  };

  const mockUnitItemMetadataService = {
    getAllByItemId: jest.fn(),
    getAllByItemIds: jest.fn(),
    patchCurrentProfile: jest.fn(),
    updateItemMetadata: jest.fn(),
    removeItemMetadata: jest.fn(),
    addItemMetadata: jest.fn(),
    addItemsMetadata: jest.fn()
  };

  const mockItemCommentService = {
    findItemCommentsByUnitId: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnitItemService,
        {
          provide: getRepositoryToken(UnitItem),
          useValue: mockRepository
        },
        {
          provide: UnitItemMetadataService,
          useValue: mockUnitItemMetadataService
        },
        {
          provide: ItemCommentService,
          useValue: mockItemCommentService
        }
      ]
    }).compile();

    service = module.get<UnitItemService>(UnitItemService);
    repository = module.get<Repository<UnitItem>>(getRepositoryToken(UnitItem));
    unitItemMetadataService = module.get<UnitItemMetadataService>(UnitItemMetadataService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getAll', () => {
    beforeEach(() => {
      itemsQuery.leftJoin.mockReturnValue(itemsQuery);
      itemsQuery.addSelect.mockReturnValue(itemsQuery);
      itemsQuery.where.mockReturnValue(itemsQuery);
    });

    // The admin view links each item to its unit, and a unit's address is /a/<workspace>/<unit>;
    // without the workspace the link used the unit id in its place (#1698).
    it('should return every item with its unit and workspace', async () => {
      const items = [{
        uuid: 'u1',
        unitId: 136421,
        unit: {
          key: 'M1',
          name: 'Mathe 1',
          workspaceId: 42,
          workspace: { name: 'Mathematik' }
        }
      }] as unknown as UnitItem[];
      itemsQuery.getMany.mockResolvedValue(items);

      const result = await service.getAll();

      expect(result).toEqual([{
        uuid: 'u1',
        unitId: 136421,
        unitKey: 'M1',
        unitName: 'Mathe 1',
        workspaceId: 42,
        workspaceName: 'Mathematik'
      }]);
    });

    it('should not hand on the loaded unit itself', async () => {
      itemsQuery.getMany.mockResolvedValue([{
        uuid: 'u1',
        unit: { key: 'M1', scheme: '{"variableCodings":[]}', workspace: { name: 'W' } }
      }] as unknown as UnitItem[]);

      const [result] = await service.getAll();

      expect(result).not.toHaveProperty('unit');
    });

    it('should fall back to empty values for an item without a unit', async () => {
      itemsQuery.getMany.mockResolvedValue([{ uuid: 'u2' }] as UnitItem[]);

      const [result] = await service.getAll();

      expect(result).toEqual(expect.objectContaining({
        unitKey: '',
        unitName: '',
        workspaceId: 0,
        workspaceName: ''
      }));
    });
  });

  describe('getAllByUnitIds', () => {
    it('should not query for an empty list', async () => {
      mockRepository.find.mockClear();

      expect(await service.getAllByUnitIds([])).toEqual([]);
      expect(repository.find).not.toHaveBeenCalled();
    });
  });

  describe('isInUnit', () => {
    it('should ask for the item in the unit', async () => {
      mockRepository.exists.mockResolvedValue(true);

      expect(await service.isInUnit('uuid-1', 10)).toBe(true);
      expect(repository.exists).toHaveBeenCalledWith({ where: { uuid: 'uuid-1', unitId: 10 } });
    });
  });

  describe('getAllByUnitId', () => {
    const idsOf = (items: { id?: string }[]) => items.map(item => item.id);

    beforeEach(() => {
      mockRepository.find.mockResolvedValue(['10', '', 'b', '9', 'A'].map(id => ({ id } as UnitItem)));
    });

    // the order the frontend sorts items in, so that both list them alike (#1872)
    it('should sort the items by id as a dictionary does, those without an id last', async () => {
      expect(idsOf(await service.getAllByUnitId(1))).toEqual(['9', '10', 'A', 'b', '']);
      expect(mockRepository.find).toHaveBeenCalledWith({ where: { unitId: 1 } });
    });
  });

  describe('getAllByUnitIdWithMetadata', () => {
    it('should return items with metadata', async () => {
      const unitId = 1;
      const items = [{ uuid: 'uuid-1' }] as UnitItem[];
      const metadata = [{ id: 1, unitItemUuid: 'uuid-1' }] as UnitItemMetadataDto[];

      mockRepository.find.mockResolvedValue(items);
      mockUnitItemMetadataService.getAllByItemId.mockResolvedValue(metadata);

      const result = await service.getAllByUnitIdWithMetadata(unitId);

      expect(result[0].profiles).toEqual(metadata);
    });
  });

  // Two queries for the items of many units and their profiles, where each item asked for its own (#2288).
  describe('getAllByUnitIdsWithMetadata', () => {
    it('should give each item its own profiles, the items sorted by id', async () => {
      mockRepository.find.mockResolvedValue([
        { uuid: 'u10', id: '10', unitId: 1 }, { uuid: 'u9', id: '9', unitId: 1 }, { uuid: 'u2', id: 'x', unitId: 2 }
      ] as UnitItem[]);
      mockUnitItemMetadataService.getAllByItemIds.mockResolvedValue([
        { id: 1, unitItemUuid: 'u10' }, { id: 2, unitItemUuid: 'u9' }, { id: 3, unitItemUuid: 'u10' }
      ] as UnitItemMetadataDto[]);

      const items = await service.getAllByUnitIdsWithMetadata([1, 2]);

      expect(items.map(({ uuid, profiles }) => ({ uuid, profiles: profiles.map(profile => profile.id) }))).toEqual([
        { uuid: 'u9', profiles: [2] },
        { uuid: 'u10', profiles: [1, 3] },
        { uuid: 'u2', profiles: [] }
      ]);
      expect(mockUnitItemMetadataService.getAllByItemIds).toHaveBeenCalledWith(['u9', 'u10', 'u2']);
    });
  });

  describe('updateItem', () => {
    it('should sync item metadata by profileId, preserving row identity', async () => {
      // The client re-emits profiles without their row id but keeps the profileId.
      const uuid = 'uuid-1';
      const inputItem = {
        uuid,
        profiles: [{ profileId: 'p1', unitItemUuid: uuid }]
      } as UnitItemWithMetadataDto;

      const existingItem = { uuid } as UnitItem;
      const existingProfiles = [
        { id: 2, profileId: 'p1', unitItemUuid: uuid },
        { id: 3, profileId: 'p2', unitItemUuid: uuid }
      ] as UnitItemMetadataDto[];

      mockRepository.findOneBy.mockResolvedValue(existingItem);
      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockUnitItemMetadataService.getAllByItemId.mockResolvedValue(existingProfiles);

      await service.updateItem(uuid, inputItem);

      expect(repository.update).toHaveBeenCalled();
      // p1 matches an existing row -> update it (identity kept), never re-inserted
      expect(unitItemMetadataService.updateItemMetadata)
        .toHaveBeenCalledWith(2, expect.objectContaining({ id: 2, profileId: 'p1' }), undefined);
      expect(unitItemMetadataService.addItemMetadata).not.toHaveBeenCalled();
      // p2 is no longer present -> removed
      expect(unitItemMetadataService.removeItemMetadata).toHaveBeenCalledWith(3, undefined);
    });

    it('should not move the item into the unit a unitId in the body names (#1816)', async () => {
      const uuid = 'uuid-1';
      mockRepository.findOneBy.mockResolvedValue({ uuid, unitId: 1 } as UnitItem);
      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockUnitItemMetadataService.getAllByItemId.mockResolvedValue([]);

      await service.updateItem(uuid, { uuid, id: 'item_1', unitId: 99 } as UnitItemWithMetadataDto);

      expect(repository.update).toHaveBeenCalledWith(uuid, expect.not.objectContaining({ unitId: 99 }));
      expect(repository.update).toHaveBeenCalledWith(uuid, expect.objectContaining({ id: 'item_1' }));
    });

    it('inserts an item profile that has no stored counterpart', async () => {
      const uuid = 'uuid-1';
      const inputItem = {
        uuid,
        profiles: [{ profileId: 'p-new', unitItemUuid: uuid }]
      } as UnitItemWithMetadataDto;

      mockRepository.findOneBy.mockResolvedValue({ uuid } as UnitItem);
      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockUnitItemMetadataService.getAllByItemId.mockResolvedValue([]);

      await service.updateItem(uuid, inputItem);

      expect(unitItemMetadataService.addItemMetadata)
        .toHaveBeenCalledWith(uuid, expect.objectContaining({ profileId: 'p-new' }), undefined);
      expect(unitItemMetadataService.removeItemMetadata).not.toHaveBeenCalled();
    });

    it('drops keys that are not mapped columns', async () => {
      const uuid = 'uuid-1';
      // a client or legacy metadata blob may still carry the dropped `weighting`
      // field; TypeORM's update() would throw on the unknown property path
      const inputItem = {
        uuid,
        description: 'Notiz',
        weighting: 2,
        profiles: []
      } as unknown as UnitItemWithMetadataDto;

      mockRepository.findOneBy.mockResolvedValue({ uuid } as UnitItem);
      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockUnitItemMetadataService.getAllByItemId.mockResolvedValue([]);

      await service.updateItem(uuid, inputItem);

      expect(repository.update).toHaveBeenCalledWith(uuid, { uuid, description: 'Notiz' });
    });
  });

  describe('patchItemMetadataCurrentProfile', () => {
    it('should mark the current profile in the metadata of all items of the units', async () => {
      mockRepository.find.mockResolvedValue([{ uuid: 'u1' }, { uuid: 'u2' }] as UnitItem[]);

      await service.patchItemMetadataCurrentProfile([1, 2], 'p1');

      expect(unitItemMetadataService.patchCurrentProfile).toHaveBeenCalledWith(['u1', 'u2'], 'p1', undefined);
    });
  });

  describe('addItem', () => {
    it('should add item and metadata', async () => {
      const unitId = 1;
      const itemDto = { uuid: 'new-uuid', profiles: [{ id: 0 }] } as UnitItemWithMetadataDto;
      const savedItem = { ...itemDto, uuid: 'real-uuid' };

      mockRepository.create.mockReturnValue(savedItem);
      mockRepository.save.mockResolvedValue(savedItem);

      const result = await service.addItem(unitId, itemDto);

      expect(repository.create).toHaveBeenCalled();
      expect(repository.save).toHaveBeenCalled();
      expect(unitItemMetadataService.addItemMetadata).toHaveBeenCalled();
      expect(result).toBe('real-uuid');
    });
  });

  // #2299: each item, and each of its profiles, was written on its own
  describe('addItemsOfNewUnit', () => {
    const insert = {
      insert: jest.fn(),
      into: jest.fn(),
      values: jest.fn(),
      execute: jest.fn()
    };

    beforeEach(() => {
      insert.insert.mockReturnValue(insert);
      insert.into.mockReturnValue(insert);
      insert.values.mockReturnValue(insert);
      insert.execute.mockResolvedValue({});
      mockRepository.create.mockImplementation(row => row);
    });

    it('should write the items with one statement, each with a new uuid, and name it by the old one', async () => {
      mockRepository.createQueryBuilder.mockReturnValueOnce(insert as unknown as typeof itemsQuery);

      const lookups = await service.addItemsOfNewUnit(5, [
        { uuid: 'old-1', id: 'item_1', profiles: [{ profileId: 'p' }] },
        { uuid: 'old-2', id: 'item_2' }
      ] as UnitItemWithMetadataDto[]);

      expect(insert.values).toHaveBeenCalledTimes(1);
      const [[rows]] = insert.values.mock.calls as [UnitItem[]][];
      expect(rows).toEqual([
        { id: 'item_1', unitId: 5, uuid: rows[0].uuid },
        { id: 'item_2', unitId: 5, uuid: rows[1].uuid }
      ]);
      expect(new Set([rows[0].uuid, rows[1].uuid, 'old-1', 'old-2']).size).toBe(4);
      // the database would generate it, and TypeORM leave it out, were it not named
      expect(insert.into).toHaveBeenCalledWith(UnitItem, expect.arrayContaining(['uuid', 'id', 'unitId']));
      expect(lookups).toEqual([
        { oldUuid: 'old-1', newUuid: rows[0].uuid },
        { oldUuid: 'old-2', newUuid: rows[1].uuid }
      ]);
      expect(unitItemMetadataService.addItemsMetadata).toHaveBeenCalledWith([
        { unitItemUuid: rows[0].uuid, metadata: { profileId: 'p' } }
      ]);
    });

    it('should write nothing for a unit without items', async () => {
      expect(await service.addItemsOfNewUnit(5, [])).toEqual([]);
      expect(insert.execute).not.toHaveBeenCalled();
    });
  });

  describe('compare (static)', () => {
    it('should compare lists correctly', () => {
      const saved = [{ id: 1 }, { id: 2 }];
      const newer = [{ id: 1 }, { id: 3 }];
      const result = UnitItemService.compare(saved, newer, 'id');
      expect(result.removed).toEqual([{ id: 2 }]);
      expect(result.unchanged).toEqual([{ id: 1 }]);
      expect(result.added).toEqual([]);
    });

    it('should not count a key the unit does not have as unchanged, but as unknown (#1816)', () => {
      const result = UnitItemService.compare([{ id: 1 }], [{ id: 1 }, { id: 9 }, { name: 'neu' }], 'id');
      expect(result.unchanged).toEqual([{ id: 1 }]);
      expect(result.unknown).toEqual([{ id: 9 }]);
      expect(result.added).toEqual([{ name: 'neu' }]);
      expect(result.removed).toEqual([]);
    });
  });
});
