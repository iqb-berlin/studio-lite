import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AccessLevel } from '@studio-lite/shared-code';
import Workspace from '../entities/workspace.entity';
import WorkspaceUser from '../entities/workspace-user.entity';
import User from '../entities/user.entity';
import { UnitUserService } from './unit-user.service';

/**
 * The level an administrator holds in every workspace without being assigned to it: commenter,
 * the lowest level that opens a unit (#1571). An assignment with a higher level still counts.
 */
export const ADMIN_IMPLICIT_ACCESS_LEVEL = AccessLevel.Commenter;

/**
 * The access ladder in one place: whether a user is assigned to a workspace at all, and whether
 * their level is enough to comment, write, manage or delete. The guards in `guards/` are thin
 * wrappers around exactly these questions.
 *
 * A user with no row counts as level 0, so an unassigned user fails every question but the bare
 * `hasAccess`, which asks for the row itself.
 *
 * Administrators are the exception to both: for reading and commenting they hold at least
 * {@link ADMIN_IMPLICIT_ACCESS_LEVEL} everywhere, with no row written for it -- a row would put
 * them into the workspace's user list. Writing, managing and deleting still need the row (#1571).
 */
@Injectable()
export class WorkspaceUserService {
  private readonly logger = new Logger(WorkspaceUserService.name);

  constructor(
    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
    @InjectRepository(WorkspaceUser)
    private workspaceUserRepository: Repository<WorkspaceUser>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    private unitUserService: UnitUserService
  ) {}

  /**
   * The level the user holds in the workspace: the assigned one, raised to
   * {@link ADMIN_IMPLICIT_ACCESS_LEVEL} for an administrator. `null` when the user is neither
   * assigned nor an administrator -- and for a workspace that does not exist, which an
   * administrator must not be let into either.
   */
  async accessLevel(userId: number, workspaceId: number): Promise<AccessLevel | null> {
    const workspaceUser = await this.workspaceUserRepository.findOne({
      where: {
        userId: userId,
        workspaceId: workspaceId
      }
    });
    const isAdmin = await this.isAdmin(userId);
    if (workspaceUser) {
      return isAdmin ?
        Math.max(workspaceUser.accessLevel, ADMIN_IMPLICIT_ACCESS_LEVEL) :
        workspaceUser.accessLevel;
    }
    if (isAdmin && await this.workspaceRepository.exists({ where: { id: workspaceId } })) {
      return ADMIN_IMPLICIT_ACCESS_LEVEL;
    }
    return null;
  }

  private async isAdmin(userId: number): Promise<boolean> {
    if (!userId) return false;
    return this.usersRepository.exists({ where: { id: userId, isAdmin: true } });
  }

  /**
   * Takes the user out of every workspace of the group. What they have seen of the units is forgotten
   * only in the workspaces they were in and that are not among `keptWorkspaceIds`. It used to be
   * forgotten in all of them, and every comment in the group counted as new again after any change to
   * their workspaces (#2290). A workspace they were never in keeps it too: an admin outside it, or
   * someone whose submitted units lie in it, has a row there as well (#2331).
   */
  async deleteAllByWorkspaceGroup(workspaceGroupId: number, userId: number, keptWorkspaceIds: number[]) {
    this.logger.log(`Removing user ${userId} from the workspaces of group ${workspaceGroupId}`);
    const workspaces = await this.workspaceRepository.find({
      where: { groupId: workspaceGroupId },
      select: { id: true }
    });
    const workspaceIds = workspaces.map(workspace => workspace.id);
    if (!workspaceIds.length) return;
    const assigned = await this.workspaceUserRepository.find({
      where: { userId: userId, workspaceId: In(workspaceIds) },
      select: { workspaceId: true }
    });
    await this.workspaceUserRepository.delete({ userId: userId, workspaceId: In(workspaceIds) });
    await this.unitUserService.deleteUnitUsers(
      assigned.map(workspace => workspace.workspaceId).filter(workspaceId => !keptWorkspaceIds.includes(workspaceId)),
      [userId]
    );
  }

  async hasAccess(userId: number, workspaceId: number) {
    return (await this.accessLevel(userId, workspaceId)) !== null;
  }

  /**
   * Whether the user is assigned to at least one workspace of the group -- what a member needs to
   * read the group's settings, such as its unit states, from inside their workspace (#1712).
   */
  async hasAccessToWorkspaceGroup(userId: number, workspaceGroupId: number): Promise<boolean> {
    return this.workspaceUserRepository.exists({
      where: {
        userId: userId,
        workspace: { groupId: workspaceGroupId }
      }
    });
  }

  async canComment(userId: number, workspaceId: number) {
    return ((await this.accessLevel(userId, workspaceId)) ?? AccessLevel.Guest) >= AccessLevel.Commenter;
  }

  async canWrite(userId: number, workspaceId: number) {
    const workspaceUser = await this.workspaceUserRepository.findOne({
      where: {
        userId: userId,
        workspaceId: workspaceId
      }
    });
    return (workspaceUser?.accessLevel || AccessLevel.Guest) >= AccessLevel.Developer;
  }

  async canDelete(userId: number, workspaceId: number) {
    const workspaceUser = await this.workspaceUserRepository.findOne({
      where: {
        userId: userId,
        workspaceId: workspaceId
      }
    });
    return (workspaceUser?.accessLevel || AccessLevel.Guest) === AccessLevel.Super;
  }

  async canManage(userId: number, workspaceId: number) {
    const workspaceUser = await this.workspaceUserRepository.findOne({
      where: {
        userId: userId,
        workspaceId: workspaceId
      }
    });
    return (workspaceUser?.accessLevel || AccessLevel.Guest) >= AccessLevel.Maintainer;
  }
}
