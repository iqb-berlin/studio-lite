import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import {
  CreateWorkspaceDto,
  WorkspaceGroupDto,
  WorkspaceFullDto,
  WorkspaceSettingsDto,
  UsersWorkspaceInListDto,
  UserWorkspaceAccessDto,
  UserWorkspaceFullDto,
  CodingReportDto,
  WorkspaceInListDto,
  GroupNameDto,
  RenameGroupNameDto,
  UnitRichNoteTagDto
} from '@studio-lite-lib/api-dto';
import {
  AccessLevel, byText, compareText, profileIdsMatch, toW3idProfileId
} from '@studio-lite/shared-code';
import Workspace from '../entities/workspace.entity';
import WorkspaceUser from '../entities/workspace-user.entity';
import WorkspaceGroup from '../entities/workspace-group.entity';
import Unit, { UNIT_GROUP_NAME_MAX_LENGTH } from '../entities/unit.entity';
import { CodingReportClass } from '../classes/coding-report.class';
import { UnitService } from './unit.service';
import { UnitMetadataService } from './unit-metadata.service';
import { AdminWorkspaceNotFoundException } from '../exceptions/admin-workspace-not-found.exception';
import WorkspaceGroupAdmin from '../entities/workspace-group-admin.entity';
import { UsersService } from './users.service';
import { WorkspaceUserService } from './workspace-user.service';
import { UnitUserService } from './unit-user.service';
import { GroupAdminUnprocessableWorkspaceException } from '../exceptions/group-admin-unprocessable-workspace.exception';
import { assertFitsColumn } from '../utils/column-length';
import { eachWithLimit } from '../utils/each-with-limit';
import { keepRichNoteTagLabelsInWorkspaces } from '../utils/rich-note-tag-labels';
import { assertAccessLevels } from '../utils/access-level';
import { SettingService } from './setting.service';
import { removeLocksWithoutWriteAccess } from '../utils/locks-without-write-access';

/**
 * The workspaces: creating and deleting them, moving them between groups, their settings, their
 * unit groups, and who works in them.
 *
 * The settings are the part that reaches furthest -- they decide the default modules and the
 * metadata profiles of every unit in the workspace, so a change here is felt by units that are
 * never touched themselves.
 *
 * A unit group is not a table: it is a name in the settings and the same name on each unit, which
 * is why creating, renaming and removing one all write both sides.
 *
 * The coding report over a workspace is asked for here and built by {@link CodingReportClass} from
 * the units alone.
 */
@Injectable()
export class WorkspaceService {
  private readonly logger = new Logger(WorkspaceService.name);

  constructor(
    @InjectRepository(Workspace)
    private workspacesRepository: Repository<Workspace>,
    @InjectRepository(WorkspaceUser)
    private workspaceUsersRepository: Repository<WorkspaceUser>,
    @InjectRepository(WorkspaceGroup)
    private workspaceGroupRepository: Repository<WorkspaceGroup>,
    @InjectRepository(WorkspaceGroupAdmin)
    private workspaceGroupAdminRepository: Repository<WorkspaceGroupAdmin>,
    @InjectRepository(Unit)
    private unitsRepository: Repository<Unit>,
    private workspaceUserService: WorkspaceUserService,
    private usersService: UsersService,
    private unitService: UnitService,
    private unitMetadataService: UnitMetadataService,
    private unitUserService: UnitUserService,
    private settingService: SettingService
  ) {}

  async getAllWorkspaces(): Promise<WorkspaceFullDto[]> {
    return this.workspacesRepository.find({ order: { id: 'ASC' } });
  }

