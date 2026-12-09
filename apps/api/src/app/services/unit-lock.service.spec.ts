import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import {
  DeleteQueryBuilder, EntityManager, InsertQueryBuilder, QueryFailedError, Repository, SelectQueryBuilder
} from 'typeorm';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitLockService } from './unit-lock.service';
import { UnitLock } from '../entities/unit-lock.entity';
import UserSession from '../entities/user-session.entity';
import User from '../entities/user.entity';
import Unit from '../entities/unit.entity';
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
  let unitsRepository: DeepMocked<Repository<Unit>>;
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
        { provide: getRepositoryToken(Unit), useValue: createMock<Repository<Unit>>() },
        { provide: UsersService, useValue: createMock<UsersService>() }
      ]
    }).compile();

    service = module.get(UnitLockService);
    unitLockRepository = module.get(getRepositoryToken(UnitLock));
    userSessionRepository = module.get(getRepositoryToken(UserSession));
    usersRepository = module.get(getRepositoryToken(User));
    unitsRepository = module.get(getRepositoryToken(Unit));
    usersService = module.get(UsersService);
    // the unit is still in the workspace of the request, unless a test moves it
    unitsRepository.exists.mockResolvedValue(true);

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

      const lock = await service.acquire(7, 1, 'mine', 3);

      expect(insertQuery.values).toHaveBeenCalledWith({
        unitId: 7, userId: 1, sessionId: 'mine', acquiredAt: expect.any(Date)
      });
      expect(insertQuery.orIgnore).toHaveBeenCalled();
      expect(lock).toEqual(expect.objectContaining({ unitId: 7, ownSession: true }));
    });

    // A session taking the unit from this one as inactive asks again when it removes the lock (#87).
    it('should mark the session active before it looks at the lock', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('mine'));

      await service.acquire(7, 1, 'mine', 3);

      expect(usersService.updateLastActivity).toHaveBeenCalledWith(1, 'mine');
      expect(usersService.updateLastActivity.mock.invocationCallOrder[0])
        .toBeLessThan(unitLockRepository.findOne.mock.invocationCallOrder[0]);
    });

    // Read back, a lock given back at once by the same session would be missing, and taken a second time.
    it('should hold a unit taken, without reading the lock back', async () => {
      unitLockRepository.findOne.mockResolvedValue(null);

      const lock = await service.acquire(7, 1, 'mine', 3);

      expect(insertQuery.execute).toHaveBeenCalledTimes(1);
      expect(unitLockRepository.findOne).toHaveBeenCalledTimes(1);
      expect(lock.ownSession).toBe(true);
    });

    it('should confirm a lock the session holds, however long it has been inactive', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('mine'));
      userSessionRepository.findOne.mockResolvedValue(sessionActiveFor('mine', 2 * ACTIVE_THRESHOLD_MS));

      const lock = await service.acquire(7, 1, 'mine', 3);

      expect(insertQuery.execute).not.toHaveBeenCalled();
      expect(deleteQuery.execute).not.toHaveBeenCalled();
      expect(lock.ownSession).toBe(true);
    });

    it('should refuse a unit another active session holds and name the holder', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('other', 2));
      userSessionRepository.findOne.mockResolvedValue(sessionActiveFor('other', ACTIVE_THRESHOLD_MS - 1000, 2));

      const attempt = service.acquire(7, 1, 'mine', 3);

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

      const lock = await service.acquire(7, 1, 'mine', 3);

      expect(deleteQuery.where).toHaveBeenCalledWith(expect.any(String), { unitId: 7, holder: 'other' });
      expect(deleteQuery.setParameter).toHaveBeenCalledWith('activeSince', new Date(NOW - ACTIVE_THRESHOLD_MS));
      expect(insertQuery.execute).toHaveBeenCalled();
      expect(lock.ownSession).toBe(true);
    });

    it('should take the unit from a session that is gone', async () => {
      unitLockRepository.findOne.mockResolvedValueOnce(lockOf('other', 2));
      userSessionRepository.findOne.mockResolvedValue(null);

      const lock = await service.acquire(7, 1, 'mine', 3);

      expect(deleteQuery.execute).toHaveBeenCalled();
      expect(lock.ownSession).toBe(true);
    });

    it('should refuse when another session took the free unit at the same moment', async () => {
      unitLockRepository.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(lockOf('other', 2));
      insertQuery.execute.mockResolvedValueOnce({ ...ignored, identifiers: [], generatedMaps: [] });

      await expect(service.acquire(7, 1, 'mine', 3)).rejects.toThrow(UnitLockedException);
    });

    it('should try again when the session that won the race gave the unit back at once', async () => {
      unitLockRepository.findOne.mockResolvedValue(null);
      insertQuery.execute.mockResolvedValueOnce({ ...ignored, identifiers: [], generatedMaps: [] });

      const lock = await service.acquire(7, 1, 'mine', 3);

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

      await expect(service.acquire(7, 1, 'mine', 3)).rejects.toThrow(refusal);
    });

    // #2384: a move holds the unit, and a lock asked for meanwhile was written after it, onto the unit in the
    // other workspace -- where its holder could not give it back, and nobody else could take it
    it('should give the lock back and answer 404 when the unit has left the workspace meanwhile', async () => {
      unitLockRepository.findOne.mockResolvedValueOnce(null);
      unitsRepository.exists.mockResolvedValue(false);

      await expect(service.acquire(7, 1, 'mine', 3)).rejects.toThrow(NotFoundException);
      expect(unitsRepository.exists).toHaveBeenCalledWith({ where: { id: 7, workspaceId: 3 } });
      expect(unitLockRepository.delete).toHaveBeenCalledWith({ unitId: 7, sessionId: 'mine' });
    });

    // #2384: moved meanwhile, the unit is gone from here, and who edits it there is none of the asker's business
    it('should answer 404 for a unit moved meanwhile without naming its holder there', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('other', 2));
      userSessionRepository.findOne.mockResolvedValue(sessionActiveFor('other', 1000, 2));
      unitsRepository.exists.mockResolvedValue(false);

      await expect(service.acquire(7, 1, 'mine', 3)).rejects.toThrow(NotFoundException);
      expect(unitLockRepository.delete).not.toHaveBeenCalled();
    });
  });

  describe('release', () => {
    it('should delete only the lock of the asking session', async () => {
      await service.release(7, 'mine');

      expect(unitLockRepository.delete).toHaveBeenCalledWith({ unitId: 7, sessionId: 'mine' });
    });
  });

  describe('revoke', () => {
    // given back or taken by another session since the group admin was shown it (#2416)
    it('should tell with a 409 that the unit has no lock taken at the time named', async () => {
      unitLockRepository.delete.mockResolvedValue({ affected: 0, raw: [] });

      await expect(service.revoke(3, 7, ACQUIRED)).rejects.toThrow(ConflictException);
    });

    it('should do nothing, and tell nothing, for a unit outside the group', async () => {
      unitsRepository.exists.mockResolvedValue(false);

      await expect(service.revoke(3, 7, ACQUIRED)).resolves.toBeUndefined();
      expect(unitLockRepository.delete).not.toHaveBeenCalled();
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
          unitId: 7, userId: 1, userName: 'me', acquiredAt: ACQUIRED, ownSession: true
        },
        {
          unitId: 8, userId: 2, userName: 'kim', acquiredAt: ACQUIRED, ownSession: false
        }
      ]);
    });

    it('should not ask for sessions when the workspace has no locks', async () => {
      listQuery.getMany.mockResolvedValue([]);

      expect(await service.listForWorkspace(4, 'mine')).toEqual([]);
      expect(userSessionRepository.find).not.toHaveBeenCalled();
    });
  });

  // #2384: what the guards of the write routes and the bulk actions ask
  describe('requireHeld', () => {
    it('should let the session that holds the lock change the unit, however long it has been inactive', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('mine'));
      userSessionRepository.findOne.mockResolvedValue(sessionActiveFor('mine', 2 * ACTIVE_THRESHOLD_MS));

      await expect(service.requireHeld(7, 'mine')).resolves.toBeUndefined();
    });

    it('should refuse another session, naming the one that holds the unit', async () => {
      unitLockRepository.findOne.mockResolvedValue(lockOf('other', 2));

      const refusal = await service.requireHeld(7, 'mine').catch(error => error);

      expect(refusal).toBeInstanceOf(UnitLockedException);
      expect(refusal.getStatus()).toBe(423);
      expect(refusal.getResponse()).toEqual(expect.objectContaining({
        unitId: 7, userName: 'kim', ownSession: false
      }));
    });

    it('should refuse a session when nobody holds the unit, naming nobody', async () => {
      unitLockRepository.findOne.mockResolvedValue(null);

      const refusal = await service.requireHeld(7, 'mine').catch(error => error);

      expect(refusal).toBeInstanceOf(UnitLockedException);
      expect(refusal.getResponse()).not.toHaveProperty('userName');
      expect(refusal.getResponse()).toEqual(expect.objectContaining({ unitId: 7 }));
    });
  });

  describe('requireNotHeldByOthers', () => {
    it('should refuse while another active session holds the unit', async () => {
      unitLockRepository.find.mockResolvedValue([lockOf('other', 2)]);
      userSessionRepository.find.mockResolvedValue([sessionActiveFor('other', 1000, 2)]);
      usersRepository.find.mockResolvedValue([{ id: 2, name: 'kim', description: '' } as User]);

      await expect(service.requireNotHeldByOthers(7, 'mine')).rejects.toThrow(UnitLockedException);
    });

    it('should let a change pass whose holder anyone may take the unit from', async () => {
      unitLockRepository.find.mockResolvedValue([lockOf('other', 2)]);
      userSessionRepository.find.mockResolvedValue([sessionActiveFor('other', ACTIVE_THRESHOLD_MS + 1000, 2)]);

      await expect(service.requireNotHeldByOthers(7, 'mine')).resolves.toBeUndefined();
    });

    it('should let the session that holds the unit pass', async () => {
      unitLockRepository.find.mockResolvedValue([lockOf('mine')]);

      await expect(service.requireNotHeldByOthers(7, 'mine')).resolves.toBeUndefined();
      expect(userSessionRepository.find).not.toHaveBeenCalled();
    });
  });

  describe('lockedByOthers', () => {
    it('should name only the units active other sessions hold', async () => {
      unitLockRepository.find.mockResolvedValue([
        lockOf('mine', 1, 7), lockOf('active', 2, 8), lockOf('inactive', 3, 9)
      ]);
      userSessionRepository.find.mockResolvedValue([
        sessionActiveFor('active', 1000, 2),
        sessionActiveFor('inactive', ACTIVE_THRESHOLD_MS + 1000, 3)
      ]);
      usersRepository.find.mockResolvedValue([{ id: 2, name: 'kim', description: '' } as User]);

      const locks = await service.lockedByOthers([7, 8, 9], 'mine');

      expect(locks.map(lock => [lock.unitId, lock.userName])).toEqual([[8, 'kim']]);
    });

    it('should ask nothing for no units', async () => {
      expect(await service.lockedByOthers([], 'mine')).toEqual([]);
      expect(unitLockRepository.find).not.toHaveBeenCalled();
    });

    // #2384: asked with a connection of its own while a transaction holds one, every connection of the pool
    // could end up waiting for another
    it('should ask within the transaction it is given', async () => {
      const manager = createMock<EntityManager>();
      const locks = createMock<Repository<UnitLock>>();
      const sessions = createMock<Repository<UserSession>>();
      const users = createMock<Repository<User>>();
      manager.getRepository.mockImplementation((entity => {
        if (entity === UnitLock) return locks;
        return entity === UserSession ? sessions : users;
      }) as EntityManager['getRepository']);
      locks.find.mockResolvedValue([lockOf('active', 2, 8)]);
      sessions.find.mockResolvedValue([sessionActiveFor('active', 1000, 2)]);
      users.find.mockResolvedValue([{ id: 2, name: 'kim', description: '' } as User]);

      const found = await service.lockedByOthers([8], 'mine', manager);

      expect(found.map(lock => [lock.unitId, lock.userName])).toEqual([[8, 'kim']]);
      expect(unitLockRepository.find).not.toHaveBeenCalled();
      expect(userSessionRepository.find).not.toHaveBeenCalled();
      expect(usersRepository.find).not.toHaveBeenCalled();
    });
  });
});
