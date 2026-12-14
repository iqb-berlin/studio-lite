import { BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager, In, Not, QueryFailedError, Raw, Repository
} from 'typeorm';
import {
  CreateUnitDto,
  RequestReportDto,
  UnitInViewDto,
  UnitInListDto,
  UnitMetadataReportDto,
  UnitMetadataValues,
  UnitOverviewDto,
  UnitPropertiesDto
} from '@studio-lite-lib/api-dto';
import { byText, needsCoding } from '@studio-lite/shared-code';
import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import Workspace from '../entities/workspace.entity';
import Unit, {
  UNIT_GROUP_NAME_MAX_LENGTH, UNIT_KEY_MAX_LENGTH, UNIT_NAME_MAX_LENGTH
} from '../entities/unit.entity';
import WorkspaceUser from '../entities/workspace-user.entity';
import { UnitUserService } from './unit-user.service';
import { UnitCommentService } from './unit-comment.service';
import User from '../entities/user.entity';
import UnitDropBoxHistory from '../entities/unit-drop-box-history.entity';
import { UnitMetadataService } from './unit-metadata.service';
import { UnitDefinitionService } from './unit-definition.service';
import { UnitItemService } from './unit-item.service';
import { UnitMetadataToDeleteService } from './unit-metadata-to-delete.service';
import { UnitNotFoundException } from '../exceptions/unit-not-found.exception';
import { UnitKeyExistsException } from '../exceptions/unit-key-exists.exception';
import { groupedByUnit } from '../utils/grouped-by-unit';
import { assertFitsColumn } from '../utils/column-length';
import { shownSubmission } from '../utils/shown-submission';
import { eachWithLimit, UNITS_AT_ONCE } from '../utils/each-with-limit';
import { isTakenKeyError, sameKey } from '../utils/unit-key';
import { KeyTurns } from '../utils/key-turns';
import { GroupChange, keepRichNoteTagLabels } from '../utils/rich-note-tag-labels';
import { userDisplayName } from '../utils/user-display-name';
import { SettingService } from './setting.service';
import UnitRichNote from '../entities/unit-rich-note.entity';
import { UnitLock } from '../entities/unit-lock.entity';
import { UnitLockService } from './unit-lock.service';

/** The columns of a unit's properties, its metadata aside (#2200). */
const PROPERTY_COLUMNS = {
  id: true,
  key: true,
  name: true,
  groupName: true,
  editor: true,
  schemer: true,
  schemeType: true,
  player: true,
  description: true,
  transcript: true,
  reference: true,
  uuid: true,
  lastChangedMetadata: true,
  lastChangedDefinition: true,
  lastChangedScheme: true,
  state: true,
  lastChangedMetadataUser: true,
  lastChangedDefinitionUser: true,
  lastChangedSchemeUser: true
} as const;

/** What an imported unit brings of its properties (#2299). Left out, a property stays as the unit was created. */
export type ImportedUnitProperties = Partial<Pick<Unit,
  'editor' | 'player' | 'schemer' | 'description' | 'transcript' | 'lastChangedMetadata'>>;

/** The units of a workspace in the numbers of the workspace report (#2288). */
export interface WorkspaceUnitSummary {
  unitCount: number;
  /** the newest of the three change dates over all units */
  lastChange: Date | null;
  editors: Record<string, number>;
  players: Record<string, number>;
  schemers: Record<string, number>;
}

/** What a report says about one unit. */
type ReportMessage = RequestReportDto['messages'][number];

/** Moving units into another workspace: submitting them to its drop box, returning them, or moving them. */
export type MoveAction = 'submit' | 'return' | 'moveTo';

/** What the studio names a report on moving units by: an incomplete move was called a submission (#2388). */
const MOVE_REPORT_SOURCES: Record<MoveAction, string> = {
  submit: 'unit-submit',
  return: 'unit-return-submitted',
  moveTo: 'unit-patch-workspace'
};

/** The workspace units are moved into, read once for all of them (#2334). */
type MoveTarget = Pick<Workspace, 'id' | 'groupId' | 'settings'>;

/**
 * A unit as the coding report and the codebook read it: its coding scheme and variables, and which
 * variable each of its items codes (#2288).
 */
export interface UnitForCoding {
  id: number;
  key: string;
  name: string;
  schemer: string;
  scheme: string;
  variables: VariableInfo[];
  items: { id?: string; variableId?: string | null }[];
}

/** A unit as the overview of its workspace reads it, see `findOverview`. */
interface OverviewRow {
  id: number;
  editor: string | null;
  player: string | null;
  schemer: string | null;
  variables: VariableInfo[] | null;
  hasScheme: boolean;
}

/**
 * The units and their properties -- plus creating and copying a unit, moving it to another
 * workspace, and submitting it to a drop box. What a unit is made of has services of its own:
 * {@link UnitMetadataService} for its metadata and items, {@link UnitDefinitionService} for its
 * definition and coding scheme.
 *
 * Copying is the operation with the most to keep straight: a copy needs new items with new uuids,
 * and comments and notes that pointed at the old ones have to be rewritten to the new -- hence the
 * uuid lookups handed around between here and the comment and note services.
 */
