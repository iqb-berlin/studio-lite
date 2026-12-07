import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import {
  DeleteQueryBuilder, InsertQueryBuilder, QueryFailedError, Repository, SelectQueryBuilder
} from 'typeorm';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitLockService } from './unit-lock.service';
import { UnitLock } from '../entities/unit-lock.entity';
import UserSession from '../entities/user-session.entity';
import User from '../entities/user.entity';
import { UnitLockedException } from '../exceptions/unit-locked.exception';
import { ACTIVE_THRESHOLD_MS } from '../app.constants';
import { UsersService } from './users.service';

const NOW = new Date('2026-12-07T12:00:00Z').getTime();
const ACQUIRED = new Date('2026-12-07T11:00:00Z');

const lockOf = (sessionId: string, userId = 1, unitId = 7): UnitLock => ({
  unitId, userId, sessionId, acquiredAt: ACQUIRED
});

const sessionActiveFor = (sessionId: string, msAgo: number, userId = 1): UserSession => ({
  id: 1, sessionId, userId, lastActivity: new Date(NOW - msAgo), expiresAt: new Date(NOW), user: null
});

describe('UnitLockService', () => {
  let service: UnitLockService;
  let unitLockRepository: DeepMocked<Repository<UnitLock>>;
  let userSessionRepository: DeepMocked<Repository<UserSession>>;
  let usersRepository: DeepMocked<Repository<User>>;
  let usersService: DeepMocked<UsersService>;
  let insertQuery: DeepMocked<InsertQueryBuilder<UnitLock>>;
  let deleteQuery: DeepMocked<DeleteQueryBuilder<UnitLock>>;
  /** What the insert answers: the row when it was let in, nothing when another session was first */
  const inserted = { raw: [{ unit_id: 7 }] };
  const ignored = { raw: [] };

  beforeEach(async () => {
    jest.useFakeTimers().setSystemTime(NOW);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnitLockService,
        { provide: getRepositoryToken(UnitLock), useValue: createMock<Repository<UnitLock>>() },
        { provide: getRepositoryToken(UserSession), useValue: createMock<Repository<UserSession>>() },
        { provide: getRepositoryToken(User), useValue: createMock<Repository<User>>() },
        { provide: UsersService, useValue: createMock<UsersService>() }
      ]
    }).compile();

    service = module.get(UnitLockService);
    unitLockRepository = module.get(getRepositoryToken(UnitLock));
    userSessionRepository = module.get(getRepositoryToken(UserSession));
    usersRepository = module.get(getRepositoryToken(User));
    usersService = module.get(UsersService);

    insertQuery = createMock<InsertQueryBuilder<UnitLock>>();
    insertQuery.values.mockReturnValue(insertQuery);
    insertQuery.orIgnore.mockReturnValue(insertQuery);
    insertQuery.returning.mockReturnValue(insertQuery);
    insertQuery.execute.mockResolvedValue({ ...inserted, identifiers: [], generatedMaps: [] });
    deleteQuery = createMock<DeleteQueryBuilder<UnitLock>>();
    deleteQuery.where.mockReturnValue(deleteQuery);
    deleteQuery.andWhere.mockReturnValue(deleteQuery);
    deleteQuery.setParameter.mockReturnValue(deleteQuery);
    const queryBuilder = createMock<SelectQueryBuilder<UnitLock>>();
    queryBuilder.insert.mockReturnValue(insertQuery);
    queryBuilder.delete.mockReturnValue(deleteQuery);
    const activeQuery = createMock<SelectQueryBuilder<UserSession>>();
    activeQuery.select.mockReturnValue(activeQuery);
    activeQuery.where.mockReturnValue(activeQuery);
    activeQuery.andWhere.mockReturnValue(activeQuery);
    activeQuery.getQuery.mockReturnValue('SELECT 1 FROM user_session');
    userSessionRepository.createQueryBuilder.mockReturnValue(activeQuery);
    unitLockRepository.createQueryBuilder.mockReturnValue(queryBuilder);
    usersRepository.findOne.mockResolvedValue({ id: 2, name: 'kim', description: '' } as User);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('acquire', () => {
    it('should take a free unit', async () => {
      unitLockRepository.findOne.mockResolvedValueOnce(null);

      const lock = await service.acquire(7, 1, 'mine');

      expect(insertQuery.values).toHaveBeenCalledWith({
        unitId: 7, userId: 1, sessionId: 'mine', acquiredAt: expect.any(Date)
      });
      expect(insertQuery.orIgnore).toHaveBeenCalled();
      expect(lock).toEqual(expect.objectContaining({ unitId: 7, ownSession: true }));
    });

    // A session taking the unit from this one as inactive asks again when it removes the lock (#87).
    it('should mark the session active before it looks at the lock', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('mine'));

      await service.acquire(7, 1, 'mine');

      expect(usersService.updateLastActivity).toHaveBeenCalledWith(1, 'mine');
      expect(usersService.updateLastActivity.mock.invocationCallOrder[0])
        .toBeLessThan(unitLockRepository.findOne.mock.invocationCallOrder[0]);
    });

    // Read back, a lock given back at once by the same session would be missing, and taken a second time.
    it('should hold a unit taken, without reading the lock back', async () => {
      unitLockRepository.findOne.mockResolvedValue(null);

      const lock = await service.acquire(7, 1, 'mine');

      expect(insertQuery.execute).toHaveBeenCalledTimes(1);
      expect(unitLockRepository.findOne).toHaveBeenCalledTimes(1);
      expect(lock.ownSession).toBe(true);
    });

    it('should confirm a lock the session holds, however long it has been inactive', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('mine'));
      userSessionRepository.findOne.mockResolvedValue(sessionActiveFor('mine', 2 * ACTIVE_THRESHOLD_MS));

      const lock = await service.acquire(7, 1, 'mine');

      expect(insertQuery.execute).not.toHaveBeenCalled();
      expect(deleteQuery.execute).not.toHaveBeenCalled();
      expect(lock.ownSession).toBe(true);
    });

    it('should refuse a unit another active session holds and name the holder', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('other', 2));
      userSessionRepository.findOne.mockResolvedValue(sessionActiveFor('other', ACTIVE_THRESHOLD_MS - 1000, 2));

      const attempt = service.acquire(7, 1, 'mine');

      await expect(attempt).rejects.toThrow(UnitLockedException);
      await expect(attempt).rejects.toMatchObject({
        response: expect.objectContaining({
          unitId: 7, userName: 'kim', acquiredAt: ACQUIRED, ownSession: false
        })
      });
      expect(deleteQuery.execute).not.toHaveBeenCalled();
      expect(insertQuery.execute).not.toHaveBeenCalled();
    });

    it('should take the unit from a session inactive for longer than the active phase', async () => {
      unitLockRepository.findOne.mockResolvedValueOnce(lockOf('other', 2));
      userSessionRepository.findOne.mockResolvedValue(sessionActiveFor('other', ACTIVE_THRESHOLD_MS + 1000, 2));

      const lock = await service.acquire(7, 1, 'mine');

      expect(deleteQuery.where).toHaveBeenCalledWith(expect.any(String), { unitId: 7, holder: 'other' });
      expect(deleteQuery.setParameter).toHaveBeenCalledWith('activeSince', new Date(NOW - ACTIVE_THRESHOLD_MS));
      expect(insertQuery.execute).toHaveBeenCalled();
      expect(lock.ownSession).toBe(true);
    });

    it('should take the unit from a session that is gone', async () => {
      unitLockRepository.findOne.mockResolvedValueOnce(lockOf('other', 2));
      userSessionRepository.findOne.mockResolvedValue(null);

      const lock = await service.acquire(7, 1, 'mine');

      expect(deleteQuery.execute).toHaveBeenCalled();
      expect(lock.ownSession).toBe(true);
    });

    it('should refuse when another session took the free unit at the same moment', async () => {
      unitLockRepository.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(lockOf('other', 2));
      insertQuery.execute.mockResolvedValueOnce({ ...ignored, identifiers: [], generatedMaps: [] });

      await expect(service.acquire(7, 1, 'mine')).rejects.toThrow(UnitLockedException);
    });

    it('should try again when the session that won the race gave the unit back at once', async () => {
      unitLockRepository.findOne.mockResolvedValue(null);
      insertQuery.execute.mockResolvedValueOnce({ ...ignored, identifiers: [], generatedMaps: [] });

      const lock = await service.acquire(7, 1, 'mine');

      expect(insertQuery.execute).toHaveBeenCalledTimes(2);
      expect(lock.ownSession).toBe(true);
    });

    it.each([
      ['unit_lock_unit_id_fkey', NotFoundException],
      ['fk_unit_lock_user_session', UnauthorizedException]
    ])('should answer a row refused by %s as the guards would, not with a 500', async (constraint, refusal) => {
      unitLockRepository.findOne.mockResolvedValue(null);
      insertQuery.execute.mockRejectedValue(new QueryFailedError('INSERT', [], Object.assign(
        new Error('violates foreign key constraint'),
        { code: '23503', constraint }
      )));

      await expect(service.acquire(7, 1, 'mine')).rejects.toThrow(refusal);
    });
  });

  describe('release', () => {
    it('should delete only the lock of the asking session', async () => {
      await service.release(7, 'mine');

      expect(unitLockRepository.delete).toHaveBeenCalledWith({ unitId: 7, sessionId: 'mine' });
    });
  });

  describe('listForWorkspace', () => {
    let listQuery: DeepMocked<SelectQueryBuilder<UnitLock>>;

    beforeEach(() => {
      listQuery = createMock<SelectQueryBuilder<UnitLock>>();
      listQuery.innerJoin.mockReturnValue(listQuery);
      listQuery.where.mockReturnValue(listQuery);
      unitLockRepository.createQueryBuilder.mockReturnValue(listQuery);
    });

    it('should list the own lock and those of active sessions, not those anyone may take', async () => {
      listQuery.getMany.mockResolvedValue([
        lockOf('mine', 1, 7), lockOf('active', 2, 8), lockOf('inactive', 3, 9)
      ]);
      userSessionRepository.find.mockResolvedValue([
        sessionActiveFor('mine', 2 * ACTIVE_THRESHOLD_MS, 1),
        sessionActiveFor('active', 1000, 2),
        sessionActiveFor('inactive', ACTIVE_THRESHOLD_MS + 1000, 3)
      ]);
      usersRepository.find.mockResolvedValue([
        { id: 1, name: 'me', description: '' } as User,
        { id: 2, name: 'kim', description: '' } as User
      ]);

      const locks = await service.listForWorkspace(4, 'mine');

      expect(locks).toEqual([
        {
          unitId: 7, userName: 'me', acquiredAt: ACQUIRED, ownSession: true
        },
        {
          unitId: 8, userName: 'kim', acquiredAt: ACQUIRED, ownSession: false
        }
      ]);
    });

    it('should not ask for sessions when the workspace has no locks', async () => {
      listQuery.getMany.mockResolvedValue([]);

      expect(await service.listForWorkspace(4, 'mine')).toEqual([]);
      expect(userSessionRepository.find).not.toHaveBeenCalled();
    });
  });
});
