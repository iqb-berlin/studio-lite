import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnitItemMetadataDto } from '@studio-lite-lib/api-dto';
import { UnitItemMetadataService } from './unit-item-metadata.service';
import UnitItemMetadata from '../entities/unit-item-metadata.entity';

describe('UnitItemMetadataService', () => {
  let service: UnitItemMetadataService;
  let repository: Repository<UnitItemMetadata>;

  const mockRepository = {
    find: jest.fn(),
    findBy: jest.fn(),
    exists: jest.fn(),
    create: jest.fn(),
    insert: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnitItemMetadataService,
        {
          provide: getRepositoryToken(UnitItemMetadata),
          useValue: mockRepository
        }
      ]
    }).compile();

    service = module.get<UnitItemMetadataService>(UnitItemMetadataService);
    repository = module.get<Repository<UnitItemMetadata>>(getRepositoryToken(UnitItemMetadata));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // The database answers in the order it finds the rows, and a profile written anew may be found later (#2503)
  describe('reading the profiles of items', () => {
    it('should give those of an item in the order they were created (#2503)', async () => {
      mockRepository.findBy.mockResolvedValue([{ id: 8, profileId: 'b' }, { id: 7, profileId: 'a' }]);

      expect((await service.getAllByItemId('uuid-1')).map(profile => profile.profileId)).toEqual(['a', 'b']);
    });

    it('should give those of several items in the order they were created (#2503)', async () => {
      mockRepository.findBy.mockResolvedValue([
        { id: 9, unitItemUuid: 'uuid-2' }, { id: 3, unitItemUuid: 'uuid-1' }, { id: 5, unitItemUuid: 'uuid-2' }
      ]);

      expect((await service.getAllByItemIds(['uuid-1', 'uuid-2'])).map(profile => profile.id)).toEqual([3, 5, 9]);
    });
  });

  describe('isOfItem', () => {
    it('should ask for the row of the item', async () => {
      mockRepository.exists.mockResolvedValue(true);

      expect(await service.isOfItem(5, 'uuid-1')).toBe(true);
      expect(repository.exists).toHaveBeenCalledWith({ where: { id: 5, unitItemUuid: 'uuid-1' } });
    });
  });

  describe('addItemMetadata', () => {
    it('should add new metadata', async () => {
      const uuid = 'uuid-1';
      const dto = {
        id: 0, profileId: 'profile1', key: 'key1', value: 'val1', unitItemUuid: ''
      } as UnitItemMetadataDto;
      const createdEntity = { ...dto, unitItemUuid: uuid, id: 123 } as UnitItemMetadata;

      mockRepository.create.mockReturnValue(createdEntity);
      mockRepository.save.mockResolvedValue(createdEntity);

      const result = await service.addItemMetadata(uuid, dto);

      expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ profileId: 'profile1' }));
      expect(repository.save).toHaveBeenCalledWith(createdEntity);
      expect(result).toBe(123);
    });
  });

  // #2299: the profiles of the items of a new unit were written one by one
  describe('addItemsMetadata', () => {
    it('should write the profiles of new items with one statement, hidden and dated unless they say', async () => {
      mockRepository.create.mockImplementation(row => row);
      mockRepository.insert.mockResolvedValue({});
      const createdAt = new Date('2024-01-01T00:00:00Z');

      await service.addItemsMetadata([
        { unitItemUuid: 'u-1', metadata: { id: 9, profileId: 'p', unitItemUuid: 'old' } as UnitItemMetadataDto },
        { unitItemUuid: 'u-2', metadata: { profileId: 'q', order: 0, createdAt } as UnitItemMetadataDto }
      ]);

      expect(mockRepository.insert).toHaveBeenCalledTimes(1);
      expect(mockRepository.insert).toHaveBeenCalledWith([
        {
          profileId: 'p', unitItemUuid: 'u-1', order: -1, createdAt: expect.any(Date), changedAt: expect.any(Date)
        },
        {
          profileId: 'q', unitItemUuid: 'u-2', order: 0, createdAt, changedAt: expect.any(Date)
        }
      ]);
    });

    it('should write nothing for items without profiles', async () => {
      await service.addItemsMetadata([]);

      expect(mockRepository.insert).not.toHaveBeenCalled();
    });
  });

  describe('updateItemMetadata', () => {
    it('should update existing metadata', async () => {
      const id = 123;
      const dto = {
        id: 123, profileId: 'p1', key: 'k1', value: 'v2', unitItemUuid: 'uuid-1'
      } as UnitItemMetadataDto;

      mockRepository.update.mockResolvedValue({ affected: 1 });

      const result = await service.updateItemMetadata(id, dto);

      expect(repository.update).toHaveBeenCalledWith(
        id,
        expect.objectContaining({ profileId: 'p1', changedAt: expect.any(Date) })
      );
      expect(result).toBe(id);
    });

    it('should leave the row with its item, whatever unitItemUuid the payload names (#1816)', async () => {
      mockRepository.update.mockResolvedValue({ affected: 1 });

      await service.updateItemMetadata(123, { id: 123, profileId: 'p1', unitItemUuid: 'other' } as UnitItemMetadataDto);

      expect(repository.update).toHaveBeenCalledWith(123, expect.not.objectContaining({ unitItemUuid: 'other' }));
    });
  });
});
