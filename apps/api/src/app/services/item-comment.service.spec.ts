import { Test, TestingModule } from '@nestjs/testing';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ItemCommentService } from './item-comment.service';
import UnitCommentUnitItem from '../entities/unit-comment-unit-item.entity';
import UnitComment from '../entities/unit-comment.entity';
import UnitItem from '../entities/unit-item.entity';
import { UnitCommentNotFoundException } from '../exceptions/unit-comment-not-found.exception';
import { UnitItemNotFoundException } from '../exceptions/unit-item-not-found.exception';
import { UnitLockService } from './unit-lock.service';
import { UnitLockedException } from '../exceptions/unit-locked.exception';

describe('ItemCommentService', () => {
  let service: ItemCommentService;
  let unitCommentUnitItemRepository: DeepMocked<Repository<UnitCommentUnitItem>>;
  let unitCommentsRepository: DeepMocked<Repository<UnitComment>>;
  let unitItemRepository: DeepMocked<Repository<UnitItem>>;
  let unitLockService: DeepMocked<UnitLockService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ItemCommentService,
        {
          provide: getRepositoryToken(UnitCommentUnitItem),
          useValue: createMock<Repository<UnitCommentUnitItem>>()
        },
        {
          provide: getRepositoryToken(UnitComment),
          useValue: createMock<Repository<UnitComment>>()
        },
        {
          provide: getRepositoryToken(UnitItem),
          useValue: createMock<Repository<UnitItem>>()
        },
        {
          provide: UnitLockService,
          useValue: createMock<UnitLockService>()
        }
      ]
    }).compile();

    service = module.get<ItemCommentService>(ItemCommentService);
    unitCommentUnitItemRepository = module.get(getRepositoryToken(UnitCommentUnitItem));
    unitCommentsRepository = module.get(getRepositoryToken(UnitComment));
    unitItemRepository = module.get(getRepositoryToken(UnitItem));
    unitLockService = module.get(UnitLockService);
  });

  describe('createCommentItemConnection', () => {
    it('should throw exception if comment not found', async () => {
      unitCommentsRepository.findOne.mockResolvedValue(null);
      await expect(service.createCommentItemConnection(1, 'uuid', 1))
        .rejects.toThrow(UnitCommentNotFoundException);
    });

    it('should look the item up in the unit only (#1815)', async () => {
      unitCommentsRepository.findOne.mockResolvedValue(new UnitComment());
      unitItemRepository.findOne.mockResolvedValue(null);

      await expect(service.createCommentItemConnection(3, 'uuid-of-another-unit', 1))
        .rejects.toThrow(UnitItemNotFoundException);
      expect(unitItemRepository.findOne).toHaveBeenCalledWith({ where: { uuid: 'uuid-of-another-unit', unitId: 3 } });
    });

    it('should return commentId if connection already exists', async () => {
      unitCommentsRepository.findOne.mockResolvedValue(new UnitComment());
      unitItemRepository.findOne.mockResolvedValue(new UnitItem());
      unitCommentUnitItemRepository.findOne.mockResolvedValue(new UnitCommentUnitItem());

      const result = await service.createCommentItemConnection(1, 'uuid', 1);
      expect(result).toBe(1);
    });

    it('should create new connection', async () => {
      unitCommentsRepository.findOne.mockResolvedValue(new UnitComment());
      unitItemRepository.findOne.mockResolvedValue(new UnitItem());
      unitCommentUnitItemRepository.findOne.mockResolvedValue(null);
      unitCommentUnitItemRepository.create.mockReturnValue(new UnitCommentUnitItem());

      const result = await service.createCommentItemConnection(1, 'uuid', 1);
      expect(result).toBe(1);
      expect(unitCommentUnitItemRepository.save).toHaveBeenCalled();
    });
  });

  describe('compare', () => {
    it('should return unchanged, removed, added', () => {
      const savedItems = [
        { unitItemUuid: '1' },
        { unitItemUuid: '2' }
      ] as UnitCommentUnitItem[];
      const newUuids = ['2', '3'];

      const result = ItemCommentService.compare(savedItems, newUuids);
      expect(result.unchanged).toEqual(['2']);
      expect(result.removed).toEqual(['1']);
      expect(result.added).toEqual(['3']);
    });
  });

  describe('updateCommentItems', () => {
    it('should handle removals and additions', async () => {
      const savedItems = [
        { unitItemUuid: '1' },
        { unitItemUuid: '2' }
      ] as UnitCommentUnitItem[];

      unitCommentUnitItemRepository.find.mockResolvedValue(savedItems);

      // mocks for creating/removing connections
      // using spyOn on service instance is tricky because methods are async and we are inside test
      // but we can mock repository methods called by create/remove

      // However, createCommentItemConnection and removeCommentItemConnection are public methods of the service.
      // To test updateCommentItems, we should ideally spy on these methods.

      const removeSpy = jest.spyOn(service, 'removeCommentItemConnection').mockResolvedValue(undefined);
      const createSpy = jest.spyOn(service, 'createCommentItemConnection').mockResolvedValue(1);

      await service.updateCommentItems(1, 1, ['2', '3']);

      expect(removeSpy).toHaveBeenCalledWith('1', 1);
      expect(createSpy).toHaveBeenCalledWith(1, '3', 1);
    });

    // #2384: the item was deleted while the comment was written; the comment is kept without it
    it('should answer the items the unit does not have, and point the comment at the others', async () => {
      unitCommentUnitItemRepository.find.mockResolvedValue([]);
      jest.spyOn(service, 'createCommentItemConnection').mockImplementation(async (unitId, uuid) => {
        if (uuid === 'gone') throw new UnitItemNotFoundException(uuid, 'createCommentItemConnection');
        return 1;
      });

      expect(await service.updateCommentItems(1, 1, ['kept', 'gone'])).toEqual(['gone']);
    });

    // #87: the session editing the unit may be deleting the very items
    it('should refuse a change of the items while another session is editing the unit', async () => {
      unitCommentUnitItemRepository.find.mockResolvedValue([{ unitItemUuid: '1' }] as UnitCommentUnitItem[]);
      unitLockService.requireNotHeldByOthers.mockRejectedValue(new UnitLockedException({ unitId: 1 }));
      const createSpy = jest.spyOn(service, 'createCommentItemConnection').mockResolvedValue(1);

      await expect(service.updateCommentItems(1, 1, ['1', '2'], 'mine')).rejects.toThrow(UnitLockedException);
      expect(unitLockService.requireNotHeldByOthers).toHaveBeenCalledWith(1, 'mine');
      expect(createSpy).not.toHaveBeenCalled();
    });

    // every new comment asks with its items, most of them with none
    it('should not ask about the lock when the items stay as they are', async () => {
      unitCommentUnitItemRepository.find.mockResolvedValue([{ unitItemUuid: '1' }] as UnitCommentUnitItem[]);

      expect(await service.updateCommentItems(1, 1, ['1'], 'mine')).toEqual([]);
      expect(unitLockService.requireNotHeldByOthers).not.toHaveBeenCalled();
    });

    // a review login comments without the lock: the review link stays free (#87)
    it('should not ask about the lock without a session to ask for', async () => {
      unitCommentUnitItemRepository.find.mockResolvedValue([]);
      jest.spyOn(service, 'createCommentItemConnection').mockResolvedValue(1);

      await service.updateCommentItems(1, 1, ['1']);

      expect(unitLockService.requireNotHeldByOthers).not.toHaveBeenCalled();
    });
  });
});