export class UnitService {
  private readonly logger = new Logger(UnitService.name);

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    @InjectRepository(Unit)
    private unitsRepository: Repository<Unit>,
    @InjectRepository(WorkspaceUser)
    private workspaceUserRepository: Repository<WorkspaceUser>,
    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
    @InjectRepository(UnitDropBoxHistory)
    private unitDropBoxHistoryRepository: Repository<UnitDropBoxHistory>,
    private unitUserService: UnitUserService,
    private unitCommentService: UnitCommentService,
    private unitMetadataService: UnitMetadataService,
    private unitItemService: UnitItemService,
    private unitMetadataToDeleteService: UnitMetadataToDeleteService,
    private unitDefinitionService: UnitDefinitionService,
    private settingService: SettingService,
    private unitLockService: UnitLockService
  ) {}

  async findOne(id: number): Promise<Unit> {
    const unit = await this.unitsRepository.findOne({ where: { id: id } });
    if (!unit) throw new UnitNotFoundException(id, 0, 'GET');
    return unit;
  }

  /** Whether the unit is in the workspace -- false as well for a unit that does not exist. */
  async isInWorkspace(unitId: number, workspaceId: number): Promise<boolean> {
    return this.unitsRepository.exists({ where: { id: unitId, workspaceId: workspaceId } });
  }

  /** Those of the units that are not in the workspace -- unknown ids among them. Empty when all are. */
  async idsNotInWorkspace(unitIds: number[], workspaceId: number): Promise<number[]> {
    const distinctIds = [...new Set(unitIds)];
    if (distinctIds.length === 0) return [];
    const found = await this.unitsRepository.find({
      where: { id: In(distinctIds), workspaceId: workspaceId },
      select: { id: true }
    });
    const foundIds = new Set(found.map(unit => unit.id));
    return distinctIds.filter(id => !foundIds.has(id));
  }

  /** The workspace of each unit, by unit id. A unit that does not exist is missing from the map. */
  async workspacesOfUnits(unitIds: number[]): Promise<Map<number, number>> {
    const distinctIds = [...new Set(unitIds)];
    if (distinctIds.length === 0) return new Map();
    const units = await this.unitsRepository.find({
      where: { id: In(distinctIds) },
      select: { id: true, workspaceId: true }
    });
    return new Map(units.map(unit => [unit.id, unit.workspaceId]));
  }

  async getUnitIdsByWorkspaceId(workspaceId: number): Promise<number[]> {
    const units = await this.unitsRepository
      .find({
        where: { workspaceId: workspaceId },
        select: { id: true }
      });
    return units.map(unit => unit.id);
  }

  /**
   * How many units each of the workspaces holds, counted by the database (#2288). The count used to
   * load every unit of each workspace in full, on every start of the studio. A workspace without
   * units is absent.
   */
  async countByWorkspace(workspaceIds: number[]): Promise<Map<number, number>> {
    if (!workspaceIds.length) return new Map();
    const rows = await this.unitsRepository
      .createQueryBuilder('unit')
      .select('unit.workspaceId', 'workspaceId')
      .addSelect('COUNT(*)', 'count')
      .where('unit.workspaceId = ANY(:workspaceIds)', { workspaceIds })
      .groupBy('unit.workspaceId')
      .getRawMany<{ workspaceId: number; count: string }>();
    return new Map(rows.map(row => [row.workspaceId, Number(row.count)]));
  }

  /**
   * Per workspace its units, their newest change and how many of them use which editor, player and
   * schemer, counted by the database: the workspace report took the units of the whole installation
   * into memory for these few numbers (#2288). A unit without a module counts under '', whether the
   * module is empty or missing. A workspace without units is absent.
   */
  async summarizeByWorkspace(workspaceIds: number[]): Promise<Map<number, WorkspaceUnitSummary>> {
    if (!workspaceIds.length) return new Map();
    const totals = await this.unitsRepository
      .createQueryBuilder('unit')
      .select('unit.workspaceId', 'workspaceId')
      .addSelect('COUNT(*)', 'count')
      // GREATEST and MAX pass over a missing date, as long as there is another
      .addSelect(
        'MAX(GREATEST(unit.lastChangedMetadata, unit.lastChangedDefinition, unit.lastChangedScheme))',
        'lastChange'
      )
      .where('unit.workspaceId = ANY(:workspaceIds)', { workspaceIds })
      .groupBy('unit.workspaceId')
      .getRawMany<{ workspaceId: number; count: string; lastChange: Date | null }>();
    const [editors, players, schemers] = await Promise.all(
      (['editor', 'player', 'schemer'] as const).map(column => this.countModules(workspaceIds, column))
    );
    return new Map(totals.map(row => [row.workspaceId, {
      unitCount: Number(row.count),
      lastChange: row.lastChange,
      editors: editors.get(row.workspaceId) ?? {},
      players: players.get(row.workspaceId) ?? {},
      schemers: schemers.get(row.workspaceId) ?? {}
    }]));
  }

  /**
   * What the overview of the workspace draws of each unit beside the unit list: the modules it names, '' where it
   * names none, whether it needs a coding, the size of its definition, null without one, and what it needs to be
   * played -- read as the lists of all units read it, without unpacking a definition (#2285) or reading a scheme.
   */
  async findOverview(workspaceId: number): Promise<UnitOverviewDto[]> {
    const units = await this.unitsRepository
      .createQueryBuilder('unit')
      .select('unit.id', 'id')
      .addSelect('unit.editor', 'editor')
      .addSelect('unit.player', 'player')
      .addSelect('unit.schemer', 'schemer')
      .addSelect('unit.variables', 'variables')
      // whether a scheme is stored, as `hasCodingScheme` asks it of the scheme, which can be large
      .addSelect("COALESCE(unit.scheme, '') <> ''", 'hasScheme')
      .where('unit.workspaceId = :workspaceId', { workspaceId })
      .getRawMany<OverviewRow>();
    if (units.length === 0) return [];
    const unitIds = units.map(unit => unit.id);
    const [definitionSizes, playDependencies] = await Promise.all([
      this.unitDefinitionService.findAllDefinitionSizes(unitIds),
      this.unitDefinitionService.findAllPlayDependencies(unitIds)
    ]);
    return units.map(unit => ({
      id: unit.id,
      editor: unit.editor ?? '',
      player: unit.player ?? '',
      schemer: unit.schemer ?? '',
      codingNeeded: needsCoding(unit.hasScheme, unit.variables),
      // an empty definition is none, as in the lists of all units and of a workspace group (#2285, #2309)
      definitionSize: definitionSizes.get(unit.id) || null,
      dependenciesToPlay: playDependencies.get(unit.id) ?? []
    }));
  }

  private async countModules(
    workspaceIds: number[],
    column: 'editor' | 'player' | 'schemer'
  ): Promise<Map<number, Record<string, number>>> {
    const moduleKey = `COALESCE(unit.${column}, '')`;
    const rows = await this.unitsRepository
      .createQueryBuilder('unit')
      .select('unit.workspaceId', 'workspaceId')
      .addSelect(moduleKey, 'module')
      .addSelect('COUNT(*)', 'count')
      .where('unit.workspaceId = ANY(:workspaceIds)', { workspaceIds })
      .groupBy('unit.workspaceId')
      .addGroupBy(moduleKey)
      .getRawMany<{ workspaceId: number; module: string; count: string }>();
    return rows.reduce((counts, row) => {
      counts.set(row.workspaceId, { ...counts.get(row.workspaceId), [row.module]: Number(row.count) });
      return counts;
    }, new Map<number, Record<string, number>>());
  }

  async getAllUnits(): Promise<UnitInViewDto[]> {
    this.logger.log('Retrieving all units');
    const units = await this.unitsRepository.find({
      order: { id: 'ASC' },
      select: {
        key: true,
        name: true,
        groupName: true,
        id: true,
        workspaceId: true,
        lastChangedDefinition: true,
        lastChangedDefinitionUser: true,
        lastChangedMetadata: true,
        lastChangedMetadataUser: true,
        lastChangedScheme: true,
        lastChangedSchemeUser: true,
        metadata: false,
        variables: false
      }
    }) as UnitInViewDto[];
    // The admin's unit list exports it in its CSV (#2012).
    const workspaces = await this.workspaceRepository.find({ select: { id: true, name: true } });
    const workspaceNames = new Map(workspaces.map(workspace => [workspace.id, workspace.name]));
    const definitionSizes = await this.unitDefinitionService.findAllDefinitionSizes();
    return units.map(unit => ({
      ...unit,
      workspaceName: workspaceNames.get(unit.workspaceId) || '',
      // an empty definition is none, as for the unit check (#2285)
      definitionSize: definitionSizes.get(unit.id) || null
    }));
  }

  async findAllForGroup(workspaceGroupId: number): Promise<UnitInViewDto[]> {
    const workspaces = await this.workspaceRepository.find({
      where: { groupId: workspaceGroupId },
      select: { id: true, name: true }
    });
    const workspaceIds = workspaces.map(w => w.id);
    if (workspaceIds.length === 0) return [];
    const units = await this.unitsRepository.find({
      where: { workspaceId: In(workspaceIds) },
      select: {
        key: true,
        name: true,
        id: true,
        workspaceId: true,
        lastChangedMetadata: true,
        lastChangedDefinition: true,
        lastChangedScheme: true,
        lastChangedMetadataUser: true,
        lastChangedDefinitionUser: true,
        lastChangedSchemeUser: true
      }
    }) as UnitInViewDto[];
    units.sort(byText(unit => unit.key));
    const definitionSizes = await this.unitDefinitionService.findAllDefinitionSizes(units.map(unit => unit.id));
    // add workspace name to units
    return units.map(unit => ({
      ...unit,
      workspaceName: workspaces.find(w => w.id === unit.workspaceId)?.name || '',
      // an empty definition is none, as in the admin's list (#2309)
      definitionSize: definitionSizes.get(unit.id) || null
    }));
  }

  async findAllForWorkspace(workspaceId: number,
                            userId: number = null,
                            withLastSeenCommentTimeStamp: boolean = false,
                            targetWorkspaceId: number = 0,
                            filterTargetWorkspaceId: boolean = false): Promise<UnitInListDto[]> {
    this.logger.log(`Retrieving units for workspaceId ${workspaceId}`);
    let units = await this.unitsRepository.find({
      where: { workspaceId: workspaceId },
      select: {
        id: true,
        key: true,
        name: true,
        groupName: true,
        state: true,
        lastChangedDefinition: true,
        lastChangedDefinitionUser: true,
        lastChangedMetadata: true,
        lastChangedMetadataUser: true,
        lastChangedScheme: true,
        lastChangedSchemeUser: true
      }
    }) as UnitInListDto[];
    units.sort(byText(unit => unit.key));
    if (userId && withLastSeenCommentTimeStamp) {
      const unitIds = units.map(unit => unit.id);
      const [lastChanged, lastSeen] = await Promise.all([
        this.unitCommentService.findLastChangedByUnit(unitIds, userId),
        this.unitUserService.findLastSeenByUnit(userId, unitIds)
      ]);
      // without a comment of someone else, and without a row of what the user has seen, as before
      units = units.map(unit => ({
        ...unit,
        lastCommentChangedAt: lastChanged.get(unit.id) ?? new Date(0),
        lastSeenCommentChangedAt: lastSeen.has(unit.id) ? lastSeen.get(unit.id) : new Date(2022, 6)
      }));
    }
    if (targetWorkspaceId) {
      const unitIds = units.map(unit => unit.id);
      const submissions = unitIds.length ? await this.unitDropBoxHistoryRepository.find({
        where: [
          { unitId: In(unitIds), targetWorkspaceId: targetWorkspaceId },
          { unitId: In(unitIds), sourceWorkspaceId: targetWorkspaceId }
        ]
      }) : [];
      const submissionsOf = new Map<number, UnitDropBoxHistory[]>();
      submissions.forEach(submission => submissionsOf.set(
        submission.unitId,
        [...(submissionsOf.get(submission.unitId) ?? []), submission]
      ));
      units = units.map(unit => {
        const history = shownSubmission(submissionsOf.get(unit.id) ?? [], targetWorkspaceId);
        return {
          ...unit,
          targetWorkspaceId: history?.targetWorkspaceId || null,
          sourceWorkspaceId: history?.sourceWorkspaceId || null,
          returned: history?.returned || false
        };
      });
      units = await this.withSourceWorkspaceNames(units);
    }
    if (filterTargetWorkspaceId) {
      units = units.filter(unit => unit.targetWorkspaceId === workspaceId);
    }
    return units;
  }

  /**
   * The units with the name of the workspace they were submitted from, which those working in the drop box
   * need not be able to enter (#2232). Asked once for all of them.
   */
  private async withSourceWorkspaceNames(units: UnitInListDto[]): Promise<UnitInListDto[]> {
    const sourceIds = [...new Set(units.map(unit => unit.sourceWorkspaceId).filter(id => !!id))];
    if (!sourceIds.length) return units;
    const sources = await this.workspaceRepository.find({
      where: { id: In(sourceIds) },
      select: { id: true, name: true }
    });
    const names = new Map(sources.map(source => [source.id, source.name]));
    return units.map(unit => (unit.sourceWorkspaceId && names.has(unit.sourceWorkspaceId) ?
      { ...unit, sourceWorkspaceName: names.get(unit.sourceWorkspaceId) } :
      unit));
  }

  private async getLastChangedMetadataUser(unit: Unit, newKey: string, user: User): Promise<string> {
    if (unit.key !== newKey) {
      return this.getDisplayNameForUser(user.id);
    }
    return unit.lastChangedMetadataUser;
  }

  private static getLastChangedMetadata(unit: Unit, newKey: string): Date {
    if (unit.key !== newKey || !unit.lastChangedMetadata) {
      return new Date();
    }
    return unit.lastChangedMetadata;
  }

  /**
   * Refuses what no unit is created with, and says whether the workspace already has a unit with the key, in
   * any spelling (#2335) -- for a new unit, a copy and an import alike.
   */
  private async isKeyTaken(workspaceId: number, unit: CreateUnitDto): Promise<boolean> {
    // TypeORM throws on an undefined key in the lookup below; a request without one is the caller's error
    // (#2095). A blank one is refused as on renaming (#2127).
    if (!unit.key || (typeof unit.key === 'string' && !unit.key.trim())) {
      throw new BadRequestException('A unit needs a key.');
    }
    assertFitsColumn('key', unit.key, UNIT_KEY_MAX_LENGTH);
    assertFitsColumn('name', unit.name, UNIT_NAME_MAX_LENGTH);
    assertFitsColumn('group', unit.groupName, UNIT_GROUP_NAME_MAX_LENGTH);
    return this.unitsRepository.exists({ where: { workspaceId, key: sameKey(unit.key) } });
  }

  /**
   * A unit of an import (#2299), with one statement, and its rows of what each user with access has seen with
   * one more; who has access the import reads once for all its units. Returns 0 if the workspace already has a
   * unit with the key. Everything else the import writes step by step afterwards, so that a unit stays as far
   * as it got when a value does not fit its column (#2133).
   */
  async createForImport(workspaceId: number, unit: CreateUnitDto, userIds: number[]): Promise<number> {
    if (await this.isKeyTaken(workspaceId, unit)) return 0;
    let unitId: number;
    try {
      // created as an entity, so that its empty metadata and variables are written as on creating: the
      // columns have no default
      const { identifiers } = await this.unitsRepository.insert(this.unitsRepository.create({
        workspaceId, key: unit.key, name: unit.name, uuid: crypto.randomUUID()
      }));
      unitId = identifiers[0].id;
    } catch (error) {
      // written by another request since the check (#2335)
      if (isTakenKeyError(error)) return 0;
      throw error;
    }
    try {
      await this.unitUserService.addUsersOfNewUnit(unitId, userIds);
    } catch (error) {
      // No half unit stays behind, as on creating (#2334): the import reports it as not created, and a second upload
      // has to be able to create it (#2357). The users are read once for an upload, and one deleted since fails here.
      await this.unitsRepository.delete(unitId).catch(deleteError => this.logger.error(
        `Unit ${unitId}, created halfway, could not be removed: ${deleteError}`
      ));
      throw error;
    }
    return unitId;
  }

  /** The users with access to the workspace (#2299). */
  async userIdsOfWorkspace(workspaceId: number): Promise<number[]> {
    const workspaceUsers = await this.workspaceUserRepository.find({
      where: { workspaceId },
      select: { userId: true }
    });
    return workspaceUsers.map(workspaceUser => workspaceUser.userId);
  }

  /**
   * The properties an import brings for a unit it has just created, with one statement (#2299): nothing has to
   * be read or compared first. What the file leaves out stays as the unit was created. Who changed the
   * metadata last stays empty, as it always has for an import.
   */
  async storeImportedProperties(unitId: number, properties: ImportedUnitProperties): Promise<void> {
    await this.unitsRepository.update(unitId, { ...properties, lastChangedMetadataUser: null });
  }

  async create(workspaceId: number, unit: CreateUnitDto, user: User, addComments: boolean): Promise<number> {
    if (await this.isKeyTaken(workspaceId, unit)) return 0;
    // A unit is created here, never overwritten: an id sent along would have save() update that
    // unit -- in whatever workspace it is -- and move it into this one (#1779)
    const newUnit = this.unitsRepository.create({ ...unit, id: undefined });
    newUnit.workspaceId = workspaceId;
    newUnit.groupName = unit.groupName;
    newUnit.uuid = crypto.randomUUID();
    try {
      await this.unitsRepository.save(newUnit);
    } catch (error) {
      // written by another request since the check (#2335)
      if (isTakenKeyError(error)) return 0;
      throw error;
    }
    try {
      await this.completeNewUnit(newUnit, workspaceId, unit, user, addComments);
    } catch (error) {
      // No half unit stays behind (#2334): the database deletes its items, definition, metadata and
      // comments with it.
      await this.unitsRepository.delete(newUnit.id).catch(deleteError => this.logger.error(
        `Unit ${newUnit.id}, created halfway, could not be removed: ${deleteError}`
      ));
      throw error;
    }
    return newUnit.id;
  }

  /** What {@link create} writes of a unit after its first statement. */
  private async completeNewUnit(
    newUnit: Unit,
    workspaceId: number,
    unit: CreateUnitDto,
    user: User,
    addComments: boolean
  ): Promise<void> {
    if (unit.createFrom) {
      const unitSourceData = await this.unitsRepository.findOne({
        where: { id: unit.createFrom },
        select: {
          id: true,
          key: true,
          editor: true,
          schemer: true,
          metadata: true,
          scheme: true,
          schemeType: true,
          player: true,
          description: true,
          reference: true,
          transcript: true,
          lastChangedMetadata: true,
          lastChangedDefinition: true,
          lastChangedScheme: true,
          lastChangedMetadataUser: true,
          lastChangedDefinitionUser: true,
          lastChangedSchemeUser: true
        }
      });
      if (unitSourceData) {
        newUnit.description = unitSourceData.description;
        newUnit.transcript = unitSourceData.transcript;
        newUnit.reference = unitSourceData.reference;
        newUnit.player = unitSourceData.player;
        newUnit.metadata = unitSourceData.metadata;
        newUnit.editor = unitSourceData.editor;
        newUnit.schemer = unitSourceData.schemer;
        // Taken over as it is, not through patchScheme: that refuses a scheme without a list of codings,
        // as units from before 9.3.0 may carry, and failed the copy halfway (#2057)
        newUnit.scheme = unitSourceData.scheme;
        newUnit.schemeType = unitSourceData.schemeType;
        newUnit.lastChangedDefinitionUser = unitSourceData.lastChangedDefinitionUser;
        newUnit.lastChangedMetadataUser = await this.getLastChangedMetadataUser(unitSourceData, newUnit.key, user);
        newUnit.lastChangedSchemeUser = unitSourceData.lastChangedSchemeUser;
        newUnit.lastChangedDefinition = unitSourceData.lastChangedDefinition || null;
        newUnit.lastChangedMetadata = UnitService.getLastChangedMetadata(unitSourceData, newUnit.key);
        newUnit.lastChangedScheme = unitSourceData.lastChangedScheme || null;
        await this.unitsRepository.save(newUnit);

        const rawMetadata = await this.unitMetadataService.getMetadataOfUnit(newUnit, unit.createFrom);
        const workspace = await this.workspaceRepository.findOne({ where: { id: workspaceId } });
        const metadata = UnitMetadataService.setCurrentProfiles(
          workspace.settings?.unitMDProfile,
          workspace.settings?.itemMDProfile,
          rawMetadata
        );
        const itemUuidLookups = await this.unitMetadataService.copyItemsWithMetadata(newUnit.id, metadata);

        const unitSourceDefinition = await this.unitDefinitionService.findOnesDefinition(unit.createFrom);
        if (unitSourceDefinition.definition || newUnit.lastChangedDefinition) {
          await this.unitDefinitionService.patchDefinition(
            newUnit.id,
            unitSourceDefinition,
            newUnit.lastChangedDefinitionUser,
            newUnit.lastChangedDefinition);
        }
        if (addComments) await this.unitCommentService.copyComments(unit.createFrom, newUnit.id, itemUuidLookups);
      }
    } else {
      if (unit.player) newUnit.player = unit.player;
      if (unit.editor) newUnit.editor = unit.editor;
      if (unit.schemer) newUnit.schemer = unit.schemer;
      newUnit.groupName = unit.groupName;
      newUnit.lastChangedMetadataUser = await this.getDisplayNameForUser(user.id);
      await this.unitsRepository.save(newUnit);
    }

    // What each user has seen of the comments, written after the comments are copied. Whoever copies keeps
    // what they had seen of the source; for everyone else every comment is new -- one statement for all of
    // them, where each row was written on its own (#2334).
    const userIds = await this.userIdsOfWorkspace(workspaceId);
    const copierKeepsSeen = !!unit.createFrom && userIds.includes(user.id);
    if (copierKeepsSeen) {
      await this.unitUserService.createUnitUser(
        user.id,
        newUnit.id,
        await this.unitUserService.findLastSeenCommentTimestamp(user.id, unit.createFrom)
      );
    }
    await this.unitUserService.addUsersOfNewUnit(
      newUnit.id,
      copierKeepsSeen ? userIds.filter(userId => userId !== user.id) : userIds
    );
  }

  /**
   * Adopts the universal id from an imported unit index so a unit keeps its identity across
   * instances (spec: uuid helps to find variants/versions). If another unit already holds the uuid
   * (e.g. the same export was imported twice), the unit keeps the fresh uuid assigned by create().
   */
  async adoptUuidIfFree(unitId: number, uuid: string): Promise<void> {
    const existing = await this.unitsRepository.findOne({
      where: { uuid },
      select: { id: true }
    });
    if (existing) return;
    try {
      await this.unitsRepository.update(unitId, { uuid });
    } catch (error) {
      const isUniqueViolation = error instanceof QueryFailedError &&
        (error.driverError as { code?: string })?.code === '23505';
      if (!isUniqueViolation) {
        this.logger.warn(`Could not adopt uuid '${uuid}' for unit ${unitId}: ${error}`);
      }
      // on unique violation a concurrent import claimed the uuid first – keep the fresh one
    }
  }

  async ensureUuid(unitId: number): Promise<string> {
    return this.unitsRepository.manager.transaction(async manager => {
      const unit = await manager.findOne(Unit, {
        where: { id: unitId },
        select: { id: true, uuid: true },
        lock: { mode: 'pessimistic_write' }
      });
      if (!unit) throw new UnitNotFoundException(unitId, 0, 'GET');
      if (unit.uuid) return unit.uuid;
      unit.uuid = crypto.randomUUID();
      await manager.save(unit);
      return unit.uuid;
    });
  }

  /**
   * The properties of one unit with its metadata, as the export and the review read them. The
   * properties route answers without them: the metadata have a tab and a route of their own (#2200).
   */
  async findOnesProperties(unitId: number, workspaceId: number): Promise<UnitPropertiesDto> {
    this.logger.log(`Returning metadata for unit wit id: ${unitId}`);
    const unit = await this.unitsRepository.findOne({
      where: { id: unitId, workspaceId: workspaceId },
      select: { ...PROPERTY_COLUMNS, metadata: true }
    });
    if (!unit) throw new UnitNotFoundException(unitId, workspaceId, 'GET');
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId }
    });
    return this.unitMetadataService.getModifiedMetadataForUnit(unit, workspace);
  }

  /** The properties of one unit without its metadata, which are read and written on their own (#2200). */
  async findOnesPropertiesWithoutMetadata(unitId: number, workspaceId: number): Promise<UnitPropertiesDto> {
    const unit = await this.unitsRepository.findOne({
      where: { id: unitId, workspaceId: workspaceId },
      select: PROPERTY_COLUMNS
    });
    if (!unit) throw new UnitNotFoundException(unitId, workspaceId, 'GET');
    // the entity starts with an empty `metadata` and `variables`, selected or not
    const { metadata, variables, ...properties } = unit;
    return properties;
  }

  async findAllWithProperties(workspaceId: number): Promise<UnitPropertiesDto[]> {
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId }
    });
    const units = await this.unitsRepository.find({
      where: { workspaceId: workspaceId },
      select: {
        id: true,
        key: true,
        name: true,
        groupName: true,
        editor: true,
        schemer: true,
        metadata: true,
        schemeType: true,
        player: true,
        description: true,
        transcript: true,
        reference: true,
        scheme: true,
        variables: true,
        lastChangedMetadata: true,
        lastChangedDefinition: true,
        lastChangedScheme: true,
        state: true,
        lastChangedMetadataUser: true,
        lastChangedDefinitionUser: true,
        lastChangedSchemeUser: true
      }
    });
    units.sort(byText(unit => unit.key));
    const metadata = await this.unitMetadataService.findAllCurrentMetadata(units, workspace);
    return units.map(unit => ({ ...unit, metadata: metadata.get(unit.id) }));
  }

  /**
   * The current metadata of the chosen units of a workspace, sorted by key: what the metadata report
   * shows. A unit of another workspace is left out. The report used to load every unit of the
   * workspace with its coding scheme and variables and pick the chosen ones in the interface (#2288).
   */
  async findMetadataReport(workspaceId: number, unitIds: number[]): Promise<UnitMetadataReportDto[]> {
    const [workspace, units] = await Promise.all([
      this.workspaceRepository.findOne({ where: { id: workspaceId } }),
      this.unitsRepository.find({
        where: { workspaceId: workspaceId, id: Raw(id => `${id} = ANY(:unitIds)`, { unitIds }) },
        select: { id: true, key: true, metadata: true }
      })
    ]);
    units.sort(byText(unit => unit.key));
    const metadata = await this.unitMetadataService.findAllCurrentMetadata(units, workspace);
    return units.map(unit => ({ id: unit.id, key: unit.key, metadata: metadata.get(unit.id) }));
  }

  /**
   * The units of a workspace for the coding report and the codebook, sorted by key; `unitIds` limits
   * them to those. Their items come from the metadata column, or from the items table once a unit
   * carries the marker, sorted by `id` there as everywhere. Three queries: neither the profiles nor
   * the texts of their values are read, which the report and the codebook do not show (#2288).
   */
  async findAllForCoding(workspaceId: number, unitIds?: number[]): Promise<UnitForCoding[]> {
    const units = await this.unitsRepository.find({
      where: {
        workspaceId: workspaceId,
        ...(unitIds && { id: Raw(id => `${id} = ANY(:unitIds)`, { unitIds }) })
      },
      select: {
        id: true, key: true, name: true, schemer: true, scheme: true, variables: true, metadata: true
      }
    });
    const marked = await this.unitMetadataToDeleteService.findMarkedUnitIds(units.map(unit => unit.id));
    const itemsOf = groupedByUnit(
      (await this.unitItemService.getAllByUnitIds([...marked])).sort(byText(item => item.id, true))
    );
    return units
      .sort(byText(unit => unit.key))
      .map(({ metadata, ...unit }) => {
        const items: UnitForCoding['items'] = (marked.has(unit.id) ?
          itemsOf.get(unit.id) :
          (metadata as UnitMetadataValues)?.items) ?? [];
        return { ...unit, items: items.map(({ id, variableId }) => ({ id, variableId })) };
      });
  }

  /**
   * The metadata, coding scheme and variables of every unit of the workspace, read from the same
   * source as the export reads them -- the metadata tables for a unit with the marker, its column
   * otherwise.
   *
   * Only what decides content is read: the unit-level profiles and the items themselves, not the
   * items' own profiles and not the profile lookups that fill in `valueAsText`. Four queries for the
   * whole workspace, so that opening the export dialog does not fire a burst of queries per unit
   * next to the properties request it already makes.
   */
  async findAllExportSources(
    workspaceId: number
  ): Promise<{
    id: number; player: string | null; metadata: UnitMetadataValues; scheme: string; variables: VariableInfo[]
  }[]> {
    const units = await this.unitsRepository.find({
      where: { workspaceId: workspaceId },
      select: {
        id: true, player: true, metadata: true, scheme: true, variables: true
      }
    });
    const markedUnitIds = await this.unitMetadataToDeleteService
      .findMarkedUnitIds(units.map(unit => unit.id));
    const marked = [...markedUnitIds];
    const [profiles, items] = await Promise.all([
      this.unitMetadataService.getAllByUnitIds(marked),
      this.unitItemService.getAllByUnitIds(marked)
    ]);
    return units.map(unit => ({
      id: unit.id,
      player: unit.player,
      metadata: markedUnitIds.has(unit.id) ?
        {
          profiles: profiles.filter(profile => profile.unitId === unit.id),
          items: items.filter(item => item.unitId === unit.id) as unknown as UnitMetadataValues['items']
        } :
        unit.metadata as UnitMetadataValues,
      scheme: unit.scheme,
      variables: unit.variables
    }));
  }

  async getDisplayNameForUser(id: number): Promise<string> {
    const user = await this.usersRepository.findOne({
      where: { id: id }
    });
    return user ? userDisplayName(user) : 'unknown';
  }

  /**
   * Writes the unit's properties. The metadata are written on their own route since they have a tab
   * of their own (#2200): a body that still carries them is refused, so that no caller loses them
   * without a word.
   */
  async patchUnit(unitId: number, newData: UnitPropertiesDto, userName: string | null): Promise<void> {
    if (Object.keys(newData).includes('metadata')) {
      throw new BadRequestException('The metadata of a unit are written to its metadata route.');
    }
    await this.patchUnitProperties(unitId, newData, userName);
  }

  async patchUnitProperties(unitId: number, newData: UnitPropertiesDto, userName: string): Promise<void> {
    const unit = await this.unitsRepository.findOne({ where: { id: unitId } });
    const dataKeys = Object.keys(newData);
    if (dataKeys.indexOf('key') >= 0) {
      // the column refused it with a server problem (#2131)
      if (newData.key === null) throw new BadRequestException('A unit needs a key.');
      if (typeof newData.key === 'string' && newData.key !== unit.key) {
        // an emptied or blank key, as the properties refuse it (#2127); creating refuses it too (#2095)
        if (!newData.key.trim()) throw new BadRequestException('A unit needs a key.');
        assertFitsColumn('key', newData.key, UNIT_KEY_MAX_LENGTH);
        await this.assertKeyIsFree(unit, newData.key);
      }
      unit.key = newData.key;
    }
    if (dataKeys.indexOf('name') >= 0) {
      assertFitsColumn('name', newData.name, UNIT_NAME_MAX_LENGTH);
      unit.name = newData.name;
    }
    if (dataKeys.indexOf('description') >= 0) unit.description = newData.description;
    if (dataKeys.indexOf('transcript') >= 0) unit.transcript = newData.transcript;
    if (dataKeys.indexOf('reference') >= 0) unit.reference = newData.reference;
    if (dataKeys.indexOf('editor') >= 0) unit.editor = newData.editor;
    if (dataKeys.indexOf('player') >= 0) unit.player = newData.player;
    if (dataKeys.indexOf('schemer') >= 0) unit.schemer = newData.schemer;
    if (dataKeys.indexOf('schemeType') >= 0) unit.schemeType = newData.schemeType;
    if (dataKeys.indexOf('state') >= 0) unit.state = newData.state;
    if (newData.groupName === '' || (newData.groupName && newData.groupName.length > 0)) {
      assertFitsColumn('group', newData.groupName, UNIT_GROUP_NAME_MAX_LENGTH);
      unit.groupName = newData.groupName;
    }
    if (dataKeys.indexOf('lastChangedMetadata') >= 0) {
      unit.lastChangedMetadata = newData.lastChangedMetadata;
    } else {
      unit.lastChangedMetadata = new Date();
    }
    unit.lastChangedMetadataUser = userName;
    // A date sent for the definition or the scheme is kept only for a unit that has one with content, as changeset
    // jojohoch:5 left it (#2261), and a date of none has no user either (#2479). An empty one is none: the column
    // refused it with a server problem.
    if (dataKeys.indexOf('lastChangedDefinition') >= 0) {
      const { hasDefinition } = await this.unitDefinitionService.findOnesDefinitionSummary(unitId);
      unit.lastChangedDefinition = hasDefinition ? newData.lastChangedDefinition || null : null;
      unit.lastChangedDefinitionUser = unit.lastChangedDefinition ? userName : null;
    }
    if (dataKeys.indexOf('lastChangedScheme') >= 0) {
      unit.lastChangedScheme = unit.scheme ? newData.lastChangedScheme || null : null;
      unit.lastChangedSchemeUser = unit.lastChangedScheme ? userName : null;
    }
    try {
      await this.unitsRepository.save(unit);
    } catch (error) {
      // taken by another request since the check (#2335)
      if (isTakenKeyError(error)) throw new UnitKeyExistsException(unit.id, unit.workspaceId, newData.key);
      throw error;
    }
  }

  /**
   * A renamed unit must not take a key another unit of its workspace carries (#1842). Creating and
   * copying already refuse that; renaming in the properties did not. Compared as the form compares,
   * ignoring case and surrounding blanks.
   */
  private async assertKeyIsFree(unit: Unit, key: string): Promise<void> {
    const taken = await this.unitsRepository.exists({
      where: { workspaceId: unit.workspaceId, key: sameKey(key), id: Not(unit.id) }
    });
    if (taken) throw new UnitKeyExistsException(unit.id, unit.workspaceId, key);
  }

  async patchDropBoxHistory(units: number[],
                            dropBoxId: number,
                            workspaceId: number,
                            user: User,
                            sessionId: string): Promise<RequestReportDto> {
    return this.patchWorkspace(units, dropBoxId, user, workspaceId, 'submit', sessionId);
  }

  /**
   * Sends submitted units back to the workspaces they came from. Each unit can come from another one; each
   * workspace is read once for the whole request, where every unit read its own (#2334).
   */
  async patchReturnDropBoxHistory(units: number[], workspaceId: number, sessionId: string): Promise<RequestReportDto> {
    const workspaces = new Map<number, Promise<MoveTarget | null>>();
    const workspaceOf = (id: number): Promise<MoveTarget | null> => {
      if (!workspaces.has(id)) {
        workspaces.set(id, this.workspaceRepository.findOne({
          where: { id },
          select: { id: true, groupId: true, settings: true }
        }));
      }
      return workspaces.get(id);
    };
    const messages = await this.reportEach(units, async unitId => {
      // The submission to undo is the latest one not yet returned. A unit can have been submitted
      // here before, from another workspace, and returned there; that older row used to be picked
      // just as well and sent the unit back to the wrong workspace (#1806).
      const submission = await this.unitDropBoxHistoryRepository.findOne({
        where: { unitId: unitId, targetWorkspaceId: workspaceId, returned: false },
        order: { changedAt: 'DESC' }
      });
      // Created in the drop box, moved into it, or the workspace it came from is gone along with
      // its submission: there is nowhere to return it to (#1793)
      if (!submission) return this.notMoved(unitId, 'unit-patch.not-submitted');
      // Submitting and returning stay within a group (#1805). After either workspace has been moved
      // into another group the unit stays in the drop box; moving it is what crosses groups (#2027).
      const source = await workspaceOf(submission.sourceWorkspaceId);
      const dropBox = await workspaceOf(workspaceId);
      if (!source || source.groupId !== dropBox?.groupId) return this.notMoved(unitId, 'unit-patch.other-group');
      // No turns as on moving: the drop box holds each key once, so no two of its units return to a workspace
      // with the same one (#2335).
      return this.moveUnit(unitId, source, workspaceId, 'return', sessionId);
    });
    return { source: MOVE_REPORT_SOURCES.return, messages };
  }

  private async notMoved(unitId: number, messageKey: string): Promise<ReportMessage[]> {
    return [{ objectKey: await this.keyOf(unitId), messageKey }];
  }

  /**
   * Those of the units that another active session is editing (#2384). Moving, submitting, returning and
   * deleting leave them out and name them, as the editor would otherwise save into a unit that has gone.
   * Asked with the rows of the units held, within the transaction that holds them, so that no session takes a
   * lock between the question and the change: taking one waits for the change, and finds the unit gone or moved.
   */
  private async lockedByOthers(unitIds: number[], sessionId: string, manager: EntityManager): Promise<Set<number>> {
    // the guards take an id spelled as text as well
    const locks = await this.unitLockService.lockedByOthers(unitIds.map(Number), sessionId, manager);
    return new Set(locks.map(lock => lock.unitId));
  }

  /** The key of the unit to name it in a report, its id where it has none. */
  private async keyOf(unitId: number): Promise<string> {
    const unit = await this.unitsRepository.findOne({ where: { id: unitId }, select: { key: true } });
    return unit?.key ?? `${unitId}`;
  }

  /**
   * Does `work` for each of the units, UNITS_AT_ONCE at a time, and returns what it reports in the order of the
   * units. A unit whose work fails is logged and named in the report, and the others are done (#2334): with all
   * units at once, the first failure answered the request while the others were still being worked on.
   */
  private async reportEach(
    unitIds: number[],
    work: (unitId: number) => Promise<ReportMessage[]>
  ): Promise<ReportMessage[]> {
    const messages: ReportMessage[][] = unitIds.map(() => []);
    await eachWithLimit([...unitIds.keys()], UNITS_AT_ONCE, async index => {
      const unitId = unitIds[index];
      try {
        messages[index] = await work(unitId);
      } catch (error) {
        this.logger.error(`Unit ${unitId}: ${error instanceof Error ? error.message : error}`,
          error instanceof Error ? error.stack : undefined);
        messages[index] = [{
          objectKey: await this.keyOf(unitId).catch(() => `${unitId}`),
          messageKey: 'unit-patch.save-error'
        }];
      }
    });
    return messages.flat();
  }

  /**
   * Moves units into another workspace: submits them to a drop box, returns them from one, or moves them, as
   * `action` says. UNITS_AT_ONCE at a time, and the workspaces are read once for all of them (#2334).
   */
  async patchWorkspace(unitIds: number[],
                       newWorkspaceId: number,
                       user: User,
                       workspaceId: number,
                       action: MoveAction,
                       sessionId: string
  ): Promise<RequestReportDto> {
    const target = await this.workspaceRepository.findOne({
      where: { id: newWorkspaceId },
      select: { id: true, groupId: true, settings: true }
    });
    // States and rich note tags are defined per group: a unit moved into another one loses its state, and its
    // notes keep the names of the tags the group does not know (#2359). Submitting and returning stay within one.
    let groupChange: GroupChange | undefined;
    if (action === 'moveTo') {
      const source = await this.workspaceRepository.findOne({
        where: { id: workspaceId },
        select: { groupId: true }
      });
      if (source?.groupId !== target.groupId) {
        groupChange = {
          sourceTags: await this.settingService.findUnitRichNoteTags(source?.groupId),
          targetTags: await this.settingService.findUnitRichNoteTags(target.groupId)
        };
      }
    }
    // Units with the same key in some spelling take their turns in the order of the selection, as on copying: the
    // first is moved, and the next finds the key taken, or free again where moving the one before it failed (#2335).
    const keys = await this.keysOf(unitIds);
    const turns = new KeyTurns();
    const messages = await this.reportEach(unitIds, unitId => turns.inTurn(
      newWorkspaceId,
      keys.get(Number(unitId)),
      () => this.moveUnit(unitId, target, workspaceId, action, sessionId, groupChange)
    ));
    return { source: MOVE_REPORT_SOURCES[action], messages };
  }

  /**
   * One unit into the target workspace, in a transaction: its drop-box history, the current profiles of its
   * metadata, the tag names of its notes in another group (#2359) and the unit itself are written together or not
   * at all (#2334). The history used to be written on its own first, and stayed when moving the unit failed.
   * The unit stays where it is if the target has its key in some spelling (#2335), and if another session
   * edits it (#2384).
   */
  private async moveUnit(
    unitId: number,
    target: MoveTarget,
    workspaceId: number,
    action: MoveAction,
    sessionId: string,
    groupChange?: GroupChange
  ): Promise<ReportMessage[]> {
    let key: string;
    const duplicate = (): ReportMessage[] => [{ objectKey: key, messageKey: 'unit-patch.duplicate-unit-id' }];
    try {
      return await this.unitsRepository.manager.transaction(async manager => {
        const units = manager.getRepository(Unit);
        ({ key } = await units.findOne({
          where: { id: unitId },
          select: { id: true, key: true },
          lock: { mode: 'pessimistic_write' }
        }));
        if ((await this.lockedByOthers([unitId], sessionId, manager)).size) {
          return [{ objectKey: key, messageKey: 'unit-patch.locked' }];
        }
        if (await units.exists({ where: { workspaceId: target.id, key: sameKey(key) } })) return duplicate();
        const history = manager.getRepository(UnitDropBoxHistory);
        if (action === 'moveTo') {
          await history.delete({ unitId });
        } else if (workspaceId) {
          await history.upsert({
            unitId,
            sourceWorkspaceId: action === 'return' ? target.id : workspaceId,
            returned: action === 'return',
            targetWorkspaceId: action === 'return' ? workspaceId : target.id,
            changedAt: new Date()
          }, ['unitId', 'sourceWorkspaceId', 'targetWorkspaceId']);
        }
        await this.unitMetadataService.patchMetadataCurrentProfile(
          [unitId], target.settings?.unitMDProfile, target.settings?.itemMDProfile, manager
        );
        if (groupChange) await keepRichNoteTagLabels(manager.getRepository(UnitRichNote), [unitId], groupChange);
        // the session's own lock, or one whose holder is inactive: left, it would let its holder save into
        // the unit in the other workspace (#2384)
        await manager.getRepository(UnitLock).delete({ unitId });
        await units.update(unitId, { workspaceId: target.id, groupName: '', ...(groupChange && { state: '0' }) });
        return [];
      });
    } catch (error) {
      // written into the target by another request since the check; nothing of the unit has moved (#2335)
      if (isTakenKeyError(error)) return duplicate();
      throw error;
    }
  }

  /**
   * Copies the units into the workspace, UNITS_AT_ONCE at a time (#2334). A copy that fails is named in the
   * report; {@link create} has removed what it had written of it. Units with the same key in some spelling
   * take their turns in the order of the selection: the first is copied, and the next finds the key taken, or
   * free again where the copy before it failed (#2335).
   */
  async copy(unitIds: number[], newWorkspace: number, user: User, addComments: boolean): Promise<RequestReportDto> {
    // read before the copies start, which ask for their turns as they start: in the order of the selection
    const keys = await this.keysOf(unitIds);
    const turns = new KeyTurns();
    const messages = await this.reportEach(unitIds, unitId => turns.inTurn(
      newWorkspace,
      // the guard takes an id spelled as text as well
      keys.get(Number(unitId)),
      () => this.copyUnit(unitId, newWorkspace, user, addComments)
    ));
    return { source: 'unit-copy', messages };
  }

  /** The keys of the units, by id, with one query. */
  private async keysOf(unitIds: number[]): Promise<Map<number, string>> {
    if (!unitIds.length) return new Map();
    const units = await this.unitsRepository.find({ where: { id: In(unitIds) }, select: { id: true, key: true } });
    return new Map(units.map(unit => [unit.id, unit.key]));
  }

  /** One unit of {@link copy}: what it reports of it. */
  private async copyUnit(
    unitId: number,
    newWorkspace: number,
    user: User,
    addComments: boolean
  ): Promise<ReportMessage[]> {
    const unitToCopy = await this.unitsRepository.findOne({
      where: { id: unitId }
    });
    const keysToIgnore = ['id', 'groupName', 'key', 'state', 'uuid'];
    const keysToCopy = Object.keys(unitToCopy)
      .filter(key => !keysToIgnore.includes(key))
      .reduce((obj, key) => {
        obj[key] = unitToCopy[key];
        return obj;
      }, { key: unitToCopy.key, groupName: '', createFrom: unitToCopy.id });
    const newUnitId = await this.create(
      newWorkspace,
      { ...keysToCopy, createFrom: unitToCopy.id, createFromKey: unitToCopy.key },
      user,
      addComments);
    return newUnitId > 0 ? [] : [{ objectKey: unitToCopy.key, messageKey: 'unit-patch.duplicate-unit-id' }];
  }

  async remove(id: number): Promise<void> {
    await this.unitsRepository.delete(id);
  }

  /** Deletes the units but those another active session is editing (#2384), which are named in the report. */
  async removeAll(unitIds: number[], sessionId: string): Promise<RequestReportDto> {
    // a body with an empty list passes the guard, and TypeORM refuses a delete without criteria (#2333)
    if (!unitIds.length) return { source: 'unit-delete', messages: [] };
    const locked = await this.unitsRepository.manager.transaction(async manager => {
      const units = manager.getRepository(Unit);
      // in the order of their ids, so that two requests holding some of the same units do not wait for each other
      await units.find({
        where: { id: In(unitIds) }, select: { id: true }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' }
      });
      const lockedNow = await this.lockedByOthers(unitIds, sessionId, manager);
      const deletable = unitIds.filter(unitId => !lockedNow.has(Number(unitId)));
      if (deletable.length) await units.delete(deletable);
      return lockedNow;
    });
    const messages = await Promise.all(unitIds.filter(unitId => locked.has(Number(unitId))).map(async unitId => ({
      objectKey: await this.keyOf(unitId), messageKey: 'unit-patch.locked'
    })));
    return { source: 'unit-delete', messages };
  }

  /**
   * Puts the units into the group, and the other units of the workspace out of it. The group is a property of
   * each unit: one that another session is editing keeps its group, joining and leaving alike, as the editing
   * session would save its own over it (#2384). The report names those that keep it otherwise than asked.
   *
   * The units of the workspace are held while it is asked who edits them: a session that takes a lock meanwhile
   * waits until the groups are written, and then edits the group it finds.
   */
  async patchUnitGroup(id: number, groupName: string, units: number[], sessionId: string): Promise<RequestReportDto> {
    assertFitsColumn('group', groupName, UNIT_GROUP_NAME_MAX_LENGTH);
    // nothing validates the body, so its ids may come as strings
    const asked = units.map(Number);
    const kept = await this.unitsRepository.manager.transaction(async manager => {
      const unitsOfWorkspace = manager.getRepository(Unit);
      // in the order of their ids, as deleting holds them
      await unitsOfWorkspace.find({
        where: { workspaceId: id }, select: { id: true }, order: { id: 'ASC' }, lock: { mode: 'pessimistic_write' }
      });
      const locked = (await this.unitLockService.listForWorkspace(id, sessionId, manager))
        .filter(lock => !lock.ownSession)
        .map(lock => lock.unitId);
      const lockedUnits = locked.length ? await unitsOfWorkspace.find({
        where: { workspaceId: id, id: In(locked) },
        select: { id: true, key: true, groupName: true }
      }) : [];
      await unitsOfWorkspace.update({
        workspaceId: id,
        groupName: groupName,
        id: Not(In([...asked, ...locked]))
      },
      {
        groupName: ''
      });
      await unitsOfWorkspace.update({
        workspaceId: id,
        id: In(asked.filter(unitId => !locked.includes(unitId)))
      },
      {
        groupName: groupName
      });
      return lockedUnits.filter(unit => asked.includes(unit.id) !== (unit.groupName === groupName));
    });
    return {
      source: 'unit-group',
      messages: kept
        .sort(byText(unit => unit.key))
        .map(unit => ({ objectKey: unit.key, messageKey: 'unit-patch.locked' }))
    };
  }
}
