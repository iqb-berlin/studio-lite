import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CreateWorkspaceGroupDto,
  WorkspaceGroupFullDto,
  WorkspaceGroupInListDto,
  WorkspaceGroupSettingsDto
} from '@studio-lite-lib/api-dto';
import { ArgumentOutOfRangeError } from 'rxjs';
import { byText, toW3idProfileId } from '@studio-lite/shared-code';
import WorkspaceGroup from '../entities/workspace-group.entity';
import { AdminWorkspaceGroupNotFoundException } from '../exceptions/admin-workspace-group-not-found.exception';
import WorkspaceGroupAdmin from '../entities/workspace-group-admin.entity';
import { isPlainObject } from '../utils/is-plain-object';
import { GroupChange, keepRichNoteTagLabelsInGroups } from '../utils/rich-note-tag-labels';
import { SettingService } from './setting.service';

/** A list whose entries all pass `isEntry`, or null, which every reader takes for none. */
function isListOf(value: unknown, isEntry: (entry: unknown) => boolean): boolean {
  return value == null || (Array.isArray(value) && value.every(isEntry));
}

// The id of a new state is one above the highest id, so each must count as a number; older data holds text.
function isState(entry: unknown): boolean {
  return isPlainObject(entry) &&
    (typeof entry.id === 'number' || (typeof entry.id === 'string' && /^\d+$/.test(entry.id)));
}

function isProfile(entry: unknown): boolean {
  return isPlainObject(entry) && typeof entry.id === 'string';
}

// The URL of a vocabulary, its URLs, or the tags themselves; the form takes a list for one or the other.
function isRichNoteTags(value: unknown): boolean {
  return value == null || typeof value === 'string' || (Array.isArray(value) &&
    (value.every(tag => typeof tag === 'string') || value.every(isPlainObject)));
}

// The package the group chose per package name (#1358); a package name left out follows the default.
function isChosenResourcePackages(value: unknown): boolean {
  return value == null || (isPlainObject(value) && Object.values(value).every(name => typeof name === 'string'));
}

/**
 * The workspace groups and who administers them. {@link findAll} answers either every group or, for
 * a user id, only the groups that user administers -- the same call serves the administrator's view
 * and the group admin's.
 *
 * The group settings name the metadata profiles its workspaces use, which is why the profile ids
 * are brought into their canonical form on the way in (see `profile-id.ts`).
 */
@Injectable()
export class WorkspaceGroupService {
  private readonly logger = new Logger(WorkspaceGroupService.name);

  constructor(
    @InjectRepository(WorkspaceGroup)
    private workspaceGroupsRepository: Repository<WorkspaceGroup>,

    @InjectRepository(WorkspaceGroupAdmin)
    private workspaceGroupAdminRepository: Repository<WorkspaceGroupAdmin>,

    private settingService: SettingService
  ) {}

  async findAll(userId?: number): Promise<WorkspaceGroupInListDto[]> {
    // TODO: Warum werden nur id und Name zurückgegeben?
    this.logger.log('Returning all workspace groups.');
    let usersWorkspaceGroupIds: number[] = [];
    if (userId) {
      const usersWorkspaceGroups = await this.workspaceGroupAdminRepository.find({
        where: { userId: userId }
      });
      if (usersWorkspaceGroups && usersWorkspaceGroups.length > 0) {
        usersWorkspaceGroupIds = usersWorkspaceGroups.map(wsg => wsg.workspaceGroupId);
      } else {
        return [];
      }
    }
    const workspaceGroups: WorkspaceGroup[] = await this.workspaceGroupsRepository.find();
    workspaceGroups.sort(byText(workspaceGroup => workspaceGroup.name));
    const returnWorkspaces: WorkspaceGroupInListDto[] = [];
    workspaceGroups.forEach(workspaceGroup => {
      if (usersWorkspaceGroupIds.length === 0 || usersWorkspaceGroupIds.indexOf(workspaceGroup.id) >= 0) {
        returnWorkspaces.push(<WorkspaceGroupInListDto>{
          id: workspaceGroup.id,
          name: workspaceGroup.name
        });
      }
    });
    return returnWorkspaces;
  }

  async findOne(id: number): Promise<WorkspaceGroupFullDto> {
    this.logger.log(`Returning workspace group with id: ${id}`);
    const workspaceGroup = await this.workspaceGroupsRepository.findOne({
      where: { id: id },
      select: { id: true, name: true, settings: true }
    });
    if (workspaceGroup) {
      return <WorkspaceGroupFullDto>{
        id: workspaceGroup.id,
        name: workspaceGroup.name,
        settings: workspaceGroup.settings
      };
    }
    throw new AdminWorkspaceGroupNotFoundException(id, 'GET');
  }

  async create(workspaceGroup: CreateWorkspaceGroupDto): Promise<number> {
    this.logger.log(`Creating workspace group with name: ${workspaceGroup.name}`);
    // Same canonicalization as patch(): a group can be created with a profile
    // selection in one request, and there is no global ValidationPipe that would
    // strip it, so this path must not be the one that puts the retired spelling back.
    // Only the name and the settings are taken from the body: an `id` sent along had
    // `save` overwrite that group (#2030).
    WorkspaceGroupService.checkSettings(workspaceGroup.settings);
    const newWorkspaceGroup = await this.workspaceGroupsRepository.create({
      name: workspaceGroup.name,
      settings: WorkspaceGroupService
        .normalizeProfileSelection(workspaceGroup.settings as WorkspaceGroupSettingsDto)
    });
    await this.workspaceGroupsRepository.save(newWorkspaceGroup);
    return newWorkspaceGroup.id;
  }