  async findAll(userId: number): Promise<UsersWorkspaceInListDto[]> {
    this.logger.log(
      `Returning workspaces${userId ? ` for userId: ${userId}` : '.'}`
    );
    const validWorkspaces: UserWorkspaceAccessDto[] = [];
    if (userId) {
      const workspaceUsers: WorkspaceUser[] =
        await this.workspaceUsersRepository.find({ where: { userId: userId } });
      workspaceUsers.forEach(wsU => validWorkspaces.push({
        id: wsU.workspaceId,
        accessLevel: wsU.accessLevel
      })
      );
    }
    const workspaces: Workspace[] = (await this.workspacesRepository.find())
      .filter(w => !userId || validWorkspaces.find(validWorkspace => validWorkspace.id === w.id));
    workspaces.sort(byText(workspace => workspace.name));
    const unitsCounts = await this.unitService.countByWorkspace(workspaces.map(workspace => workspace.id));
    return workspaces.map(workspace => ({
      id: workspace.id,
      name: workspace.name,
      userAccessLevel:
        validWorkspaces.find(
          validWorkspace => validWorkspace.id === workspace.id
        )?.accessLevel || AccessLevel.Guest,
      groupId: workspace.groupId,
      dropBoxId: workspace.dropBoxId,
      settings: workspace.settings,
      unitsCount: unitsCounts.get(workspace.id) ?? 0
    }));
  }

  async setWorkspacesByUser(
    userId: number,
    workspaceGroupId: number,
    workspaces: UserWorkspaceAccessDto[]
  ) {
    this.logger.log(`Set workspace for userId: ${userId}.`);
    assertAccessLevels(workspaces);
    // Nothing validates the body: an id sent as a string would never equal a stored one, and what the
    // user has seen would be forgotten in the workspaces they keep
    const workspaceIds = workspaces.map(workspace => Number(workspace.id));
    await this.workspaceUserService.deleteAllByWorkspaceGroup(workspaceGroupId, userId, workspaceIds);
    await Promise.all(workspaces.map(workspace => this.workspaceUsersRepository.save(
      this.workspaceUsersRepository.create(<WorkspaceUser>{
        userId: userId,
        workspaceId: workspace.id,
        accessLevel: workspace.accessLevel
      })
    )));
    // What the user has seen of the units stays in the workspaces they keep; in those they join,
    // every unit starts as not seen yet (#2290)
    await this.unitUserService.addUnitUsers(workspaceIds, [userId]);
    const groupWorkspaces = await this.workspacesRepository.find({
      where: { groupId: workspaceGroupId },
      select: { id: true }
    });
    await removeLocksWithoutWriteAccess(
      this.workspaceUsersRepository.manager,
      groupWorkspaces.map(workspace => workspace.id)
    );
  }

  /**
   * A user's workspaces in one group, as the admin of that group sees them to tick the boxes of the
   * group page. The group comes from the path, where the guard has checked it (#1216); before, the
   * answer held the user's workspaces in every group the requester administered (#1650).
   *
   * {@link findAll} stays as it is: it also builds a user's own list of workspaces
   * ({@link findAllGroupwise}), where no group is asked for.
   */
  async findAllInGroup(userId: number, workspaceGroupId: number): Promise<UsersWorkspaceInListDto[]> {
    const workspaces = await this.findAll(userId);
    return workspaces.filter(workspace => workspace.groupId === workspaceGroupId);
  }

