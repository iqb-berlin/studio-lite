import {
  ConflictException, HttpException, Injectable, NotFoundException, UnauthorizedException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager, In, QueryFailedError, Repository
} from 'typeorm';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { SESSION_ENDED_MESSAGE } from '@studio-lite/shared-code';
import { UnitLock } from '../entities/unit-lock.entity';
import UserSession from '../entities/user-session.entity';
import User from '../entities/user.entity';
import Unit from '../entities/unit.entity';
import Workspace from '../entities/workspace.entity';
import { ACTIVE_THRESHOLD_MS } from '../app.constants';
import { UnitLockedException } from '../exceptions/unit-locked.exception';
import { userDisplayName } from '../utils/user-display-name';
import { UsersService } from './users.service';

/** Postgres `foreign_key_violation`. */
const FOREIGN_KEY_VIOLATION = '23503';

/**
 * The edit lock of a unit (#87): which session may change it.
 *
 * A lock belongs to the session that took it until that session gives it back or another one takes it.
 * Another session may take it only once the holder has been inactive for longer than the active phase
 * of a session -- the same 30 minutes after which a session counts as no longer active, measured from
 * the session's last interaction (`UserSession.lastActivity`, which input in the hosted editor keeps
 * up as well). No ping and no farewell from the browser is involved: a browser cannot report reliably
 * that it is gone (see the "Stand" comment of #87).
 *
 * Measuring the expiry only when someone else wants the unit leaves no gap between the browser's clock
 * and the server's: the holder can still save after its 30 minutes, as long as nobody has taken the unit.
 */