  /**
   * Nothing else checks the body, and the migrations on this column take the settings for an object.
   * So does {@link patch}, which spreads them into the stored ones: a list or a text left keys "0",
   * "1", ... there (#2091). Settings left out are fine; `null` is not, though `typeof` calls it an object.
   *
   * Inside, only what the interface trips over is checked (#2092): the states, the profiles, the
   * highest state id, the rich note tags and the chosen resource packages (#1358). Each may be null,
   * which every reader takes for none; the rest is not read at group level.
   */
  private static checkSettings(settings: unknown): void {
    if (settings === undefined) return;
    if (!isPlainObject(settings)) {
      throw new BadRequestException('The settings of a workspace group must be an object.');
    }
    const malformed = Object.entries({
      states: isListOf(settings.states, isState),
      profiles: isListOf(settings.profiles, isProfile),
      lastStateId: settings.lastStateId == null || typeof settings.lastStateId === 'number',
      richNoteTags: isRichNoteTags(settings.richNoteTags),
      chosenResourcePackages: isChosenResourcePackages(settings.chosenResourcePackages)
    }).filter(([, valid]) => !valid).map(([field]) => field);
    if (malformed.length) {
      throw new BadRequestException(`Malformed workspace group settings: ${malformed.join(', ')}.`);
    }
  }

  /**
   * The group's profile selection is what every workspace in it picks its unit and item profile
   * from, and those picks are compared exactly. Canonicalizes the ids on the way in so a client
   * still holding the retired github spelling cannot undo what the 19.0.0 migration did to this
   * column (#1570).
   */
  static normalizeProfileSelection(settings: WorkspaceGroupSettingsDto): WorkspaceGroupSettingsDto {
    if (!settings?.profiles?.length) return settings;
    return {
      ...settings,
      profiles: settings.profiles.map(profile => ({
        ...profile,
        id: toW3idProfileId(profile.id)
      }))
    };
  }

  /**
   * Changes the name or the settings. Where the rich note tags change, the notes of the group's units keep the names
   * of the tags that go, as they do when their unit moves into another group (#2368).
   */
  async patch(id: number, workspaceGroupData: WorkspaceGroupFullDto): Promise<void> {
    this.logger.log(`Updating workspace group with id: ${workspaceGroupData.id}`);
    WorkspaceGroupService.checkSettings(workspaceGroupData.settings);
    if (id) {
      const workspaceGroupToUpdate = await this.workspaceGroupsRepository.findOne({
        where: { id: id }
      });
      const storedSettings = workspaceGroupToUpdate.settings;
      if (workspaceGroupData.name !== undefined) workspaceGroupToUpdate.name = workspaceGroupData.name;
      if (workspaceGroupData.settings !== undefined) {
        workspaceGroupToUpdate.settings = {
          ...workspaceGroupToUpdate.settings,
          ...WorkspaceGroupService.normalizeProfileSelection(workspaceGroupData.settings)
        };
      }
      if (!WorkspaceGroupService.changesRichNoteTags(storedSettings, workspaceGroupToUpdate.settings)) {
        await this.workspaceGroupsRepository.save(workspaceGroupToUpdate);
        return;
      }
      const change: GroupChange = {
        sourceTags: await this.settingService.findUnitRichNoteTagsFor(storedSettings),
        targetTags: await this.settingService.findUnitRichNoteTagsFor(workspaceGroupToUpdate.settings)
      };
      await this.workspaceGroupsRepository.manager.transaction(async manager => {
        await keepRichNoteTagLabelsInGroups(manager, [id], change);
        await manager.save(WorkspaceGroup, workspaceGroupToUpdate);
      });
    } else {
      throw new ArgumentOutOfRangeError();
    }
  }

  /** The form sends the tags with every change of the settings; mostly they are what is stored. */
  private static changesRichNoteTags(stored: unknown, changed: unknown): boolean {
    const tagsOf = (settings: unknown) => JSON.stringify(
      (settings as { richNoteTags?: unknown } | null | undefined)?.richNoteTags ?? null
    );
    return tagsOf(stored) !== tagsOf(changed);
  }

  async remove(id: number[]): Promise<void> {
    // TODO: Exception
    this.logger.log(`Deleting workspace group with id: ${id.join(', ')}`);
    await this.workspaceGroupsRepository.delete(id);
  }

  async setWorkspaceGroupAdminsByUser(userId: number, workspaceGroups: number[]) {
    return this.workspaceGroupAdminRepository.delete({ userId: userId }).then(async () => {
      await Promise.all(workspaceGroups.map(async workspaceGroupId => {
        const newWorkspaceGroupAdmin = await this.workspaceGroupAdminRepository.create(<WorkspaceGroupAdmin>{
          userId: userId,
          workspaceGroupId: workspaceGroupId
        });
        await this.workspaceGroupAdminRepository.save(newWorkspaceGroupAdmin);
      }));
    });
  }
}