  async findAllGroupwise(userId?: number): Promise<WorkspaceGroupDto[]> {
    this.logger.log(
      `Returning groupwise ordered workspaces${
        userId ? ` for userId: ${userId}` : '.'
      }`
    );
    let workspaceGroupsToAdminList: number[] = [];
    let isSuperAdmin = false;
    if (userId) {
      isSuperAdmin = await this.usersService.getUserIsAdmin(userId);
      if (!isSuperAdmin) {
        const workspaceGroupsToAdmin =
          await this.workspaceGroupAdminRepository.find({
            where: { userId: userId },
            select: { workspaceGroupId: true }
          });
        workspaceGroupsToAdminList = workspaceGroupsToAdmin.map(
          workspaceGroup => workspaceGroup.workspaceGroupId
        );
      }
    }
    const workspaceGroups = await this.workspaceGroupRepository.find();
    workspaceGroups.sort(byText(workspaceGroup => workspaceGroup.name));
    const workspaces = await this.findAll(userId);
    const myReturn: WorkspaceGroupDto[] = [];
    workspaceGroups.forEach(workspaceGroup => {
      const localWorkspaceGroup = <WorkspaceGroupDto>{
        id: workspaceGroup.id,
        name: workspaceGroup.name,
        isAdmin:
          isSuperAdmin ||
          workspaceGroupsToAdminList.indexOf(workspaceGroup.id) >= 0,
        workspaces: workspaces.filter(ws => workspaceGroup.id === ws.groupId)
      };
      if (
        !userId ||
        localWorkspaceGroup.isAdmin ||
        localWorkspaceGroup.workspaces.length > 0
      ) {
        myReturn.push(localWorkspaceGroup);
      }
    });
    return myReturn;
  }

  async findAllByGroup(
    workspaceGroupId: number
  ): Promise<WorkspaceInListDto[]> {
    const workspaces: Workspace[] = await this.workspacesRepository.find({
      where: { groupId: workspaceGroupId }
    });
    workspaces.sort(byText(workspace => workspace.name));
    const unitsCounts = await this.unitService.countByWorkspace(workspaces.map(workspace => workspace.id));
    return workspaces.map(workspace => ({
      id: workspace.id,
      name: workspace.name,
      groupId: workspaceGroupId,
      dropBoxId: workspace.dropBoxId,
      settings: workspace.settings,
      unitsCount: unitsCounts.get(workspace.id) ?? 0
    }));
  }

  /**
   * The groups these workspaces belong to, each named once, in a single query. Ids that belong to
   * no workspace are simply absent: a caller deciding whether someone may touch this list wants
   * the groups it actually reaches, not a failure over an id that has gone in the meantime.
   */
  async findGroupIdsOfWorkspaces(ids: number[]): Promise<number[]> {
    const workspaces = await this.workspacesRepository.find({
      where: { id: In(ids) },
      select: { groupId: true }
    });
    return [...new Set(workspaces.map(workspace => workspace.groupId))];
  }

  async findOne(id: number): Promise<WorkspaceFullDto> {
    this.logger.log(`Returning workspace with id: ${id}`);
    const workspace = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    if (workspace) {
      // TODO: ist das richtig, hier eine zweite Anfrage zu starten?
      const workspaceGroup = await this.workspaceGroupRepository.findOne({
        where: { id: workspace.groupId }
      });
      return <WorkspaceFullDto>{
        id: workspace.id,
        name: workspace.name,
        groupId: workspace.groupId,
        dropBoxId: workspace.dropBoxId,
        groupName: workspaceGroup.name,
        settings: workspace.settings
      };
    }
    throw new AdminWorkspaceNotFoundException(id, 'GET');
  }

  async findOneByUser(
    id: number,
    userId: number
  ): Promise<UserWorkspaceFullDto> {
    this.logger.log(`Returning workspace with id: ${id}`);
    const workspace = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    // The level includes the one an administrator holds without being assigned (#1571); the
    // frontend opens the workspace with it, so an unassigned administrator sees it as commenter.
    const userAccessLevel = await this.workspaceUserService.accessLevel(userId, id);
    if (workspace && userAccessLevel !== null) {
      const workspaceGroup = await this.workspaceGroupRepository.findOne({
        where: { id: workspace.groupId }
      });
      // Only a drop box submissions are accepted for: a deleted workspace stays set as the drop box of
      // those that submitted to it, and the button to submit was then offered and refused (#2232)
      const dropBox = await this.dropBoxOf(workspace, workspace.dropBoxId);
      return <UserWorkspaceFullDto>{
        id: workspace.id,
        name: workspace.name,
        groupId: workspace.groupId,
        dropBoxId: dropBox?.id ?? null,
        dropBoxName: dropBox?.name,
        groupName: workspaceGroup.name,
        userAccessLevel: userAccessLevel,
        // A rename onto an existing group left its name twice in the settings until #1989
        settings: workspace.settings?.unitGroups ?
          { ...workspace.settings, unitGroups: [...new Set(workspace.settings.unitGroups)] } :
          workspace.settings
      };
    }
    throw new AdminWorkspaceNotFoundException(id, 'GET');
  }

