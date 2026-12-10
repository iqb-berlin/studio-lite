import {
  BadRequestException, Injectable, Logger
} from '@nestjs/common';
import { EntityManager, MoreThan, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import {
  AssignedWorkspaceDto,
  UserActivityStatus,
  SessionActivityStatus,
  CreateUserDto,
  MyDataDto,
  UserFullDto,
  UserInListDto,
  UserSessionInfoDto,
  UsersInWorkspaceDto,
  UserWorkspaceAccessDto,
  WorkspaceUserInListDto
} from '@studio-lite-lib/api-dto';
import { AccessLevel, byText, compareText } from '@studio-lite/shared-code';
import User from '../entities/user.entity';
import WorkspaceUser from '../entities/workspace-user.entity';
import { AdminUserNotFoundException } from '../exceptions/admin-user-not-found.exception';
import WorkspaceGroupAdmin from '../entities/workspace-group-admin.entity';
import Workspace from '../entities/workspace.entity';
import { userDisplayName } from '../utils/user-display-name';
import { UnitUserService } from './unit-user.service';
import UserSession from '../entities/user-session.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { ACTIVE_THRESHOLD_MS, PASSIVE_THRESHOLD_MS } from '../app.constants';
import { removeLocksWithoutWriteAccess } from '../utils/locks-without-write-access';
import { assertAccessLevels } from '../utils/access-level';

/**
 * The accounts, their assignments and what the admin list shows about them: who exists, who may
 * reach which workspace, who administers which group, and the session status of each.
 *
 * The session status is derived here, not stored: a session is active while an access token issued
 * for it can still be valid, passive while an unexpired refresh token can still resume it, and
 * orphaned once neither is left. Both thresholds come from `time.constants.ts`.
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(WorkspaceUser)
    private workspaceUsersRepository: Repository<WorkspaceUser>,
    @InjectRepository(WorkspaceGroupAdmin)
    private workspaceGroupAdminRepository: Repository<WorkspaceGroupAdmin>,
    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
    private unitUserService: UnitUserService,
    @InjectRepository(UserSession)
    private userSessionRepository: Repository<UserSession>,
    @InjectRepository(RefreshToken)
    private refreshTokenRepository: Repository<RefreshToken>
  ) {
  }

  private async findUsersOrderedByName(): Promise<User[]> {
    return (await this.usersRepository.find()).sort(byText(user => user.name));
  }

  private async findWorkspaceGroupAdminIds(workspaceGroupId: number): Promise<number[]> {
    const workspaceGroupAdmins = await this.workspaceGroupAdminRepository.find({
      where: { workspaceGroupId },
      select: { userId: true }
    });
    return workspaceGroupAdmins.map(admin => admin.userId);
  }

  private async findWorkspaceUserIds(workspaceId: number): Promise<number[]> {
    const workspaceUsers = await this.workspaceUsersRepository.find({
      where: { workspaceId },
      select: { userId: true }
    });
    return workspaceUsers.map(workspaceUser => workspaceUser.userId);
  }

  async findAllUsers(workspaceId?: number): Promise<WorkspaceUserInListDto[]> {
    // TODO: sollte Fehler liefern wenn eine nicht gültige workspaceId verwendet wird
    this.logger.log(`Returning users${workspaceId ? ` for workspaceId: ${workspaceId}` : '.'}`);
    const validUsers: UserWorkspaceAccessDto[] = [];
    if (workspaceId) {
      const workspaceUsers: WorkspaceUser[] = await this.workspaceUsersRepository.find({ where: { workspaceId } });
      workspaceUsers.forEach(workspaceUser => validUsers.push({
        id: workspaceUser.userId,
        accessLevel: workspaceUser.accessLevel
      }));
    }
    const users = await this.findUsersOrderedByName();
    const returnUsers: WorkspaceUserInListDto[] = [];
    users.forEach(user => {
      if (!workspaceId || validUsers.find(validUser => validUser.id === user.id)) {
        returnUsers.push(<WorkspaceUserInListDto>{
          id: user.id,
          name: user.name,
          workspaceAccessLevel:
            validUsers.find(validUser => validUser.id === user.id)?.accessLevel || AccessLevel.Guest,
          isAdmin: user.isAdmin,
          description: user.description,
          displayName: userDisplayName(user),
          email: `${user.email}${user.emailPublishApproved ? '' : ' (verborgen)'}`
        });
      }
    });
    return returnUsers;
  }

  async findAllWorkspaceGroupAdmins(workspaceGroupId: number): Promise<UserInListDto[]> {
    const workspaceGroupAdminsIds = await this.findWorkspaceGroupAdminIds(workspaceGroupId);
    const users = await this.findUsersOrderedByName();
    const returnUsers: UserInListDto[] = [];
    users.forEach(user => {
      if (workspaceGroupAdminsIds.includes(user.id)) {
        returnUsers.push(<UserInListDto>{
          id: user.id,
          name: user.name,
          isAdmin: user.isAdmin,
          description: user.description,
          displayName: userDisplayName(user),
          email: user.emailPublishApproved ? user.email : ''
        });
      }
    });
    return returnUsers;
  }

  async findAllWorkspaceUsers(workspaceId: number): Promise<UsersInWorkspaceDto> {
    const sessionStatusByUser = await this.getSessionStatusByUser();
    const returnUsers: UsersInWorkspaceDto = {
      users: [],
      workspaceGroupAdmins: [],
      admins: []
    };
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
      select: { groupId: true }
    });
    const workspaceGroupAdmins = await this.findWorkspaceGroupAdminIds(workspace.groupId);
    const users = await this.findWorkspaceUserIds(workspaceId);
    const allUsers = await this.usersRepository.find({
      select: {
        id: true,
        email: true,
        emailPublishApproved: true,
        firstName: true,
        lastName: true,
        name: true,
        isAdmin: true,
        description: true
      }
    });

    allUsers.forEach(user => {
      const status = sessionStatusByUser.get(user.id);
      const newUser: UserInListDto = {
        id: user.id,
        name: user.name,
        isAdmin: user.isAdmin,
        description: user.description,
        displayName: userDisplayName(user),
        email: user.emailPublishApproved ? user.email : '',
        lastActivity: status?.lastActivity
      };
      if (user.isAdmin) {
        returnUsers.admins.push(newUser);
      } else if (workspaceGroupAdmins.includes(user.id)) {
        returnUsers.workspaceGroupAdmins.push(newUser);
      } else if (users.includes(user.id)) {
        returnUsers.users.push(newUser);
      }
    });

    return returnUsers;
  }

  /**
   * Every account with its sessions, for the administration's user list. `withWorkspaceCount` adds
   * how many workspaces each one is assigned to, as {@link findWorkspacesOf} lists them (#2441). Only
   * an administrator's list may carry it: group admins read the same list.
   */
  async findAllFull(withWorkspaceCount = false): Promise<UserFullDto[]> {
    const sessionStatusByUser = await this.getSessionStatusByUser();
    const workspaceCountByUser = withWorkspaceCount ? await this.countWorkspacesByUser() : undefined;
    const users = await this.findUsersOrderedByName();
    return users.map(user => {
      const status = sessionStatusByUser.get(user.id);
      return <UserFullDto>{
        id: user.id,
        name: user.name,
        isAdmin: user.isAdmin,
        description: user.description,
        lastName: user.lastName,
        firstName: user.firstName,
        email: user.email,
        emailPublishApproved: user.emailPublishApproved,
        lastActivity: status?.lastActivity,
        isLoggedIn: status?.isLoggedIn || false,
        activityStatus: status?.activityStatus || 'inactive',
        sessions: status?.sessions || [],
        ...(workspaceCountByUser && { workspaceCount: workspaceCountByUser.get(user.id) ?? 0 })
      };
    });
  }

  // Counted by the database: the list is polled every 15 s by each open administration tab.
  // An account without a workspace is absent.
  private async countWorkspacesByUser(): Promise<Map<number, number>> {
    const rows = await this.workspaceUsersRepository
      .createQueryBuilder('workspaceUser')
      .select('workspaceUser.userId', 'userId')
      .addSelect('COUNT(*)', 'count')
      .groupBy('workspaceUser.userId')
      .getRawMany<{ userId: number; count: string }>();
    return new Map(rows.map(row => [Number(row.userId), Number(row.count)]));
  }

  /**
   * The workspaces the user is assigned to, for the administrators' user list: with none left, an
   * account may be one to delete (#942). An administrator's access to every workspace without an
   * assignment is not among them. Sorted by group, then by name. An account that does not exist
   * (deleted since the list was loaded) is not found, rather than one without a workspace.
   */
  async findWorkspacesOf(userId: number): Promise<AssignedWorkspaceDto[]> {
    if (!await this.usersRepository.exists({ where: { id: userId } })) {
      throw new AdminUserNotFoundException(userId, 'GET');
    }
    const assignments = await this.workspaceUsersRepository.find({
      where: { userId },
      relations: { workspace: { workspaceGroup: true } },
      select: {
        workspaceId: true,
        accessLevel: true,
        workspace: {
          id: true, name: true, groupId: true, workspaceGroup: { id: true, name: true }
        }
      }
    });
    return assignments
      .map(assignment => ({
        id: assignment.workspaceId,
        name: assignment.workspace.name,
        groupId: assignment.workspace.groupId,
        groupName: assignment.workspace.workspaceGroup.name,
        accessLevel: assignment.accessLevel
      }))
      .sort((a, b) => compareText(a.groupName, b.groupName) || compareText(a.name, b.name));
  }

  async findOne(id: number): Promise<UserFullDto> {
    this.logger.log(`Returning user with id: ${id}`);
    const user = await this.usersRepository.findOne({
      where: { id: id }
    });
    if (user) {
      return <UserFullDto>{
        id: user.id,
        name: user.name,
        isAdmin: user.isAdmin,
        description: user.description,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        emailPublishApproved: user.emailPublishApproved
      };
    }
    throw new AdminUserNotFoundException(id, 'GET');
  }

  async hasUsers(): Promise<boolean> {
    const user = await this.usersRepository.findOne({
      where: { id: MoreThan(0) },
      select: { id: true }
    });
    return !!user;
  }

  async create(user: CreateUserDto): Promise<number> {
    this.logger.log(`Creating user with name: ${user.name}`);
    // Only the fields of a new user: nothing validates the body, and an `id` sent along had `save`
    // overwrite the name, the password and the admin flag of that user (#2030).
    const newUser = this.usersRepository.create({
      name: user.name,
      password: UsersService.getPasswordHash(user.password),
      isAdmin: user.isAdmin,
      description: user.description,
      email: user.email,
      lastName: user.lastName,
      firstName: user.firstName,
      issuer: user.issuer,
      identity: user.identity
    });
    await this.usersRepository.save(newUser);
    return newUser.id;
  }

  async getUserByNameAndPassword(name: string, password: string): Promise<number | null> {
    const user = await this.usersRepository.findOne({
      where: { name: name },
      select: { id: true, password: true }
    });
    if (user && bcrypt.compareSync(password, user.password)) {
      return user.id;
    }
    return null;
  }

  async getUserIsAdmin(userId: number): Promise<boolean> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: { isAdmin: true }
    });
    if (user) return user.isAdmin;
    return false;
  }

  async setPassword(userId: number, oldPassword: string, newPassword: string): Promise<boolean> {
    this.logger.log(`Setting password for user with id: ${userId}.`);
    const userForName = await this.usersRepository.findOne({
      where: { id: userId },
      select: { name: true }
    });
    if (userForName) {
      const userForId = await this.getUserByNameAndPassword(userForName.name, oldPassword);
      if (userForId) {
        const userToUpdate = await this.usersRepository.findOne({
          where: { id: userForId }
        });
        userToUpdate.password = UsersService.getPasswordHash(newPassword);
        await this.usersRepository.save(userToUpdate);
        return true;
      }
    }
    return false;
  }

  async canAccessWorkSpace(userId: number, workspaceId: number): Promise<boolean> {
    const wsUser = await this.workspaceUsersRepository.findOne({
      where: { userId, workspaceId }
    });
    if (wsUser) return true;
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
      select: { groupId: true }
    });
    // No workspace, no access. This used to fail on `workspace.groupId` and answer with a 500.
    if (!workspace) return false;
    // An administrator enters every workspace without being assigned to it; what they may do
    // there is decided by WorkspaceUserService (#1571).
    if (await this.getUserIsAdmin(userId)) return true;
    return this.isWorkspaceGroupAdmin(userId, workspace.groupId);
  }

  async isWorkspaceGroupAdmin(userId: number, workspaceGroupId?: number): Promise<boolean> {
    if (workspaceGroupId) {
      const wsgAdmin = await this.workspaceGroupAdminRepository.findOne({
        where: { workspaceGroupId, userId }
      });
      return !!wsgAdmin;
    }
    const wsgAdmin = await this.workspaceGroupAdminRepository.findOne({
      where: { userId }
    });
    return !!wsgAdmin;
  }

  async isUserLoggedIn(userId: number): Promise<boolean> {
    const sessionStatusByUser = await this.getSessionStatusByUser();
    return sessionStatusByUser.get(userId)?.isLoggedIn || false;
  }

  async getLongName(userId: number): Promise<string> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: { lastName: true, firstName: true, name: true }
    });
    return UsersService.longNameOf(user);
  }

  /**
   * Who a new comment is by: the user of the token, signed with the name they go by -- the long
   * name, or the login name where the account has none, which is what the frontend shows for them
   * (`userLongName || userName`). A review link logs in as no one (id 0); its visitor signs with
   * the name they typed, since there is no other (#1776).
   */
  async commentAuthorOf(userId: number, typedName?: string): Promise<{ id: number; name: string }> {
    if (!userId) return { id: 0, name: typedName ?? '' };
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: { lastName: true, firstName: true, name: true }
    });
    return { id: userId, name: UsersService.longNameOf(user) || user?.name || '' };
  }

  /** "Last, First", the last name alone, or the first name alone; empty without either. */
  private static longNameOf(user: Pick<User, 'lastName' | 'firstName'> | null): string {
    if (!user) return '';
    if (user.lastName) return user.firstName ? `${user.lastName}, ${user.firstName}` : user.lastName;
    return user.firstName || '';
  }

  /**
   * Deletes the accounts, but not the caller's own and not the last administrator: without one no
   * one reaches the user administration any more, and without any account `init-login` makes the
   * next visitor an administrator (#1949).
   */
  async remove(ids: number[], ownId: number): Promise<void> {
    if (ids.includes(ownId)) {
      throw new BadRequestException('An administrator cannot delete their own account.');
    }
    await this.usersRepository.manager.transaction(async manager => {
      await UsersService.refuseToRemoveLastAdmin(manager, ids);
      this.logger.log(`Deleting users with ids: ${ids}`);
      await manager.delete(User, ids);
    });
  }

  /**
   * Throws when no administrator would remain beside the given accounts. Apart from a request
   * against the caller's own account, this happens only when two administrators delete or demote
   * each other at the same time; the rows are therefore locked until the caller's transaction
   * ends, so that the second request waits for the first and then counts what it left, whether it
   * deletes or demotes (#1950). They are found rather
   * than counted because Postgres refuses a row lock together with an aggregate, and in the order
   * of their ids so that two requests cannot lock them crosswise. `FOR NO KEY UPDATE` keeps out a
   * second removal as `FOR UPDATE` would, but not the foreign key checks of a login, which
   * reference these rows.
   */
  private static async refuseToRemoveLastAdmin(manager: EntityManager, ids: number[]): Promise<void> {
    const admins = await manager.find(User, {
      where: { isAdmin: true },
      select: { id: true },
      order: { id: 'ASC' },
      lock: { mode: 'for_no_key_update' }
    });
    if (admins.every(admin => ids.includes(admin.id))) {
      throw new BadRequestException('At least one administrator must remain.');
    }
  }

  /**
   * Changes an account, but takes the administrator right neither from the caller's own account
   * nor from the last administrator, for the reasons `remove` gives (#1950). The other fields of
   * the own account stay open to change.
   */
  async patch(userId: number, userData: UserFullDto, ownId: number): Promise<void> {
    if (userId === ownId && userData.isAdmin === false) {
      throw new BadRequestException('An administrator cannot take away their own administrator right.');
    }
    await this.usersRepository.manager.transaction(async manager => {
      // Every demotion locks, whatever the read below would show: an account that read as no
      // administrator could have become one meanwhile, and its demotion would pass the count.
      if (userData.isAdmin === false) await UsersService.refuseToRemoveLastAdmin(manager, [userId]);
      this.logger.log(`Updating user with id: ${userId}`);
      const userToUpdate = await manager.findOne(User, {
        where: { id: userId },
        select: {
          name: true,
          isAdmin: true,
          description: true,
          password: true,
          id: true,
          firstName: true,
          lastName: true,
          email: true
        }
      });
      if (!userToUpdate) throw new AdminUserNotFoundException(userId, 'PATCH');
      if (typeof userData.isAdmin === 'boolean') userToUpdate.isAdmin = userData.isAdmin;
      if (userData.name) userToUpdate.name = userData.name;
      if (userData.description) userToUpdate.description = userData.description;
      if (userData.password) userToUpdate.password = UsersService.getPasswordHash(userData.password);
      if (userData.lastName) userToUpdate.lastName = userData.lastName;
      if (userData.firstName) userToUpdate.firstName = userData.firstName;
      if (userData.email) userToUpdate.email = userData.email;
      await manager.save(userToUpdate);
    });
  }

  async patchMyData(userData: MyDataDto): Promise<void> {
    const userToUpdate = await this.usersRepository.findOne({
      where: { id: userData.id },
      select: {
        description: true,
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        emailPublishApproved: true
      }
    });
    if (userData.description) userToUpdate.description = userData.description;
    if (userData.lastName) userToUpdate.lastName = userData.lastName;
    if (userData.firstName) userToUpdate.firstName = userData.firstName;
    if (userData.email) userToUpdate.email = userData.email;
    if (typeof userData.emailPublishApproved === 'boolean') {
      userToUpdate.emailPublishApproved = userData.emailPublishApproved;
    }
    await this.usersRepository.save(userToUpdate);
  }

  async setUsersByWorkspace(workspaceId: number, users: UserWorkspaceAccessDto[]) {
    this.logger.log(`Adding users for workspaceId: ${workspaceId}`);
    assertAccessLevels(users);
    const usersBefore = await this.workspaceUsersRepository.find({
      where: { workspaceId },
      select: { userId: true }
    });
    await this.workspaceUsersRepository.delete({ workspaceId: workspaceId });
    await this.workspaceUsersRepository.save(users.map(user => this.workspaceUsersRepository.create({
      userId: user.id,
      workspaceId: workspaceId,
      accessLevel: user.accessLevel
    })));
    // What each user has seen of the units: forgotten for whoever left the workspace, nothing yet for
    // a unit a user has no row for, kept for the rest. For all units at once (#2288). Only who was in it
    // can leave it: an admin outside the workspace, or someone whose submitted units lie in it, has a row
    // as well, and keeps it (#2331). Nothing validates the body, so its ids may come as strings.
    const userIds = users.map(user => Number(user.id));
    await this.unitUserService.deleteUnitUsers(
      [workspaceId],
      usersBefore.map(user => user.userId).filter(userId => !userIds.includes(userId))
    );
    await this.unitUserService.addUnitUsers([workspaceId], userIds);
    await removeLocksWithoutWriteAccess(this.workspaceUsersRepository.manager, [Number(workspaceId)]);
  }

  // TODO: mit Dtos
  async setWorkspaceGroupAdmins(workspaceGroupId: number, users: number[]) {
    return this.workspaceGroupAdminRepository.delete({ workspaceGroupId: workspaceGroupId }).then(async () => {
      await Promise.all(users.map(async userId => {
        const newWorkspaceGroupAdmin = this.workspaceGroupAdminRepository.create(<WorkspaceGroupAdmin>{
          userId: userId,
          workspaceGroupId: workspaceGroupId
        });
        await this.workspaceGroupAdminRepository.save(newWorkspaceGroupAdmin);
      }));
    });
  }

  async updateLastActivity(userId: number, sessionId?: string): Promise<void> {
    // Defensive: without a concrete sessionId we must never touch every session of
    // the user (that would let a single request affect all of a user's browsers).
    if (!sessionId) return;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + PASSIVE_THRESHOLD_MS);
    await this.userSessionRepository.update(
      { userId, sessionId },
      { lastActivity: now, expiresAt }
    );
  }

  private async getSessionStatusByUser(): Promise<Map<number, {
    isLoggedIn: boolean;
    lastActivity?: Date;
    activityStatus: UserActivityStatus;
    sessions: UserSessionInfoDto[];
  }>> {
    const nowMs = Date.now();
    const sessionInfosByUser = new Map<number, UserSessionInfoDto[]>();

    // Sessions first, tokens second: a session created between the two reads is missing
    // from the token set, and only its own lastActivity keeps it out of 'orphaned'.
    const allSessions = await this.userSessionRepository.find();
    const resumableSessionIds = await this.findResumableSessionIds(new Date(nowMs));

    allSessions
      .filter(session => UsersService.isSessionStillValid(session.expiresAt, nowMs))
      .forEach(session => {
        const sessionInfo: UserSessionInfoDto = {
          sessionId: session.sessionId,
          lastActivity: session.lastActivity,
          activityStatus: UsersService.calculateSessionStatus(
            session.lastActivity,
            resumableSessionIds.has(session.sessionId),
            nowMs
          )
        };
        const existing = sessionInfosByUser.get(session.userId) || [];
        existing.push(sessionInfo);
        sessionInfosByUser.set(session.userId, existing);
      });

    const sessionsByUser = new Map<number, {
      isLoggedIn: boolean;
      lastActivity?: Date;
      activityStatus: UserActivityStatus;
      sessions: UserSessionInfoDto[];
    }>();

    sessionInfosByUser.forEach((sessions, userId) => {
      const latestSession = sessions
        .reduce<UserSessionInfoDto | undefined>(
          (latest, current) => (UsersService
            .isNewerSession(current.lastActivity as Date, latest?.lastActivity) ? current : latest),
          undefined
        );
      const latestNonOrphanedSession = sessions
        .filter(session => session.activityStatus !== 'orphaned')
        .reduce<UserSessionInfoDto | undefined>(
          (latest, current) => (UsersService
            .isNewerSession(current.lastActivity as Date, latest?.lastActivity) ? current : latest),
          undefined
        );

      sessionsByUser.set(userId, {
        isLoggedIn: !!latestNonOrphanedSession,
        lastActivity: latestSession?.lastActivity,
        activityStatus: latestNonOrphanedSession?.activityStatus || 'orphaned',
        sessions
      });
    });

    return sessionsByUser;
  }

  /**
   * The sessionIds a refresh token can still resume. An expired token is no key at all, so a
   * session left with nothing but expired ones can no longer be continued.
   */
  private async findResumableSessionIds(now: Date): Promise<Set<string>> {
    const liveTokens = await this.refreshTokenRepository.find({
      where: { expiresAt: MoreThan(now) },
      select: { sessionId: true }
    });
    return new Set(liveTokens.map(token => token.sessionId));
  }

  /**
   * A session is what its keys make it, and there are exactly two. While the last interaction is
   * younger than ACTIVE_THRESHOLD_MS an access token issued for it can still be valid, so someone
   * can be working in it right now: 'active'. After that only the refresh token is left, and while
   * an unexpired one exists the session is merely unused -- whoever opens that browser again
   * continues in it: 'passive'. Only when neither key is left is the session 'orphaned': nobody can
   * return to it, and it should have gone when its last token did.
   *
   * Deliberately not decided by liveness ("is a tab still open?"). A closed browser is the ordinary
   * way to leave a session, not an anomaly, and reporting it as orphaned made that label mean
   * nothing (#1615). Active is asked first so that the moment between a fresh login writing its
   * session row and writing its first refresh token cannot make a brand-new session look orphaned.
   */
  private static calculateSessionStatus(
    lastActivity: Date,
    isResumable: boolean,
    nowMs: number
  ): SessionActivityStatus {
    const ageMs = nowMs - new Date(lastActivity).getTime();
    if (ageMs <= ACTIVE_THRESHOLD_MS) return 'active';
    return isResumable ? 'passive' : 'orphaned';
  }

  private static isSessionStillValid(expiresAt: Date, nowMs: number): boolean {
    return new Date(expiresAt).getTime() > nowMs;
  }

  private static isNewerSession(candidate: Date, current?: Date): boolean {
    return !current || new Date(candidate).getTime() > new Date(current).getTime();
  }

  private static getPasswordHash(stringToHash: string): string {
    return bcrypt.hashSync(stringToHash, 11);
  }
}
