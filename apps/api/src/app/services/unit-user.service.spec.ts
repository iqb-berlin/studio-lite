import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { InsertQueryBuilder, Repository, SelectQueryBuilder } from 'typeorm';
import { createMock } from '@golevelup/ts-jest';
import { UnitUserService } from './unit-user.service';
import UnitUser from '../entities/unit-user.entity';
import Unit from '../entities/unit.entity';

describe('UnitUserService', () => {
  let service: UnitUserService;
  let unitUserRepository: Repository<UnitUser>;

  const mockUnitUserRepository = createMock<Repository<UnitUser>>();
  const mockUnitRepository = createMock<Repository<Unit>>();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnitUserService,
        {
          provide: getRepositoryToken(UnitUser),
          useValue: mockUnitUserRepository
        },
        {
          provide: getRepositoryToken(Unit),
          useValue: mockUnitRepository
        }
      ]
    }).compile();

    service = module.get<UnitUserService>(UnitUserService);
    unitUserRepository = module.get<Repository<UnitUser>>(getRepositoryToken(UnitUser));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createUnitUser', () => {
    it('should create and save a unit user with default timestamp (July 2022) when none is specified', async () => {
      const userId = 1;
      const unitId = 2;
      const createdEntity = { userId, unitId, lastSeenCommentChangedAt: new Date(2022, 6) } as UnitUser;

      (mockUnitUserRepository.create as jest.Mock).mockReturnValue(createdEntity);
      mockUnitUserRepository.save.mockResolvedValue(createdEntity);

      await service.createUnitUser(userId, unitId);

      expect(unitUserRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId, unitId, lastSeenCommentChangedAt: new Date(2022, 6) })
      );
      expect(unitUserRepository.save).toHaveBeenCalledWith(createdEntity);
    });

    it('should create and save a unit user with the specified timestamp', async () => {
      const userId = 1;
      const unitId = 2;
      const date = new Date(2025, 5);
      const createdEntity = { userId, unitId, lastSeenCommentChangedAt: date } as UnitUser;

      (mockUnitUserRepository.create as jest.Mock).mockReturnValue(createdEntity);
      mockUnitUserRepository.save.mockResolvedValue(createdEntity);

      await service.createUnitUser(userId, unitId, date);

      expect(unitUserRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ userId, unitId, lastSeenCommentChangedAt: date })
      );
      expect(unitUserRepository.save).toHaveBeenCalledWith(createdEntity);
    });
  });

  describe('findLastSeenCommentTimestamp', () => {
    it('should return timestamp if unit user exists', async () => {
      const userId = 1;
      const unitId = 2;
      const date = new Date();
      const unitUser = { userId, unitId, lastSeenCommentChangedAt: date } as UnitUser;

      mockUnitUserRepository.findOne.mockResolvedValue(unitUser);

      const result = await service.findLastSeenCommentTimestamp(userId, unitId);

      expect(unitUserRepository.findOne).toHaveBeenCalledWith({ where: { userId, unitId } });
      expect(result).toEqual(date);
    });

    it('should return default timestamp (July 2022) if unit user does not exist', async () => {
      mockUnitUserRepository.findOne.mockResolvedValue(null);

      const result = await service.findLastSeenCommentTimestamp(1, 2);

      expect(result).toEqual(new Date(2022, 6));
    });
  });

  describe('patchUnitUserCommentsLastSeen', () => {
    // one statement writes the row, whether the user has one or not: a user without one kept seeing
    // the comments as new (#2297)
    it('should write the timestamp of the user for the unit, with a row if there is none', async () => {
      const date = new Date();

      await service.patchUnitUserCommentsLastSeen(2, 1, date);

      expect(unitUserRepository.upsert).toHaveBeenCalledWith(
        { unitId: 2, userId: 1, lastSeenCommentChangedAt: date },
        ['unitId', 'userId']
      );
    });

    it.each([undefined, null, 'gestern'])('should refuse a timestamp that is no date (%p)', async timestamp => {
      await expect(service.patchUnitUserCommentsLastSeen(2, 1, timestamp as unknown as Date))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(unitUserRepository.upsert).not.toHaveBeenCalled();
    });
  });

  // What users have seen is written and deleted for all units at once (#2288).
  describe('in batches', () => {
    const insert = createMock<InsertQueryBuilder<UnitUser>>();

    beforeEach(() => {
      insert.insert.mockReturnValue(insert);
      insert.into.mockReturnValue(insert);
      insert.values.mockReturnValue(insert);
      insert.orIgnore.mockReturnValue(insert);
      insert.execute.mockResolvedValue({ identifiers: [], generatedMaps: [], raw: [] });
      mockUnitUserRepository.createQueryBuilder
        .mockReturnValue(insert as unknown as SelectQueryBuilder<UnitUser>);
    });

    it('should give each user a row with nothing seen for every unit, in packages of 1000', async () => {
      mockUnitRepository.find.mockResolvedValue(Array.from({ length: 1001 }, (_, index) => ({ id: index } as Unit)));

      await service.addUnitUsers([4, 4], [7, 7]);

      const packages = insert.values.mock.calls.map(([rows]) => rows as UnitUser[]);
      expect(packages.map(rows => rows.length)).toEqual([1000, 1]);
      expect(packages[1]).toEqual([{ unitId: 1000, userId: 7, lastSeenCommentChangedAt: new Date(2022, 6) }]);
      // a row that is there stays
      expect(insert.orIgnore).toHaveBeenCalledTimes(2);
    });

    // #2299: the import wrote the row of each user on its own
    it('should give each user a row with nothing seen for a new unit, in one statement', async () => {
      await service.addUsersOfNewUnit(3, [7, 8, 7]);

      expect(insert.values).toHaveBeenCalledTimes(1);
      expect(insert.values).toHaveBeenCalledWith([
        { unitId: 3, userId: 7, lastSeenCommentChangedAt: new Date(2022, 6) },
        { unitId: 3, userId: 8, lastSeenCommentChangedAt: new Date(2022, 6) }
      ]);
      expect(mockUnitRepository.find).not.toHaveBeenCalled();
    });

    it('should write nothing for workspaces without units', async () => {
      mockUnitRepository.find.mockResolvedValue([]);

      await service.addUnitUsers([4], [7]);
      await service.deleteUnitUsers([4], 7);
      await service.deleteUnitUsersExcept(4, [7]);

      expect(insert.execute).not.toHaveBeenCalled();
      expect(unitUserRepository.delete).not.toHaveBeenCalled();
    });

    it('should forget what everyone has seen when no user is left', async () => {
      mockUnitRepository.find.mockResolvedValue([{ id: 1 } as Unit]);

      await service.deleteUnitUsersExcept(4, []);

      expect(unitUserRepository.delete).toHaveBeenCalledWith({ unitId: expect.anything() });
    });
  });
});