  async findAllWorkspaceGroups(id: number): Promise<string[]> {
    this.logger.log(`Returning groups of workspace with id: ${id}`);
    const workspace = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    if (workspace) {
      const settingsGroups = workspace.settings?.unitGroups || [];
      const unitGroups = await this.unitsRepository.find({
        where: { workspaceId: id },
        select: { groupName: true }
      });
      // Each name once: a rename onto an existing group left it twice in the settings until #1989
      return [...new Set([...unitGroups.map(u => u.groupName), ...settingsGroups])]
        .filter(g => !!g)
        .sort(compareText);
    }
    throw new AdminWorkspaceNotFoundException(id, 'GET');
  }

  async create(workspace: CreateWorkspaceDto): Promise<number> {
    const workspaceGroup = await this.workspaceGroupRepository.findOne({
      where: { id: workspace.groupId }
    });
    const isBackupFolder = workspaceGroup.name.toLowerCase().includes('backup');
    if (isBackupFolder) {
      const workspaces = await this.workspacesRepository.find({
        where: { groupId: workspace.groupId }
      });
      if (workspaces.length >= 10) {
        // same maximum used in frontend
        this.logger.warn(
          `Cannot create more than 10 workspaces in backup group: ${workspaceGroup.name}`
        );
        throw new GroupAdminUnprocessableWorkspaceException(
          workspace.groupId,
          'POST'
        );
      }
    }
    this.logger.log(`Creating workspace with name: ${workspace.name}`);
    // Only what the body may decide: nothing validates it, and an `id` sent along had `save`
    // overwrite that workspace, a `dropBoxId` set any drop box at all (#2029).
    const newWorkspace = this.workspacesRepository.create({
      name: workspace.name,
      groupId: workspace.groupId,
      settings: {
        ...new WorkspaceSettingsDto(),
        hiddenRoutes: ['notes']
      }
    });
    const savedWorkspace = await this.workspacesRepository.save(newWorkspace);
    this.logger.log(
      `Workspace created successfully with ID: ${savedWorkspace.id}`
    );
    return savedWorkspace.id;
  }

  private async createGroup(id: number, newGroup: string): Promise<void> {
    const workspaceToUpdate = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    const settings = workspaceToUpdate.settings || {
      defaultEditor: '',
      defaultPlayer: '',
      defaultSchemer: '',
      unitGroups: []
    };
    if (!settings.unitGroups) settings.unitGroups = [];
    const transformedGroups = settings.unitGroups.map(g => g.toUpperCase());
    if (transformedGroups.indexOf(newGroup.toUpperCase()) < 0) {
      settings.unitGroups.push(newGroup);
      workspaceToUpdate.settings = settings;
      await this.workspacesRepository.save(workspaceToUpdate);
    }
  }

  /**
   * One row per coding variable of every unit in the workspace -- see {@link CodingReportClass}
   * for what the rows say. Which tabs the workspace hides decides which missing schemes count (#2478).
   */
  async getCodingReport(id: number): Promise<CodingReportDto[]> {
    const workspace = await this.workspacesRepository.findOne({ where: { id }, select: { id: true, settings: true } });
    return CodingReportClass.build(
      id,
      await this.unitService.findAllForCoding(id),
      workspace?.settings?.hiddenRoutes ?? []
    );
  }