@Injectable()
export class UnitLockService {
  constructor(
    @InjectRepository(UnitLock)
    private unitLockRepository: Repository<UnitLock>,
    @InjectRepository(UserSession)
    private userSessionRepository: Repository<UserSession>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Unit)
    private unitsRepository: Repository<Unit>,
    private usersService: UsersService
  ) {}

  /**
   * Takes the lock of the unit for the session, or confirms that the session holds it already. Throws
   * {@link UnitLockedException} with the holder when another session holds it and is still active.
   *
   * Asking marks the session active first, and waits for it: a session that takes the unit from this one
   * as inactive asks again in the statement that removes the lock, and so either sees this session active
   * or has removed the lock before this session looks for it.
   *
   * A second round covers a race lost to a session that gave the unit back at once: the unit is free
   * again, and the asking session is not to be told otherwise.
   *
   * A unit moved out of the workspace since the guards let the request in is not taken: a move holds the
   * unit, and a lock asked for meanwhile is written after it. Its holder could not give it back from here.
   */
  async acquire(unitId: number, userId: number, sessionId: string, workspaceId: number): Promise<UnitLockDto> {
    await this.usersService.updateLastActivity(userId, sessionId);
    const lock = await this.takeOrRead(unitId, userId, sessionId) ??
      await this.takeOrRead(unitId, userId, sessionId);
    if (!lock) throw new NotFoundException(`Unit ${unitId} has no lock`);
    // before the holder is named: moved meanwhile, the unit is gone from here, whoever edits it there
    if (!(await this.unitsRepository.exists({ where: { id: unitId, workspaceId } }))) {
      if (lock.sessionId === sessionId) await this.release(unitId, sessionId);
      throw new NotFoundException(`Unit ${unitId} not found`);
    }
    if (lock.sessionId !== sessionId) {
      throw new UnitLockedException(await this.toDto(lock, sessionId));
    }
    return this.toDto(lock, sessionId);
  }

  /**
   * Takes the lock if it is free or its holder inactive. Otherwise, or when another session was first,
   * reads who holds it.
   */
  private async takeOrRead(unitId: number, userId: number, sessionId: string): Promise<UnitLock | null> {
    const current = await this.unitLockRepository.findOne({ where: { unitId } });
    if (current?.sessionId === sessionId) return current;
    if (current) {
      if (await this.isActive(current)) return current;
      await this.removeIfInactive(unitId, current.sessionId);
    }
    // Two sessions taking a free unit at once: the primary key lets one row in, the other is dropped
    // and its session is told who got the unit.
    const taken: UnitLock = {
      unitId, userId, sessionId, acquiredAt: new Date()
    };
    let inserted: { raw: unknown[] };
    try {
      inserted = await this.unitLockRepository
        .createQueryBuilder()
        .insert()
        .values(taken)
        .orIgnore()
        .returning('unit_id')
        .execute();
    } catch (error) {
      throw UnitLockService.refusalOfMissingRow(error, unitId) ?? error;
    }
    // Taken: the session holds the unit, even if it gave it back before this answer. Read back, the row
    // could be gone by then, and a second round would take it again.
    if (inserted.raw.length) return taken;
    return this.unitLockRepository.findOne({ where: { unitId } });
  }

  /**
   * Removes the lock of a holder found inactive -- in the same statement asking once more whether it still
   * is. A holder that came back in the meantime keeps its lock, conditional on the holder as well, so that
   * a lock taken by a third session stays.
   */
  private async removeIfInactive(unitId: number, holder: string): Promise<void> {
    const holderActive = this.userSessionRepository
      .createQueryBuilder('session')
      .select('1')
      .where('session.sessionId = :holder')
      .andWhere('session.lastActivity >= :activeSince')
      .getQuery();
    await this.unitLockRepository
      .createQueryBuilder()
      .delete()
      .where('unit_id = :unitId AND session_id = :holder', { unitId, holder })
      .andWhere(`NOT EXISTS (${holderActive})`)
      .setParameter('activeSince', new Date(Date.now() - ACTIVE_THRESHOLD_MS))
      .execute();
  }

  /**
   * The unit or the session went away between the guards and the insert, and the foreign key refused
   * the row: answered as if the guards had seen it, not with a 500.
   */
  private static refusalOfMissingRow(error: unknown, unitId: number): HttpException | undefined {
    const driverError = error instanceof QueryFailedError ?
      error.driverError as { code?: string, constraint?: string } | undefined :
      undefined;
    if (driverError?.code !== FOREIGN_KEY_VIOLATION) return undefined;
    return driverError.constraint === 'fk_unit_lock_user_session' ?
      new UnauthorizedException(SESSION_ENDED_MESSAGE) :
      new NotFoundException(`Unit ${unitId} not found`);
  }

  /** Gives the lock back. Only the session that holds it can; for any other this does nothing. */
  async release(unitId: number, sessionId: string): Promise<void> {
    await this.unitLockRepository.delete({ unitId, sessionId });
  }

  /** The units whose locks the session holds, in whatever workspace (#2414). */
  async listForSession(sessionId: string): Promise<number[]> {
    const locks = await this.unitLockRepository.find({ where: { sessionId } });
    return locks.map(lock => lock.unitId);
  }

  /**
   * The locks of the units of a workspace that count: the session's own, and those of other sessions
   * that are still active. A lock whose holder has been inactive too long is left out, since anyone
   * may take it.
   */
  async listForWorkspace(workspaceId: number, sessionId: string, manager?: EntityManager): Promise<UnitLockDto[]> {
    const locks = await this.repositoriesOf(manager).locks
      .createQueryBuilder('lock')
      .innerJoin(Unit, 'unit', 'unit.id = lock.unitId')
      .where('unit.workspaceId = :workspaceId', { workspaceId })
      .getMany();
    return this.counting(locks, sessionId, manager);
  }

  /**
   * The locks of the units in all workspaces of a group that count, as {@link listForWorkspace} gives them for
   * one: the group admin's table shows who edits what (#2416).
   */
  async listForGroup(groupId: number, sessionId: string): Promise<UnitLockDto[]> {
    const locks = await this.unitLockRepository
      .createQueryBuilder('lock')
      .innerJoin(Unit, 'unit', 'unit.id = lock.unitId')
      .innerJoin(Workspace, 'workspace', 'workspace.id = unit.workspaceId')
      .where('workspace.groupId = :groupId', { groupId })
      .getMany();
    return this.counting(locks, sessionId);
  }

  /**
   * Takes the lock of the unit from its holder (#2416): the group admin's way to free a unit whose holder does
   * not give it back. `acquiredAt` names the lock the admin was shown, when it was taken. Has the unit been
   * given back or taken by another session since, there is no such lock: it would be someone else's, so it
   * stays, and the admin is told with a 409. Only for a unit in a workspace of the group; for any other this
   * does nothing, as {@link release} does for a lock of another session.
   */
  async revoke(groupId: number, unitId: number, acquiredAt: Date): Promise<void> {
    if (!(await this.unitsRepository.exists({ where: { id: unitId, workspace: { groupId } } }))) return;
    const { affected } = await this.unitLockRepository.delete({ unitId, acquiredAt });
    if (!affected) throw new ConflictException(`Unit ${unitId} has no lock taken at ${acquiredAt.toISOString()}`);
  }

  /**
   * Refuses a change of the unit unless the session holds its lock (#2384), however long ago the session
   * was last active: until another session has taken the unit, it is still the holder's.
   */
  async requireHeld(unitId: number, sessionId: string): Promise<void> {
    const lock = await this.unitLockRepository.findOne({ where: { unitId } });
    if (lock?.sessionId === sessionId) return;
    throw new UnitLockedException(lock ? await this.toDto(lock, sessionId) : { unitId });
  }

  /**
   * Refuses a change of the unit while another active session holds its lock (#2384): for what needs no
   * lock of its own, since it is done by people who cannot take one, or in passing, as deleting is.
   */
  async requireNotHeldByOthers(unitId: number, sessionId: string): Promise<void> {
    const [lock] = await this.lockedByOthers([unitId], sessionId);
    if (lock) throw new UnitLockedException(lock);
  }

  /**
   * The locks of those of the units that other sessions hold and are still active in. Asked within a
   * transaction, with its manager (as `listForWorkspace`): a connection of its own, taken while the transaction
   * holds one, could leave every connection of the pool waiting for another (#2384).
   */
  async lockedByOthers(unitIds: number[], sessionId: string, manager?: EntityManager): Promise<UnitLockDto[]> {
    if (!unitIds.length) return [];
    const locks = await this.repositoriesOf(manager).locks.find({ where: { unitId: In(unitIds) } });
    return this.counting(locks.filter(lock => lock.sessionId !== sessionId), sessionId, manager);
  }

  /** Of the locks, those that count -- the session's own and those of active sessions -- with their holders. */
  private async counting(locks: UnitLock[], sessionId: string, manager?: EntityManager): Promise<UnitLockDto[]> {
    if (!locks.length) return [];
    const repositories = this.repositoriesOf(manager);
    const sessions = await repositories.sessions.find({
      where: { sessionId: In(locks.map(lock => lock.sessionId)) }
    });
    const counting = locks.filter(lock => lock.sessionId === sessionId ||
      UnitLockService.isActiveSession(sessions.find(session => session.sessionId === lock.sessionId)));
    if (!counting.length) return [];
    const users = await repositories.users.find({
      where: { id: In([...new Set(counting.map(lock => lock.userId))]) }
    });
    return counting.map(lock => UnitLockService.dto(lock, sessionId, users.find(user => user.id === lock.userId)));
  }

  /** Those of the transaction, if there is one; otherwise the service's own. */
  private repositoriesOf(manager?: EntityManager) {
    return manager ? {
      locks: manager.getRepository(UnitLock),
      sessions: manager.getRepository(UserSession),
      users: manager.getRepository(User)
    } : {
      locks: this.unitLockRepository,
      sessions: this.userSessionRepository,
      users: this.usersRepository
    };
  }

  private async isActive(lock: UnitLock): Promise<boolean> {
    const session = await this.userSessionRepository.findOne({
      where: { userId: lock.userId, sessionId: lock.sessionId }
    });
    return UnitLockService.isActiveSession(session);
  }

  private static isActiveSession(session: UserSession | null | undefined): boolean {
    return !!session && session.lastActivity.getTime() >= Date.now() - ACTIVE_THRESHOLD_MS;
  }

  private async toDto(lock: UnitLock, sessionId: string): Promise<UnitLockDto> {
    const user = await this.usersRepository.findOne({ where: { id: lock.userId } });
    return UnitLockService.dto(lock, sessionId, user);
  }

  private static dto(lock: UnitLock, sessionId: string, user: User | null | undefined): UnitLockDto {
    return {
      unitId: lock.unitId,
      userId: lock.userId,
      userName: user ? userDisplayName(user) : '',
      acquiredAt: lock.acquiredAt,
      ownSession: lock.sessionId === sessionId
    };
  }
}