  /**
   * Moves workspaces into another group, resets the state of their units, keeps the tag names of their notes
   * (#2359) and drops the drop boxes between moved and remaining workspaces -- including those of remaining
   * workspaces, which share the group the controller checked (#1984, #2027). Ids that belong to no workspace are
   * passed over, as by {@link remove}. All of it happens together or not at all: a workspace left moved with its old
   * states would be passed over by a second attempt, as it is in the target group.
   */
  async patchWorkspaceGroups(ids: number[], newWorkspaceGroupId: number): Promise<void> {
    // Nothing validates the body: a target sent as a string would never equal a stored group,
    // and the states of workspaces that stay where they are would be reset.
    const targetId = Number(newWorkspaceGroupId);
    const workspaces = await this.workspacesRepository.find({
      where: { id: In(ids) },
      select: { id: true, groupId: true }
    });
    const moved = workspaces.filter(workspace => workspace.groupId !== targetId);
    const movedIds = moved.map(workspace => workspace.id);
    if (!movedIds.length) return;
    // The rich note tags are defined per group as well: the notes keep the names of the tags the target does not
    // know (#2359). Each group's tags are read once, before the transaction.
    const targetTags = await this.settingService.findUnitRichNoteTags(targetId);
    const sourceTags = new Map<number, UnitRichNoteTagDto[]>();
    await eachWithLimit([...new Set(moved.map(workspace => workspace.groupId))], 1, async groupId => {
      sourceTags.set(groupId, await this.settingService.findUnitRichNoteTags(groupId));
    });
    await this.workspacesRepository.manager.transaction(async manager => {
      await eachWithLimit(moved, 1, async workspace => {
        await keepRichNoteTagLabelsInWorkspaces(
          manager,
          [workspace.id],
          { sourceTags: sourceTags.get(workspace.groupId), targetTags }
        );
      });
      await manager.update(Workspace, { id: In(movedIds) }, { groupId: targetId });
      await manager.update(Unit, { workspaceId: In(movedIds) }, { state: '0' });
      // A drop box is a workspace of the same group (#1805): links the move would stretch across
      // the group boundary are dropped, in both directions; moved together, they stay (#2027).
      await manager.update(Workspace, { id: In(movedIds), dropBoxId: Not(In(movedIds)) }, { dropBoxId: null });
      await manager.update(Workspace, { id: Not(In(movedIds)), dropBoxId: In(movedIds) }, { dropBoxId: null });
    });
  }

  async patchGroupName(
    workspaceId: number,
    dto: GroupNameDto | RenameGroupNameDto
  ): Promise<void> {
    if (dto.operation === 'remove') {
      return this.removeGroup(workspaceId, dto.groupName);
    }
    // Only the name to be written is checked, before anything is: a longer one would rename the
    // settings and then fail on the units (#2131). A longer group already in the settings can still
    // be renamed or removed.
    if (dto.operation === 'rename' && 'newGroupName' in dto) {
      assertFitsColumn('group', dto.newGroupName, UNIT_GROUP_NAME_MAX_LENGTH);
      return this.renameGroupName(workspaceId, dto.groupName, dto.newGroupName);
    }
    assertFitsColumn('group', dto.groupName, UNIT_GROUP_NAME_MAX_LENGTH);
    return this.createGroup(workspaceId, dto.groupName);
  }

  private async renameGroupName(
    id: number,
    oldName: string,
    newName: string
  ): Promise<void> {
    const workspaceToUpdate = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    const settings = workspaceToUpdate.settings || {
      defaultEditor: '',
      defaultPlayer: '',
      defaultSchemer: '',
      unitGroups: []
    };
    if (!settings.unitGroups) settings.unitGroups = [];
    const groupPos = settings.unitGroups.indexOf(oldName);
    if (groupPos >= 0) settings.unitGroups = settings.unitGroups.filter(g => g !== oldName);
    // Renamed onto an existing group, the two become one: its units join it below (#1989)
    if (!settings.unitGroups.includes(newName)) settings.unitGroups.push(newName);
    workspaceToUpdate.settings = settings;
    await this.workspacesRepository.save(workspaceToUpdate);
    await this.unitsRepository.update(
      {
        workspaceId: id,
        groupName: oldName
      },
      {
        groupName: newName
      }
    );
  }

  private async removeGroup(id: number, groupName: string): Promise<void> {
    const workspaceToUpdate = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    if (workspaceToUpdate.settings?.unitGroups) {
      const groupPos = workspaceToUpdate.settings.unitGroups.indexOf(groupName);
      if (groupPos >= 0) {
        workspaceToUpdate.settings.unitGroups =
          workspaceToUpdate.settings.unitGroups.filter(g => g !== groupName);
      }
      await this.workspacesRepository.save(workspaceToUpdate);
    }
    await this.unitsRepository.update(
      {
        workspaceId: id,
        groupName: groupName
      },
      {
        groupName: ''
      }
    );
  }

  async patchName(id: number, newName: string): Promise<void> {
    const workspaceToUpdate = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    workspaceToUpdate.name = newName;
    await this.workspacesRepository.save(workspaceToUpdate);
  }

  /**
   * The drop box set for the workspace, or `null` when it has none, does not exist, or is no drop
   * box by the rule of {@link isDropBoxFor} -- such as one a move before #2027 left in another group.
   */
  async dropBoxIdOf(id: number): Promise<number | null> {
    const workspace = await this.workspacesRepository.findOne({
      where: { id: id },
      select: { id: true, groupId: true, dropBoxId: true }
    });
    if (!workspace?.dropBoxId) return null;
    return await this.isDropBoxFor(workspace, workspace.dropBoxId) ? workspace.dropBoxId : null;
  }

  /** A drop box is another workspace of the same group (#1805): asked when it is set and when it is used. */
  private async isDropBoxFor(workspace: Workspace, dropBoxId: number): Promise<boolean> {
    return !!await this.dropBoxOf(workspace, dropBoxId);
  }

  /** The workspace `dropBoxId` names, with its name, if it is a drop box for the workspace; else null. */
  private async dropBoxOf(workspace: Workspace, dropBoxId: number | null): Promise<Workspace | null> {
    if (!dropBoxId) return null;
    const dropBox = await this.workspacesRepository.findOne({
      where: { id: dropBoxId },
      select: { id: true, groupId: true, name: true }
    });
    return dropBox && dropBox.id !== workspace.id && dropBox.groupId === workspace.groupId ? dropBox : null;
  }

  /**
   * Sets the workspace that units of this one are submitted to, or none. A drop box is another
   * workspace of the same group, as the group admin's dialog offers it; anything else was saved as
   * sent, and the submission check of #1780 then sent units wherever it pointed (#1805). A workspace
   * of another group, one that does not exist and the workspace itself are all answered as not
   * found, so the answer tells nothing about workspaces outside the group.
   */
  async patchDropBoxId(id: number, dropBoxId: number | null): Promise<void> {
    const workspaceToUpdate = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    if (dropBoxId && !await this.isDropBoxFor(workspaceToUpdate, dropBoxId)) {
      throw new AdminWorkspaceNotFoundException(dropBoxId, 'PATCH');
    }
    workspaceToUpdate.dropBoxId = dropBoxId || null;
    await this.workspacesRepository.save(workspaceToUpdate);
  }

  /**
   * The configured profile urls are canonicalized before anything else looks at them:
   * checkForProfileUpdate and the mat-select in the settings dialog compare them exactly against
   * the ids stored on the metadata, so a client still holding the retired github spelling must not
   * put it back into the column the 19.0.0 migration just rewrote (#1570).
   */
  static normalizeProfileSettings(settings: WorkspaceSettingsDto): WorkspaceSettingsDto {
    if (!settings) return settings;
    return {
      ...settings,
      ...(settings.unitMDProfile && { unitMDProfile: toW3idProfileId(settings.unitMDProfile) }),
      ...(settings.itemMDProfile && { itemMDProfile: toW3idProfileId(settings.itemMDProfile) })
    };
  }

  /**
   * PATCH, not PUT: a key the request does not carry keeps its stored value.
   *
   * Replacing the whole blob turned every partial request into a removal — a PATCH that only
   * changed defaultEditor arrived without the profile keys, counted as "profile removed", and hid
   * the metadata of every unit in the workspace (order = -1, gone from the export) (#1576).
   * Removing a profile deliberately still works: send the key with null or ''. The distinction is
   * reliable because no ValidationPipe instantiates the DTO — the body arrives as parsed JSON,
   * where an absent key is undefined and JSON cannot encode undefined explicitly.
   */
  async patchSettings(
    id: number,
    settings: WorkspaceSettingsDto
  ): Promise<void> {
    const workspaceToUpdate = await this.workspacesRepository.findOne({
      where: { id: id }
    });
    const normalizedSettings = WorkspaceService.normalizeProfileSettings(settings);
    const mergedSettings: WorkspaceSettingsDto = {
      ...workspaceToUpdate.settings,
      ...WorkspaceService.definedSettings(normalizedSettings)
    };
    // Reclassify first, save after: if a unit update fails, the request fails
    // visibly and the stored settings still name the profile the metadata was
    // classified under. The reverse order would commit settings whose
    // reclassification never happened — silently, since nothing awaited it.
    await this.checkForProfileUpdate(workspaceToUpdate, mergedSettings);
    workspaceToUpdate.settings = mergedSettings;
    await this.workspacesRepository.save(workspaceToUpdate);
  }

  // Guards the merge above against non-JSON callers (tests, future internal
  // use) that could pass explicitly-undefined keys: spreading those would
  // overwrite stored values with undefined.
  private static definedSettings(settings: WorkspaceSettingsDto): Partial<WorkspaceSettingsDto> {
    return Object.fromEntries(
      Object.entries(settings ?? {}).filter(([, value]) => value !== undefined)
    ) as Partial<WorkspaceSettingsDto>;
  }

  async remove(id: number | number[]): Promise<void> {
    this.logger.log(`Deleting workspace with id: ${id}`);
    await this.workspacesRepository.delete(id);
  }

  // Compared via profileIdsMatch, not string equality: a stored github spelling
  // and an incoming w3id of the same profile are the same configuration, and
  // reclassifying on a spelling change would be wrong — patchMetadataCurrentProfile
  // matches by the same canonicalization downstream. Both sides coalesce to ''
  // so that "never configured" (undefined) and "explicitly removed" (null/'')
  // count as the same absent state instead of as a change.
  private async checkForProfileUpdate(
    workspace: Workspace,
    newSettings: WorkspaceSettingsDto
  ): Promise<void> {
    const unitProfileChanged = !profileIdsMatch(
      workspace.settings?.unitMDProfile ?? '',
      newSettings?.unitMDProfile ?? ''
    );
    const itemProfileChanged = !profileIdsMatch(
      workspace.settings?.itemMDProfile ?? '',
      newSettings?.itemMDProfile ?? ''
    );
    if (!unitProfileChanged && !itemProfileChanged) return;
    const unitIds = await this.unitService.getUnitIdsByWorkspaceId(
      workspace.id
    );
    // Awaited on purpose. Fire-and-forget left the reclassification racing the
    // settings save with no error path at all — a failure mid-way meant settings
    // on the new profile, part of the units still classified under the old one,
    // and an unhandled rejection as the only trace (#1576).
    await this.unitMetadataService.patchMetadataCurrentProfile(
      unitIds,
      newSettings?.unitMDProfile,
      newSettings?.itemMDProfile
    );
  }
}
