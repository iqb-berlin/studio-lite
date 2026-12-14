import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, Logger } from '@nestjs/common';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  EntityManager, In, Not, QueryFailedError, Repository, SelectQueryBuilder
} from 'typeorm';
import {
  CreateUnitDto,
  UnitItemDto,
  UnitMetadataDto,
  UnitPropertiesDto,
  UnitDefinitionDto,
  UnitLockDto,
  UnitRichNoteTagDto
} from '@studio-lite-lib/api-dto';
import { MoveAction, UnitService } from './unit.service';
import { UnitUserService } from './unit-user.service';
import { UnitCommentService } from './unit-comment.service';
import Unit from '../entities/unit.entity';
import WorkspaceUser from '../entities/workspace-user.entity';
import User from '../entities/user.entity';
import Workspace from '../entities/workspace.entity';
import UnitDropBoxHistory from '../entities/unit-drop-box-history.entity';
import { UnitMetadataService } from './unit-metadata.service';
import { UnitItemService } from './unit-item.service';
import { UnitMetadataToDeleteService } from './unit-metadata-to-delete.service';
import { UnitDefinitionService } from './unit-definition.service';
import { UnitNotFoundException } from '../exceptions/unit-not-found.exception';
import { UnitKeyExistsException } from '../exceptions/unit-key-exists.exception';
import { UNIT_KEY_INDEX } from '../utils/unit-key';
import { SettingService } from './setting.service';
import UnitRichNote from '../entities/unit-rich-note.entity';
import { UnitLockService } from './unit-lock.service';
import { UnitLock } from '../entities/unit-lock.entity';

/** The lock another session holds on the unit (#2384). */
const lockOf = (unitId: number): UnitLockDto => ({
  unitId, userId: 2, userName: 'kim', acquiredAt: new Date(), ownSession: false
});

describe('UnitService', () => {
  let service: UnitService;
  let unitsRepository: DeepMocked<Repository<Unit>>;
  let usersRepository: DeepMocked<Repository<User>>;
  let workspaceUserRepository: DeepMocked<Repository<WorkspaceUser>>;
  let workspaceRepository: DeepMocked<Repository<Workspace>>;
  let unitDropBoxHistoryRepository: DeepMocked<Repository<UnitDropBoxHistory>>;
  let unitUserService: DeepMocked<UnitUserService>;
  let unitCommentService: DeepMocked<UnitCommentService>;
  let unitMetadataService: DeepMocked<UnitMetadataService>;
  let unitItemService: DeepMocked<UnitItemService>;
  let unitMetadataToDeleteService: DeepMocked<UnitMetadataToDeleteService>;
  let unitDefinitionService: DeepMocked<UnitDefinitionService>;
  let settingService: DeepMocked<SettingService>;
  let unitLockService: DeepMocked<UnitLockService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnitService,
        {
          provide: UnitUserService,
          useValue: createMock<UnitUserService>()
        },
        {
          provide: UnitCommentService,
          useValue: createMock<UnitCommentService>()
        },
        {
          provide: UnitMetadataService,
          useValue: createMock<UnitMetadataService>()
        },
        {
          provide: UnitItemService,
          useValue: createMock<UnitItemService>()
        },
        {
          provide: UnitMetadataToDeleteService,
          useValue: createMock<UnitMetadataToDeleteService>()
        },
        {
          provide: UnitDefinitionService,
          useValue: createMock<UnitDefinitionService>()
        },
        {
          provide: SettingService,
          useValue: createMock<SettingService>()
        },
        {
          provide: UnitLockService,
          useValue: createMock<UnitLockService>()
        },
        {
          provide: getRepositoryToken(Unit),
          useValue: createMock<Repository<Unit>>()
        },
        {
          provide: getRepositoryToken(WorkspaceUser),
          useValue: createMock<Repository<WorkspaceUser>>()
        },
        {
          provide: getRepositoryToken(User),
          useValue: createMock<Repository<User>>()
        },
        {
          provide: getRepositoryToken(Workspace),
          useValue: createMock<Repository<Workspace>>()
        },
        {
          provide: getRepositoryToken(UnitDropBoxHistory),
          useValue: createMock<Repository<UnitDropBoxHistory>>()
        }
      ]
    }).compile();

    service = module.get<UnitService>(UnitService);
    unitsRepository = module.get(getRepositoryToken(Unit));
    usersRepository = module.get(getRepositoryToken(User));
    workspaceUserRepository = module.get(getRepositoryToken(WorkspaceUser));
    workspaceRepository = module.get(getRepositoryToken(Workspace));
    unitDropBoxHistoryRepository = module.get(getRepositoryToken(UnitDropBoxHistory));
    unitUserService = module.get(UnitUserService);
    unitCommentService = module.get(UnitCommentService);
    unitMetadataService = module.get(UnitMetadataService);
    unitItemService = module.get(UnitItemService);
    unitMetadataToDeleteService = module.get(UnitMetadataToDeleteService);
    unitDefinitionService = module.get(UnitDefinitionService);
    settingService = module.get(SettingService);
    unitLockService = module.get(UnitLockService);
    // no unit of the key in the workspace, unless a test gives one
    unitsRepository.exists.mockResolvedValue(false);
    // no unit another session is editing, unless a test gives one
    unitLockService.lockedByOthers.mockResolvedValue([]);
    unitLockService.listForWorkspace.mockResolvedValue([]);
  });

  // #2335: the key as the database is asked for it, in any spelling
  const anySpelling = (key: string) => expect.objectContaining({ type: 'raw', objectLiteralParameters: { key } });
  // #2335: another request wrote the key between the check and the write
  const takenKeyError = () => new QueryFailedError(
    'INSERT',
    [],
    Object.assign(new Error('duplicate key'), { code: '23505', constraint: UNIT_KEY_INDEX })
  );

  describe('findOne', () => {
    it('should throw for an unknown unit', async () => {
      unitsRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(9)).rejects.toThrow(UnitNotFoundException);
    });
  });

  describe('getUnitIdsByWorkspaceId', () => {
    it('should return unit ids', async () => {
      unitsRepository.find.mockResolvedValue([{ id: 1 } as Unit]);
      const result = await service.getUnitIdsByWorkspaceId(1);
      expect(result).toEqual([1]);
    });
  });

  describe('getAllUnits', () => {
    beforeEach(() => {
      workspaceRepository.find.mockResolvedValue([]);
      unitDefinitionService.findAllDefinitionSizes.mockResolvedValue(new Map());
    });

    // The CSV of the admin's unit list has a column for it, which stayed empty (#2012).
    it('should name the workspace of each unit', async () => {
      unitsRepository.find.mockResolvedValue([
        { id: 1, workspaceId: 2 } as Unit,
        { id: 2, workspaceId: 1 } as Unit
      ]);
      workspaceRepository.find.mockResolvedValue([
        { id: 1, name: 'ws1' } as Workspace,
        { id: 2, name: 'ws2' } as Workspace
      ]);

      const result = await service.getAllUnits();

      expect(result.map(unit => unit.workspaceName)).toEqual(['ws2', 'ws1']);
    });

    // The admin's unit list shows it, and an empty definition counts as none, as in the unit check (#2285).
    it('should give each unit the size of its own definition, and none for an empty or missing one', async () => {
      unitsRepository.find.mockResolvedValue([1, 2, 3].map(id => ({ id, workspaceId: 1 } as Unit)));
      unitDefinitionService.findAllDefinitionSizes.mockResolvedValue(new Map([[3, 0], [1, 2048], [9, 512]]));

      const result = await service.getAllUnits();

      expect(result.map(unit => unit.definitionSize)).toEqual([2048, null, null]);
    });
  });

  describe('findAllForGroup', () => {
    beforeEach(() => {
      unitDefinitionService.findAllDefinitionSizes.mockResolvedValue(new Map());
    });

    it('should return units for group', async () => {
      workspaceRepository.find.mockResolvedValue([{ id: 1, name: 'ws' } as Workspace]);
      unitsRepository.find.mockResolvedValue([{ workspaceId: 1 } as Unit]);

      const result = await service.findAllForGroup(1);
      expect(result[0].workspaceName).toBe('ws');
    });

    it('should return empty array if no workspaces', async () => {
      workspaceRepository.find.mockResolvedValue([]);
      expect(await service.findAllForGroup(1)).toEqual([]);
    });

    // The group admin's unit list shows it too, read for the group's units alone, and an empty definition
    // counts as none, as in the admin's list (#2309).
    it('should give each unit the size of its own definition, read for the units of the group only', async () => {
      workspaceRepository.find.mockResolvedValue([{ id: 1, name: 'ws' } as Workspace]);
      unitsRepository.find.mockResolvedValue([1, 2, 3].map(id => ({ id, key: `u${id}`, workspaceId: 1 } as Unit)));
      unitDefinitionService.findAllDefinitionSizes.mockResolvedValue(new Map([[3, 0], [1, 2048]]));

      const result = await service.findAllForGroup(1);

      expect(unitDefinitionService.findAllDefinitionSizes).toHaveBeenCalledWith([1, 2, 3]);
      expect(result.map(unit => unit.definitionSize)).toEqual([2048, null, null]);
    });
  });

  // Sorted in the service and not by the query, with the comparison the frontend sorts by (#1872).
  describe('the units in dictionary order', () => {
    const keysOf = (units: { key?: string }[]) => units.map(unit => unit.key);

    beforeEach(() => {
      unitsRepository.find.mockResolvedValue(['b1', 'A10', 'a2', 'B'].map(key => ({ key, workspaceId: 1 } as Unit)));
      workspaceRepository.find.mockResolvedValue([{ id: 1, name: 'ws' } as Workspace]);
      unitDefinitionService.findAllDefinitionSizes.mockResolvedValue(new Map());
    });

    it('should sort the units of a group', async () => {
      expect(keysOf(await service.findAllForGroup(1))).toEqual(['a2', 'A10', 'B', 'b1']);
    });

    it('should sort the units of a workspace', async () => {
      expect(keysOf(await service.findAllForWorkspace(1))).toEqual(['a2', 'A10', 'B', 'b1']);
    });

    it('should sort the units with their properties', async () => {
      unitMetadataService.findAllCurrentMetadata.mockResolvedValue(new Map());

      expect(keysOf(await service.findAllWithProperties(1))).toEqual(['a2', 'A10', 'B', 'b1']);
    });

    it('should sort the units for the coding report', async () => {
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set());
      unitItemService.getAllByUnitIds.mockResolvedValue([]);

      expect(keysOf(await service.findAllForCoding(1))).toEqual(['a2', 'A10', 'B', 'b1']);
    });
  });

  describe('findOverview', () => {
    let query: DeepMocked<SelectQueryBuilder<Unit>>;

    beforeEach(() => {
      query = createMock<SelectQueryBuilder<Unit>>();
      ['select', 'addSelect', 'where'].forEach(step => {
        (query[step as 'select'] as jest.Mock).mockReturnValue(query);
      });
      Object.assign(unitsRepository, { createQueryBuilder: jest.fn().mockReturnValue(query) });
    });

    // the overview counts a unit without a module, or without content, in a column of its own; a review counts
    // nothing a unit without a stored definition would need
    it('should give a unit without a module an empty key for it, and one without content no size', async () => {
      query.getRawMany.mockResolvedValue([
        {
          id: 1, editor: 'aspect-editor@2.4', player: null, schemer: undefined, variables: [], hasScheme: false
        },
        {
          id: 2, editor: '', player: 'aspect-player@2.4', schemer: '', variables: [], hasScheme: false
        },
        {
          id: 3, editor: '', player: '', schemer: '', variables: [], hasScheme: false
        }
      ]);
      // unit 3 has an empty definition, as one saved with variables only; unit 2 has none at all
      unitDefinitionService.findAllDefinitionSizes.mockResolvedValue(new Map([[1, 2048], [3, 0]]));
      const geoGebra = { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' as const };
      unitDefinitionService.findAllPlayDependencies.mockResolvedValue(new Map([[1, [geoGebra]], [3, []]]));

      expect(await service.findOverview(7)).toEqual([
        {
          id: 1,
          editor: 'aspect-editor@2.4',
          player: '',
          schemer: '',
          codingNeeded: true,
          definitionSize: 2048,
          dependenciesToPlay: [geoGebra]
        },
        {
          id: 2,
          editor: '',
          player: 'aspect-player@2.4',
          schemer: '',
          codingNeeded: true,
          definitionSize: null,
          dependenciesToPlay: []
        },
        {
          id: 3, editor: '', player: '', schemer: '', codingNeeded: true, definitionSize: null, dependenciesToPlay: []
        }
      ]);
      expect(query.where).toHaveBeenCalledWith(expect.any(String), { workspaceId: 7 });
      expect(unitDefinitionService.findAllDefinitionSizes).toHaveBeenCalledWith([1, 2, 3]);
      expect(unitDefinitionService.findAllPlayDependencies).toHaveBeenCalledWith([1, 2, 3]);
    });

    // the overview leaves out a unit without a schemer only where it surely needs none, as the unit check
    // asks no schemer of it (#2135)
    it('should say a unit needs no coding only where it has no scheme and reports nothing to code', async () => {
      const noValue = [{ id: 'text_1', type: 'no-value' }, { id: 'image_1', type: 'NO_VALUE' }];
      const units = [
        { variables: noValue, hasScheme: false },
        { variables: noValue, hasScheme: true },
        { variables: [...noValue, { id: 'text-field_1', type: 'string' }], hasScheme: false },
        // not known: no variables saved
        { variables: null, hasScheme: false }
      ];
      query.getRawMany.mockResolvedValue(units.map((unit, index) => ({
        id: index + 1, editor: '', player: '', schemer: '', ...unit
      })));
      unitDefinitionService.findAllDefinitionSizes.mockResolvedValue(new Map());
      unitDefinitionService.findAllPlayDependencies.mockResolvedValue(new Map());

      expect((await service.findOverview(7)).map(unit => unit.codingNeeded)).toEqual([false, true, true, true]);
    });
  });

  describe('findAllForWorkspace', () => {
    // Asked for all units at once, where each unit asked twice (#2288).
    beforeEach(() => {
      unitCommentService.findLastChangedByUnit.mockResolvedValue(new Map());
      unitUserService.findLastSeenByUnit.mockResolvedValue(new Map());
    });

    it.each([
      ['the time it was last seen', new Map([[1, new Date(0)]]), new Date(0)],
      ['July 2022 when it was never seen', new Map(), new Date(2022, 6)]
    ])('should give a unit %s', async (_, lastSeen, expected) => {
      unitsRepository.find.mockResolvedValue([{ id: 1 }, { id: 2 }] as Unit[]);
      unitUserService.findLastSeenByUnit.mockResolvedValue(lastSeen);

      const [unit] = await service.findAllForWorkspace(1, 3, true);

      expect(unit.lastSeenCommentChangedAt).toEqual(expected);
      expect(unitUserService.findLastSeenByUnit).toHaveBeenCalledWith(3, [1, 2]);
      expect(unitCommentService.findLastChangedByUnit).toHaveBeenCalledWith([1, 2], 3);
    });

    // Compared with the time the user last looked, this decides whether the unit shows new comments.
    it.each([
      ['the time of its last changed comment', new Map([[1, new Date(2024, 0, 1)]]), new Date(2024, 0, 1)],
      ['the epoch without a comment', new Map(), new Date(0)]
    ])('should give a unit %s', async (_, lastChanged, expected) => {
      unitsRepository.find.mockResolvedValue([{ id: 1 } as Unit]);
      unitCommentService.findLastChangedByUnit.mockResolvedValue(lastChanged);

      const [unit] = await service.findAllForWorkspace(1, 1, true);

      expect(unit.lastCommentChangedAt).toEqual(expected);
    });

    it.each([
      ['without the flag', 1, false],
      ['without a user', null, true]
    ])('should leave the comment times out %s', async (_, userId, withComments) => {
      unitsRepository.find.mockResolvedValue([{ id: 1 } as Unit]);

      const [unit] = await service.findAllForWorkspace(1, userId, withComments);

      expect(unit).not.toHaveProperty('lastCommentChangedAt');
      expect(unitCommentService.findLastChangedByUnit).not.toHaveBeenCalled();
    });

    describe('with the drop box history', () => {
      beforeEach(() => {
        unitsRepository.find.mockResolvedValue([{ id: 1 }, { id: 2 }] as Unit[]);
        unitDropBoxHistoryRepository.find.mockResolvedValue([{
          id: 1, unitId: 1, sourceWorkspaceId: 4, targetWorkspaceId: 9, returned: true, changedAt: new Date()
        }]);
      });

      it('should tell for each unit where it was submitted from and to, and whether it came back', async () => {
        const units = await service.findAllForWorkspace(4, null, false, 9);

        expect(units.map(({ sourceWorkspaceId, targetWorkspaceId, returned }) => (
          { sourceWorkspaceId, targetWorkspaceId, returned }
        ))).toEqual([
          { sourceWorkspaceId: 4, targetWorkspaceId: 9, returned: true },
          { sourceWorkspaceId: null, targetWorkspaceId: null, returned: false }
        ]);
      });

      // a unit sent on from the drop box and returned there: what was submitted to it decides (#2232)
      it('should tell about the submission that can be returned, before a later one out of the workspace', async () => {
        const submission = (id: number, from: number, to: number, returned: boolean, day: number) => ({
          id, unitId: 1, sourceWorkspaceId: from, targetWorkspaceId: to, returned, changedAt: new Date(2026, 10, day)
        });
        unitDropBoxHistoryRepository.find.mockResolvedValue([
          submission(2, 9, 5, true, 3),
          submission(1, 4, 9, false, 1)
        ]);

        const [unit] = await service.findAllForWorkspace(9, null, false, 9);

        expect(unit).toEqual(expect.objectContaining({ sourceWorkspaceId: 4, targetWorkspaceId: 9, returned: false }));
      });

      it('should keep only the units submitted to the workspace when asked to', async () => {
        const units = await service.findAllForWorkspace(9, null, false, 4, true);

        expect(units.map(unit => unit.id)).toEqual([1]);
      });
    });
  });

  describe('isInWorkspace', () => {
    it('should ask for the unit in the workspace', async () => {
      unitsRepository.exists.mockResolvedValue(true);

      expect(await service.isInWorkspace(10, 3)).toBe(true);
      expect(unitsRepository.exists).toHaveBeenCalledWith({ where: { id: 10, workspaceId: 3 } });
    });
  });

  describe('idsNotInWorkspace', () => {
    it('should return the ids the workspace does not hold', async () => {
      unitsRepository.find.mockResolvedValue([createMock<Unit>({ id: 10 })]);

      expect(await service.idsNotInWorkspace([10, 11, 10], 3)).toEqual([11]);
      expect(unitsRepository.find).toHaveBeenCalledWith({
        where: { id: In([10, 11]), workspaceId: 3 },
        select: { id: true }
      });
    });

    it('should return nothing when all units are in the workspace', async () => {
      unitsRepository.find.mockResolvedValue([createMock<Unit>({ id: 10 }), createMock<Unit>({ id: 11 })]);

      expect(await service.idsNotInWorkspace([10, 11], 3)).toEqual([]);
    });

    it('should not ask the database for an empty list', async () => {
      expect(await service.idsNotInWorkspace([], 3)).toEqual([]);
      expect(unitsRepository.find).not.toHaveBeenCalled();
    });
  });

  describe('workspacesOfUnits', () => {
    it('should map each unit that exists to its workspace', async () => {
      unitsRepository.find.mockResolvedValue([
        createMock<Unit>({ id: 10, workspaceId: 3 }), createMock<Unit>({ id: 11, workspaceId: 4 })
      ]);

      expect(await service.workspacesOfUnits([10, 11, 12, 10])).toEqual(new Map([[10, 3], [11, 4]]));
      expect(unitsRepository.find).toHaveBeenCalledWith({
        where: { id: In([10, 11, 12]) },
        select: { id: true, workspaceId: true }
      });
    });

    it('should not ask the database for an empty list', async () => {
      expect(await service.workspacesOfUnits([])).toEqual(new Map());
      expect(unitsRepository.find).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('should create unit', async () => {
      unitsRepository.findOne.mockResolvedValue(null);
      unitsRepository.create.mockReturnValue({ id: 2 } as Unit);
      unitsRepository.save.mockResolvedValue({ id: 2 } as Unit);
      workspaceUserRepository.find.mockResolvedValue([]);
      usersRepository.findOne.mockResolvedValue({ lastName: 'Doe' } as User);

      const result = await service.create(1, { key: 'u1' } as CreateUnitDto, { id: 1 } as User, false);
      expect(result).toBe(2);
    });

    it('should create a new unit even when the body names an existing one', async () => {
      unitsRepository.findOne.mockResolvedValue(null);
      unitsRepository.create.mockReturnValue({ id: 2 } as Unit);
      unitsRepository.save.mockResolvedValue({ id: 2 } as Unit);
      workspaceUserRepository.find.mockResolvedValue([]);
      usersRepository.findOne.mockResolvedValue({ lastName: 'Doe' } as User);
      const body = { key: 'u1', id: 99 } as CreateUnitDto & { id: number };

      await service.create(1, body, { id: 1 } as User, false);

      expect(unitsRepository.create).toHaveBeenCalledWith(expect.objectContaining({ key: 'u1', id: undefined }));
    });

    it('should return 0 if unit exists', async () => {
      unitsRepository.exists.mockResolvedValue(true);
      const result = await service.create(1, { key: 'u1' } as CreateUnitDto, { id: 1 } as User, false);
      expect(result).toBe(0);
      expect(unitsRepository.exists).toHaveBeenCalledWith({ where: { workspaceId: 1, key: anySpelling('u1') } });
    });

    it('should return 0 for a key the index refuses, and write nothing more (#2335)', async () => {
      unitsRepository.create.mockReturnValue({ id: 2 } as Unit);
      unitsRepository.save.mockRejectedValue(takenKeyError());

      const result = await service.create(1, { key: 'u1' } as CreateUnitDto, { id: 1 } as User, false);

      expect(result).toBe(0);
      expect(unitsRepository.save).toHaveBeenCalled();
      expect(unitUserService.addUsersOfNewUnit).not.toHaveBeenCalled();
    });

    // TypeORM 1 throws on an undefined value in a where (#2095)
    it('should refuse a unit without a key before looking for a duplicate', async () => {
      await expect(service.create(1, {} as CreateUnitDto, { id: 1 } as User, false))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(unitsRepository.exists).not.toHaveBeenCalled();
      expect(unitsRepository.save).not.toHaveBeenCalled();
    });

    // #2128: the database refused it, and the user saw a server problem
    it('should refuse a key longer than the 20 characters of its column', async () => {
      await expect(service.create(1, { key: 'M1_002_ABCDEFGHIJKLMN' } as CreateUnitDto, { id: 1 } as User, false))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(unitsRepository.exists).not.toHaveBeenCalled();
      expect(unitsRepository.save).not.toHaveBeenCalled();
    });

    // #2131: the columns hold 100 and 50 characters; a blank key is refused as on renaming (#2127)
    it.each([
      ['a name of 101 characters', { key: 'K1', name: 'N'.repeat(101) }],
      ['a group of 51 characters', { key: 'K1', groupName: 'G'.repeat(51) }],
      ['a blank key', { key: '   ' }]
    ])('should refuse %s', async (_, unit) => {
      await expect(service.create(1, unit as CreateUnitDto, { id: 1 } as User, false))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(unitsRepository.save).not.toHaveBeenCalled();
    });

    it('should assign a uuid to the new unit', async () => {
      const newUnit: Partial<Unit> = { id: 2 };
      unitsRepository.findOne.mockResolvedValue(null);
      unitsRepository.create.mockReturnValue(newUnit as Unit);
      unitsRepository.save.mockResolvedValue(newUnit as Unit);
      workspaceUserRepository.find.mockResolvedValue([]);
      usersRepository.findOne.mockResolvedValue({ lastName: 'Doe' } as User);

      await service.create(1, { key: 'u1' } as CreateUnitDto, { id: 1 } as User, false);

      expect(newUnit.uuid).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
    });

    describe('from another unit', () => {
      const caller = { id: 1 } as User;
      const changed = new Date(2024, 0, 1);
      let newUnit: Unit;

      // The unit 7 to copy from, under key K; no unit of the new key exists in the workspace yet.
      const givenSource = (source: Partial<Unit>) => {
        unitsRepository.findOne.mockImplementation(async ({ where }) => (
          (where as { key?: string }).key ? null : { id: 7, key: 'K', ...source } as Unit
        ));
      };
      const copyAs = (key: string, addComments = false) => service
        .create(3, { key, createFrom: 7 } as CreateUnitDto, caller, addComments);

      beforeEach(() => {
        unitsRepository.create.mockImplementation((dto: Partial<Unit>) => {
          newUnit = { ...dto, id: 2 } as Unit;
          return newUnit;
        });
        workspaceRepository.findOne.mockResolvedValue({ id: 3, settings: {} } as Workspace);
        workspaceUserRepository.find.mockResolvedValue([]);
        usersRepository.findOne.mockResolvedValue({ name: 'caller', lastName: 'Rufer' } as User);
        unitMetadataService.getMetadataOfUnit.mockResolvedValue({ profiles: [], items: [] });
        unitMetadataService.copyItemsWithMetadata.mockResolvedValue([{ oldUuid: 'old', newUuid: 'new' }]);
        unitDefinitionService.findOnesDefinition.mockResolvedValue({ definition: '' } as UnitDefinitionDto);
      });

      it('should keep who changed the metadata and when, if the copy keeps the key', async () => {
        givenSource({ lastChangedMetadata: changed, lastChangedMetadataUser: 'Quelle' });

        await copyAs('K');

        expect(newUnit.lastChangedMetadataUser).toBe('Quelle');
        expect(newUnit.lastChangedMetadata).toEqual(changed);
      });

      it('should name the caller as the one who changed the metadata of a copy with a new key', async () => {
        givenSource({ lastChangedMetadata: changed, lastChangedMetadataUser: 'Quelle' });

        await copyAs('NEU');

        expect(newUnit.lastChangedMetadataUser).toBe('Rufer');
      });

      it.each([
        ['with a new key', 'NEU', changed],
        ['whose source has no date', 'K', null]
      ])('should date the metadata of a copy %s now', async (_, key, sourceDate) => {
        givenSource({ lastChangedMetadata: sourceDate, lastChangedMetadataUser: 'Quelle' });
        const before = Date.now();

        await copyAs(key);

        expect(newUnit.lastChangedMetadata.getTime()).toBeGreaterThanOrEqual(before);
      });

      // An emptied definition with a date is a change of its own and is copied with it.
      it.each([
        [null, false],
        [changed, true]
      ])('should copy an empty definition dated %p: %p', async (definitionDate, copied) => {
        givenSource({ lastChangedDefinition: definitionDate });

        await copyAs('K');

        expect(unitDefinitionService.patchDefinition).toHaveBeenCalledTimes(copied ? 1 : 0);
      });

      // patchScheme refuses a scheme without a list of codings, as units from before 9.3.0 may carry;
      // the copy failed, and remained without its scheme and the comments (#2057)
      it('should take over the scheme of the source as it is, also one without a list of codings', async () => {
        givenSource({ scheme: '{}', schemeType: 'iqb@1.0' });

        await copyAs('K');

        expect(newUnit.scheme).toBe('{}');
        expect(newUnit.schemeType).toBe('iqb@1.0');
        expect(unitDefinitionService.patchScheme).not.toHaveBeenCalled();
      });

      it.each([true, false])('should copy the comments onto the new items only if asked to: %p', async addComments => {
        givenSource({});

        await copyAs('K', addComments);

        expect(unitCommentService.copyComments.mock.calls)
          .toEqual(addComments ? [[7, 2, [{ oldUuid: 'old', newUuid: 'new' }]]] : []);
      });

      // Whoever copies keeps their view of the comments; everyone else starts as for a new unit.
      it('should hand the copying user the time they last saw the comments of the source', async () => {
        givenSource({});
        const seen = new Date(2024, 5, 1);
        workspaceUserRepository.find.mockResolvedValue([{ userId: 1 }, { userId: 3 }] as WorkspaceUser[]);
        unitUserService.findLastSeenCommentTimestamp.mockResolvedValue(seen);

        await copyAs('K');

        expect(unitUserService.findLastSeenCommentTimestamp).toHaveBeenCalledWith(1, 7);
        expect(unitUserService.createUnitUser.mock.calls).toEqual([[1, 2, seen]]);
        // #2334: one statement for all the others, where each row was written on its own
        expect(unitUserService.addUsersOfNewUnit.mock.calls).toEqual([[2, [3]]]);
      });

      // #2334: the half copy stayed in the target
      it('should remove the new unit when copying it fails after its first statement', async () => {
        givenSource({});
        const lost = new QueryFailedError('INSERT', [], new Error('lost'));
        unitMetadataService.copyItemsWithMetadata.mockRejectedValue(lost);

        await expect(copyAs('K')).rejects.toBe(lost);

        expect(unitsRepository.delete).toHaveBeenCalledWith(2);
      });
    });
  });

  // #2299: the import created each unit as the studio creates a new one, reading and writing it again and again
  describe('for an import', () => {
    it('should create the unit with one statement and the rows of its users with one more', async () => {
      unitsRepository.findOne.mockResolvedValue(null);
      unitsRepository.create.mockImplementation(values => Object.assign(new Unit(), values));
      unitsRepository.insert.mockResolvedValue({ identifiers: [{ id: 2 }], generatedMaps: [], raw: [] });

      const result = await service.createForImport(1, { key: 'u1', name: 'Unit 1' }, [7, 8]);

      expect(result).toBe(2);
      // the empty metadata and variables of a new entity: the columns have no default
      expect(unitsRepository.insert).toHaveBeenCalledWith(expect.objectContaining({
        workspaceId: 1,
        key: 'u1',
        name: 'Unit 1',
        uuid: expect.stringMatching(/^[0-9a-f-]{36}$/),
        metadata: {},
        variables: []
      }));
      expect(unitUserService.addUsersOfNewUnit).toHaveBeenCalledWith(2, [7, 8]);
      expect(unitsRepository.save).not.toHaveBeenCalled();
      expect(usersRepository.findOne).not.toHaveBeenCalled();
    });

    it('should create nothing for a key the workspace already has', async () => {
      unitsRepository.exists.mockResolvedValue(true);

      expect(await service.createForImport(1, { key: 'u1' }, [7])).toBe(0);
      expect(unitsRepository.insert).not.toHaveBeenCalled();
      expect(unitUserService.addUsersOfNewUnit).not.toHaveBeenCalled();
    });

    it('should create nothing for a key the index refuses (#2335)', async () => {
      unitsRepository.insert.mockRejectedValue(takenKeyError());

      expect(await service.createForImport(1, { key: 'u1' }, [7])).toBe(0);
      expect(unitsRepository.insert).toHaveBeenCalled();
      expect(unitUserService.addUsersOfNewUnit).not.toHaveBeenCalled();
    });

    // #2357: the import reports such a unit as not created, but it stayed, and a second upload called it a duplicate
    it('should remove the unit again when the rows of its users cannot be written', async () => {
      unitsRepository.insert.mockResolvedValue({ identifiers: [{ id: 2 }], generatedMaps: [], raw: [] });
      unitsRepository.delete.mockResolvedValue({ raw: [], affected: 1 });
      unitUserService.addUsersOfNewUnit.mockRejectedValue(new Error('violates foreign key constraint'));

      await expect(service.createForImport(1, { key: 'u1' }, [7])).rejects.toThrow('violates foreign key constraint');
      expect(unitsRepository.delete).toHaveBeenCalledWith(2);
    });

    it('should refuse a blank key, as creating does', async () => {
      await expect(service.createForImport(1, { key: '   ' }, [7])).rejects.toBeInstanceOf(BadRequestException);
      expect(unitsRepository.insert).not.toHaveBeenCalled();
    });

    it('should set the properties without reading the unit, and leave empty who changed the metadata', async () => {
      await service.storeImportedProperties(2, { editor: 'e@1', schemer: undefined });

      expect(unitsRepository.update).toHaveBeenCalledWith(2, {
        editor: 'e@1', schemer: undefined, lastChangedMetadataUser: null
      });
      expect(unitsRepository.findOne).not.toHaveBeenCalled();
    });
  });

  describe('findOnesProperties', () => {
    it('should throw if not found', async () => {
      unitsRepository.findOne.mockResolvedValue(null);
      await expect(service.findOnesProperties(1, 1)).rejects.toThrow(UnitNotFoundException);
    });

    it('should return properties with the metadata UnitMetadataService reads for them', async () => {
      const unit = { id: 1, metadata: {} } as Unit;
      const workspace = { id: 1 } as Workspace;
      unitsRepository.findOne.mockResolvedValue(unit);
      workspaceRepository.findOne.mockResolvedValue(workspace);
      unitMetadataService.getModifiedMetadataForUnit.mockResolvedValue(unit);

      const result = await service.findOnesProperties(1, 1);

      expect(unitsRepository.findOne).toHaveBeenCalled();
      expect(unitMetadataService.getModifiedMetadataForUnit).toHaveBeenCalledWith(unit, workspace);
      expect(result).toBe(unit);
    });
  });

  describe('findAllExportSources', () => {
    it('reads the metadata column of an unmarked unit without resolving profiles', async () => {
      const metadata = { profiles: [{ profileId: 'p', entries: [] }], items: [] };
      const variables = [{ id: '05', alias: '_00a' }];
      unitsRepository.find.mockResolvedValue([{
        id: 1, player: 'iqb-player-aspect@2.9', metadata, scheme: '{}', variables
      } as unknown as Unit]);
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set());
      unitMetadataService.getAllByUnitIds.mockResolvedValue([]);
      unitItemService.getAllByUnitIds.mockResolvedValue([]);

      const result = await service.findAllExportSources(4);

      expect(result).toEqual([{
        id: 1, player: 'iqb-player-aspect@2.9', metadata, scheme: '{}', variables
      }]);
      expect(unitsRepository.find).toHaveBeenCalledWith({
        where: { workspaceId: 4 },
        select: {
          id: true, player: true, metadata: true, scheme: true, variables: true
        }
      });
      expect(unitMetadataService.buildHideNumberingMap).not.toHaveBeenCalled();
    });

    it('reads the metadata tables of the marked units, as the export does, in one query each', async () => {
      unitsRepository.find.mockResolvedValue([
        {
          id: 2, metadata: { stale: true }, scheme: '', variables: []
        },
        {
          id: 3, metadata: { stale: true }, scheme: '', variables: []
        },
        {
          id: 5, metadata: { profiles: [] }, scheme: '', variables: []
        }
      ] as unknown as Unit[]);
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set([2, 3]));
      unitMetadataService.getAllByUnitIds.mockResolvedValue([{ unitId: 2, profileId: 'p' } as UnitMetadataDto]);
      unitItemService.getAllByUnitIds.mockResolvedValue([{ unitId: 3, id: 'item1' } as UnitItemDto]);

      const result = await service.findAllExportSources(4);

      expect(result).toEqual([
        {
          id: 2, metadata: { profiles: [{ unitId: 2, profileId: 'p' }], items: [] }, scheme: '', variables: []
        },
        {
          id: 3, metadata: { profiles: [], items: [{ unitId: 3, id: 'item1' }] }, scheme: '', variables: []
        },
        {
          id: 5, metadata: { profiles: [] }, scheme: '', variables: []
        }
      ]);
      expect(unitMetadataToDeleteService.findMarkedUnitIds).toHaveBeenCalledWith([2, 3, 5]);
      expect(unitMetadataService.getAllByUnitIds).toHaveBeenCalledWith([2, 3]);
      expect(unitItemService.getAllByUnitIds).toHaveBeenCalledWith([2, 3]);
      expect(unitMetadataToDeleteService.getOneByUnit).not.toHaveBeenCalled();
      expect(unitItemService.getAllByUnitIdWithMetadata).not.toHaveBeenCalled();
    });
  });

  describe('findMetadataReport', () => {
    it('should give the chosen units sorted by key, each with its current metadata', async () => {
      const metadataOf = new Map([[1, { profiles: [] }], [2, { items: [] }]]);
      workspaceRepository.findOne.mockResolvedValue({ id: 4 } as Workspace);
      unitsRepository.find.mockResolvedValue([{ id: 1, key: 'b' }, { id: 2, key: 'A' }] as Unit[]);
      unitMetadataService.findAllCurrentMetadata.mockResolvedValue(metadataOf);

      expect(await service.findMetadataReport(4, [1, 2])).toEqual([
        { id: 2, key: 'A', metadata: { items: [] } },
        { id: 1, key: 'b', metadata: { profiles: [] } }
      ]);
    });
  });

  describe('findAllForCoding', () => {
    // The items of a marked unit are in its table, those of another in its column (#2288).
    it('should read which variable each item codes from where the metadata of the unit are', async () => {
      unitsRepository.find.mockResolvedValue([
        {
          id: 1,
          key: 'U1',
          metadata: { items: [{ id: 'z', variableId: 'v1', profiles: [] }, { id: 'a' }] }
        },
        { id: 2, key: 'U2', metadata: { items: [{ id: 'stale', variableId: 'old' }] } },
        { id: 3, key: 'U3', metadata: {} }
      ] as unknown as Unit[]);
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set([2]));
      unitItemService.getAllByUnitIds.mockResolvedValue([
        {
          unitId: 2, id: 'I10', variableId: 'v10', uuid: 'u10'
        },
        {
          unitId: 2, id: 'I2', variableId: 'v2', uuid: 'u2'
        }
      ] as UnitItemDto[]);

      const units = await service.findAllForCoding(4);

      expect(units.map(({ id, items }) => ({ id, items }))).toEqual([
        { id: 1, items: [{ id: 'z', variableId: 'v1' }, { id: 'a' }] },
        { id: 2, items: [{ id: 'I2', variableId: 'v2' }, { id: 'I10', variableId: 'v10' }] },
        { id: 3, items: [] }
      ]);
      expect(unitItemService.getAllByUnitIds).toHaveBeenCalledWith([2]);
    });
  });

  describe('patchUnit', () => {
    it('should patch unit props', async () => {
      const unit = { id: 1 } as Unit;
      unitsRepository.findOne.mockResolvedValue(unit);

      await service.patchUnit(1, { name: 'n' } as UnitPropertiesDto, 'user');
      expect(unit.name).toBe('n');
      expect(unitsRepository.save).toHaveBeenCalled();
    });

    // they have a route of their own; a caller still sending them would lose them without a word (#2200)
    it('should refuse metadata and write nothing', async () => {
      unitsRepository.findOne.mockResolvedValue({ id: 1 } as Unit);

      await expect(service.patchUnit(1, { name: 'n', metadata: { profiles: [] } } as UnitPropertiesDto, 'user'))
        .rejects.toThrow(BadRequestException);
      expect(unitsRepository.save).not.toHaveBeenCalled();
      expect(unitMetadataService.patchMetadata).not.toHaveBeenCalled();
    });

    describe('of the properties', () => {
      const stored = new Date(2020, 0, 1);
      let unit: Unit;

      beforeEach(() => {
        unit = {
          id: 1,
          key: 'K',
          name: 'N',
          description: 'D',
          transcript: 'T',
          reference: 'R',
          editor: 'E',
          player: 'P',
          schemer: 'S',
          schemeType: 'ST',
          state: '3',
          groupName: 'G',
          lastChangedMetadata: stored,
          lastChangedDefinition: stored,
          lastChangedDefinitionUser: 'old',
          lastChangedScheme: stored,
          lastChangedSchemeUser: 'old'
        } as Unit;
        unitsRepository.findOne.mockResolvedValue(unit);
      });

      it('should change only what is sent', async () => {
        const untouched = { ...unit };

        await service.patchUnitProperties(1, { id: 1, description: 'neu' } as UnitPropertiesDto, 'user');

        expect(unit).toEqual(expect.objectContaining({
          ...untouched,
          description: 'neu',
          lastChangedMetadata: expect.any(Date),
          lastChangedMetadataUser: 'user'
        }));
      });

      it.each([
        ['an empty group as no group', '', ''],
        ['a group sent along', 'H', 'H'],
        ['the group when none is sent', undefined, 'G']
      ])('should take %s', async (_, groupName, expected) => {
        await service.patchUnitProperties(1, { id: 1, groupName } as UnitPropertiesDto, 'user');

        expect(unit.groupName).toBe(expected);
      });

      // A change of the properties is a change of the metadata; definition and scheme change with their editors.
      it('should date the metadata change now and leave the dates of definition and scheme', async () => {
        await service.patchUnitProperties(1, { id: 1, name: 'n' } as UnitPropertiesDto, 'user');

        expect(unit.lastChangedMetadata.getTime()).toBeGreaterThan(stored.getTime());
        expect(unit).toEqual(expect.objectContaining({
          lastChangedDefinition: stored,
          lastChangedDefinitionUser: 'old',
          lastChangedScheme: stored,
          lastChangedSchemeUser: 'old'
        }));
      });

      it('should take the dates sent along, each with the user', async () => {
        const sent = new Date(2023, 0, 1);
        unit.scheme = '{"version":"3.0","variableCodings":[]}';
        unitDefinitionService.findOnesDefinitionSummary.mockResolvedValue({
          hasDefinition: true, size: 10, dependenciesToPlay: [], dependenciesToEdit: []
        });

        await service.patchUnitProperties(1, {
          id: 1, lastChangedMetadata: sent, lastChangedDefinition: sent, lastChangedScheme: sent
        } as UnitPropertiesDto, 'user');

        expect(unit).toEqual(expect.objectContaining({
          lastChangedMetadata: sent,
          lastChangedMetadataUser: 'user',
          lastChangedDefinition: sent,
          lastChangedDefinitionUser: 'user',
          lastChangedScheme: sent,
          lastChangedSchemeUser: 'user'
        }));
      });

      // A changeset emptied the dates of a definition or scheme a unit does not have; a script recreated them (#2261).
      it.each([
        ['a date sent for a definition and a scheme the unit does not have', new Date(2023, 0, 1), false, ''],
        ['null sent as the date', null, true, '{"version":"3.0","variableCodings":[]}'],
        ['an empty date', '' as unknown as Date, true, '{"version":"3.0","variableCodings":[]}']
      ])('should keep no date, nor its user, for %s', async (_, sent, hasDefinition, scheme) => {
        unit.scheme = scheme;
        unitDefinitionService.findOnesDefinitionSummary.mockResolvedValue({
          hasDefinition, size: hasDefinition ? 10 : 0, dependenciesToPlay: [], dependenciesToEdit: []
        });

        await service.patchUnitProperties(1, {
          id: 1, lastChangedDefinition: sent, lastChangedScheme: sent
        } as UnitPropertiesDto, 'user');

        expect(unit).toEqual(expect.objectContaining({
          lastChangedDefinition: null,
          lastChangedDefinitionUser: null,
          lastChangedScheme: null,
          lastChangedSchemeUser: null
        }));
      });
    });

    // #1842: renaming did not check what creating and copying refuse
    describe('with a new key', () => {
      beforeEach(() => {
        unitsRepository.findOne.mockResolvedValue({ id: 1, key: 'OLD', workspaceId: 7 } as Unit);
      });

      // compared in the database, in any spelling, with every other unit of the workspace (#2335)
      it('refuses a key another unit of the workspace carries', async () => {
        unitsRepository.exists.mockResolvedValue(true);

        await expect(service.patchUnit(1, { id: 1, key: 'm1_001' } as UnitPropertiesDto, 'user'))
          .rejects.toBeInstanceOf(UnitKeyExistsException);
        expect(unitsRepository.exists).toHaveBeenCalledWith({
          where: { workspaceId: 7, key: anySpelling('m1_001'), id: Not(1) }
        });
        expect(unitsRepository.save).not.toHaveBeenCalled();
      });

      it('refuses a key the index refuses (#2335)', async () => {
        unitsRepository.save.mockRejectedValue(takenKeyError());

        await expect(service.patchUnit(1, { id: 1, key: 'M1_001' } as UnitPropertiesDto, 'user'))
          .rejects.toBeInstanceOf(UnitKeyExistsException);
        expect(unitsRepository.save).toHaveBeenCalled();
      });

      it.each(['M1_002', 'M1_002_ABCDEFGHIJKLM'])('takes %p, which no other unit carries', async key => {
        await service.patchUnit(1, { id: 1, key } as UnitPropertiesDto, 'user');

        expect(unitsRepository.save).toHaveBeenCalledWith(expect.objectContaining({ key }));
      });

      // #2120: the database refused it, and the user saw a server problem
      it('refuses a key longer than the 20 characters of its column', async () => {
        await expect(service.patchUnit(1, { id: 1, key: 'M1_002_ABCDEFGHIJKLMN' } as UnitPropertiesDto, 'user'))
          .rejects.toBeInstanceOf(BadRequestException);
        expect(unitsRepository.save).not.toHaveBeenCalled();
      });

      // #2127: the properties refuse an emptied key, and creating refuses a unit without one (#2095)
      it.each(['', '   '])('refuses the empty key %p', async key => {
        await expect(service.patchUnit(1, { id: 1, key } as UnitPropertiesDto, 'user'))
          .rejects.toBeInstanceOf(BadRequestException);
        expect(unitsRepository.save).not.toHaveBeenCalled();
      });

      it('lets a unit keep or recase its own key', async () => {
        await service.patchUnit(1, { id: 1, key: 'old' } as UnitPropertiesDto, 'user');

        expect(unitsRepository.save).toHaveBeenCalledWith(expect.objectContaining({ key: 'old' }));
      });

      it('does not look at the other keys when the key is sent unchanged', async () => {
        await service.patchUnit(1, { id: 1, key: 'OLD', name: 'n' } as UnitPropertiesDto, 'user');

        expect(unitsRepository.exists).not.toHaveBeenCalled();
        expect(unitsRepository.save).toHaveBeenCalled();
      });
    });

    // #2131: the columns refused these with a server problem
    describe('with values that do not fit the columns', () => {
      beforeEach(() => {
        unitsRepository.findOne.mockResolvedValue({ id: 1, key: 'OLD', workspaceId: 7 } as Unit);
      });

      it.each([
        ['a name of 101 characters', { name: 'N'.repeat(101) }],
        ['a group of 51 characters', { groupName: 'G'.repeat(51) }],
        ['no key', { key: null }]
      ])('refuses %s', async (_, data) => {
        await expect(service.patchUnit(1, { id: 1, ...data } as unknown as UnitPropertiesDto, 'user'))
          .rejects.toBeInstanceOf(BadRequestException);
        expect(unitsRepository.save).not.toHaveBeenCalled();
      });

      it('takes a name of 100 and a group of 50 characters', async () => {
        const data = { id: 1, name: 'N'.repeat(100), groupName: 'G'.repeat(50) };
        await service.patchUnit(1, data as UnitPropertiesDto, 'user');

        expect(unitsRepository.save).toHaveBeenCalledWith(expect.objectContaining({
          name: data.name, groupName: data.groupName
        }));
      });
    });
  });

  // Each transaction runs on the repositories of the test, as the database runs it on one connection.
  let richNotesRepository: DeepMocked<Repository<UnitRichNote>>;
  let unitLocksRepository: DeepMocked<Repository<UnitLock>>;
  const givenTransactions = (): EntityManager => {
    const manager = createMock<EntityManager>();
    richNotesRepository = createMock<Repository<UnitRichNote>>();
    richNotesRepository.find.mockResolvedValue([]);
    unitLocksRepository = createMock<Repository<UnitLock>>();
    const repositoryOf = (entity: unknown) => {
      if (entity === UnitDropBoxHistory) return unitDropBoxHistoryRepository;
      if (entity === UnitLock) return unitLocksRepository;
      return entity === UnitRichNote ? richNotesRepository : unitsRepository;
    };
    manager.getRepository.mockImplementation(repositoryOf as unknown as EntityManager['getRepository']);
    Object.defineProperty(unitsRepository, 'manager', {
      value: { transaction: jest.fn((work: (transaction: EntityManager) => Promise<unknown>) => work(manager)) },
      configurable: true
    });
    return manager;
  };

  // How many units are worked on at the same time: each read of a unit takes a turn of the event loop.
  const atOnce = { now: 0, most: 0 };
  const slowly = async <T>(value: T): Promise<T> => {
    atOnce.now += 1;
    atOnce.most = Math.max(atOnce.most, atOnce.now);
    await new Promise(resolve => { setImmediate(resolve); });
    atOnce.now -= 1;
    return value;
  };
  const tenUnits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  beforeEach(() => {
    atOnce.now = 0;
    atOnce.most = 0;
  });

  describe('patchDropBoxHistory', () => {
    it('should move the units into the drop box and record the submission', async () => {
      givenTransactions();
      unitsRepository.find.mockResolvedValue([{ id: 1, key: 'k' } as Unit]);
      unitsRepository.findOne.mockResolvedValue({ id: 1, key: 'k' } as Unit);
      workspaceRepository.findOne.mockResolvedValue({ id: 2, groupId: 10 } as Workspace);

      await service.patchDropBoxHistory([1], 2, 1, { id: 1 } as User, 'session-1');

      expect(unitDropBoxHistoryRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          unitId: 1, sourceWorkspaceId: 1, targetWorkspaceId: 2, returned: false
        }),
        ['unitId', 'sourceWorkspaceId', 'targetWorkspaceId']
      );
      expect(unitsRepository.update).toHaveBeenCalledWith(1, { workspaceId: 2, groupName: '' });
    });
  });

  describe('patchWorkspace', () => {
    // Unit n under key Kn, workspace 1 in group 10, workspace 2 in the group given.
    const given = ({ unitInTarget = false, targetGroupId = 10, keyOf = (id: number) => `K${id}` } = {}) => {
      const manager = givenTransactions();
      unitsRepository.exists.mockResolvedValue(unitInTarget);
      // the keys of the units, read for all of them before they are moved (#2335)
      unitsRepository.find.mockResolvedValue(tenUnits.map(id => ({ id, key: keyOf(id) }) as Unit));
      unitsRepository.findOne.mockImplementation(async ({ where }) => {
        const { id } = where as { id?: number };
        return slowly({ id, key: keyOf(id) } as Unit);
      });
      workspaceRepository.findOne.mockImplementation(async ({ where }) => (
        (where as { id: number }).id === 2 ?
          { id: 2, groupId: targetGroupId, settings: {} } as Workspace :
          { id: 1, groupId: 10 } as Workspace
      ));
      return manager;
    };

    // #2388: an incomplete move was reported as an incomplete submission
    it.each<[MoveAction, string]>([
      ['moveTo', 'unit-patch-workspace'],
      ['submit', 'unit-submit']
    ])('should name the report on %s by its action', async (action, source) => {
      given({ unitInTarget: true });

      const report = await service.patchWorkspace([1], 2, { id: 1 } as User, 1, action, 'session-1');

      expect(report.source).toBe(source);
    });

    // #2384: the session editing it would save into a unit gone from its workspace
    it('should leave out a unit another session is editing, and name it', async () => {
      const manager = given({});
      unitLockService.lockedByOthers.mockImplementation(async ids => (ids.includes(2) ? [lockOf(2)] : []));

      const report = await service.patchWorkspace([1, 2], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      // within the transaction of the move: a connection of its own could leave the pool waiting for itself.
      // Read from the calls, as a mock of createMock compares wrongly in toHaveBeenCalledWith, either way round.
      const calls = unitLockService.lockedByOthers.mock.calls;
      expect(calls.map(([ids, session]) => [ids, session])).toContainEqual([[2], 'session-1']);
      calls.forEach(([, , used]) => expect(used).toBe(manager));
      expect(report.messages).toEqual([{ objectKey: 'K2', messageKey: 'unit-patch.locked' }]);
      expect(unitsRepository.update).toHaveBeenCalledTimes(1);
      expect(unitsRepository.update).toHaveBeenCalledWith(1, expect.objectContaining({ workspaceId: 2 }));
    });

    // #2384: the locks were asked for once before all the units, and a lock taken while the units were
    // moved went with its unit: its holder lost what they had not saved
    it('should leave out a unit whose lock another session took after the move began', async () => {
      given({});
      let moving = false;
      unitsRepository.findOne.mockImplementation(async ({ where }) => {
        const { id } = where as { id: number };
        moving = true;
        return slowly({ id, key: `K${id}` } as Unit);
      });
      unitLockService.lockedByOthers.mockImplementation(async ids => (moving && ids.includes(2) ? [lockOf(2)] : []));

      const report = await service.patchWorkspace([1, 2], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'K2', messageKey: 'unit-patch.locked' }]);
      expect(unitsRepository.update).not.toHaveBeenCalledWith(2, expect.anything());
      // held until the move is written: a session taking the lock meanwhile waits for it
      expect(unitsRepository.findOne).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 2 }, lock: { mode: 'pessimistic_write' }
      }));
    });

    // #2384: a lock left with the unit would let its holder save into the other workspace
    it('should give back the lock of a unit it moves', async () => {
      given({});

      await service.patchWorkspace([1], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(unitLocksRepository.delete).toHaveBeenCalledWith({ unitId: 1 });
    });

    it('should refuse a unit whose key the target already carries', async () => {
      given({ unitInTarget: true });

      const report = await service.patchWorkspace([1], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'K1', messageKey: 'unit-patch.duplicate-unit-id' }]);
      expect(unitsRepository.exists).toHaveBeenCalledWith({ where: { workspaceId: 2, key: anySpelling('K1') } });
      expect(unitsRepository.update).not.toHaveBeenCalled();
    });

    // #2335: both found the key free in the target, and both were moved
    it('should refuse a unit whose key an earlier one of the request has taken, in any spelling', async () => {
      given({ keyOf: id => (id === 1 ? 'M1' : 'm1') });
      // the target has the key once the first is moved, and only then
      let moved = false;
      unitsRepository.update.mockImplementation(async () => {
        moved = true;
        return undefined;
      });
      unitsRepository.exists.mockImplementation(async () => moved);

      const report = await service.patchWorkspace([1, 2], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'm1', messageKey: 'unit-patch.duplicate-unit-id' }]);
      expect(unitsRepository.update).toHaveBeenCalledTimes(1);
    });

    // #2335: the key stayed claimed by the first, and the second was reported as there already
    it('should move the second of two units with the same key when moving the first fails', async () => {
      given({ keyOf: id => (id === 1 ? 'M1' : 'm1') });
      unitsRepository.update.mockImplementation(async id => {
        if (id === 1) throw new QueryFailedError('UPDATE', [], new Error('lost'));
        return undefined;
      });
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      const report = await service.patchWorkspace([1, 2], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'M1', messageKey: 'unit-patch.save-error' }]);
      expect(unitsRepository.update).toHaveBeenCalledWith(2, { workspaceId: 2, groupName: '' });
    });

    // #2335: written into the target by another request between the check and the move
    it('should report a unit the key index refuses as there already', async () => {
      given();
      unitsRepository.update.mockRejectedValue(takenKeyError());

      const report = await service.patchWorkspace([1], 2, { id: 1 } as User, 1, 'submit', 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'K1', messageKey: 'unit-patch.duplicate-unit-id' }]);
      expect(unitsRepository.update).toHaveBeenCalled();
    });

    // The states are defined per group; a moved unit is no longer in any submission.
    it.each([
      ['reset the state of a unit moved into another group', 20, { state: '0' }],
      ['leave the state of a unit moved within its group alone', 10, {}]
    ])('should %s', async (_, targetGroupId, state) => {
      given({ targetGroupId });

      await service.patchWorkspace([1], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(unitsRepository.update).toHaveBeenCalledWith(1, { workspaceId: 2, groupName: '', ...state });
      expect(unitDropBoxHistoryRepository.delete).toHaveBeenCalledWith({ unitId: 1 });
    });

    // #2359: the notes stood under "unassigned" in the other group, with nothing to say what their tag had been
    it('should give the notes of a unit moved into another group the names of the tags it does not know', async () => {
      given({ targetGroupId: 20 });
      const tags = (groupId: number) => (groupId === 10 ?
        [{ id: 'own', label: [{ lang: 'de', value: 'Own tag' }] }] as UnitRichNoteTagDto[] : []);
      settingService.findUnitRichNoteTags.mockImplementation(async groupId => tags(groupId));
      richNotesRepository.find.mockResolvedValue([{ id: 5, tagId: 'own', tagLabel: null }] as UnitRichNote[]);

      await service.patchWorkspace([1], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(richNotesRepository.update).toHaveBeenCalledWith({ id: In([5]) }, { tagLabel: 'Own tag' });
    });

    // #2334: all units at once took every connection of the pool
    it('should move at most four units at the same time', async () => {
      given();

      await service.patchWorkspace(tenUnits, 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(atOnce.most).toBe(4);
      expect(unitsRepository.update).toHaveBeenCalledTimes(10);
    });

    // #2334: every unit read the target, and on moving the source as well
    it('should read the workspaces once for all units', async () => {
      given();

      await service.patchWorkspace(tenUnits, 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(workspaceRepository.findOne).toHaveBeenCalledTimes(2);
    });

    // #2334: the history was written on its own, before the unit, and stayed when moving it failed
    it('should write the metadata within the transaction of the unit', async () => {
      const manager = given();

      await service.patchWorkspace([1], 2, { id: 1 } as User, 1, 'submit', 'session-1');

      expect(unitMetadataService.patchMetadataCurrentProfile).toHaveBeenCalledWith([1], undefined, undefined, manager);
    });

    // #2334: the first failure answered the request while the other units were still being moved
    it('should name a unit that fails in the report, after all units have had their turn', async () => {
      given();
      unitsRepository.update.mockImplementation(async id => {
        if (id === 3) throw new QueryFailedError('UPDATE', [], new Error('lost'));
        return undefined;
      });
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      const report = await service.patchWorkspace(tenUnits, 2, { id: 1 } as User, 1, 'submit', 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'K3', messageKey: 'unit-patch.save-error' }]);
      expect(unitsRepository.update).toHaveBeenCalledTimes(10);
    });

    it('should report in the order of the units, also when an earlier one finishes last', async () => {
      given({ unitInTarget: true });
      const units = unitsRepository.findOne.getMockImplementation();
      unitsRepository.findOne.mockImplementation(async options => {
        const { id } = options.where as { id?: number };
        if (id === 1) await new Promise(resolve => { setTimeout(resolve, 20); });
        return units(options);
      });

      const report = await service.patchWorkspace([1, 2, 3], 2, { id: 1 } as User, 1, 'moveTo', 'session-1');

      expect(report.messages.map(message => message.objectKey)).toEqual(['K1', 'K2', 'K3']);
    });
  });

  describe('patchReturnDropBoxHistory', () => {
    // Workspaces 5 and 9 in group 1, workspace 7 in group 2; unit 1 was submitted from 5 to 9, unit 2 never.
    beforeEach(() => {
      givenTransactions();
      // no unit of the same key in the source
      unitsRepository.findOne.mockImplementation(async ({ where }) => {
        const { id } = where as { id?: number };
        return slowly({ id, key: id === 2 ? 'NEVER' : `SUBMITTED${id}` } as Unit);
      });
      unitDropBoxHistoryRepository.findOne.mockImplementation(async ({ where }) => {
        const { unitId } = where as { unitId: number };
        return unitId === 2 ? null : { unitId, sourceWorkspaceId: 5, targetWorkspaceId: 9 } as UnitDropBoxHistory;
      });
      const groups: Record<number, number> = { 5: 1, 9: 1, 7: 2 };
      workspaceRepository.findOne.mockImplementation(async ({ where }) => {
        const { id } = where as { id: number };
        return groups[id] ? { id, groupId: groups[id], settings: {} } as Workspace : null;
      });
    });

    it('should leave out a unit another session is editing, and name it (#2384)', async () => {
      unitLockService.lockedByOthers.mockResolvedValue([lockOf(1)]);
      unitsRepository.findOne.mockResolvedValue({ key: 'R1' } as Unit);

      const report = await service.patchReturnDropBoxHistory([1], 9, 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'R1', messageKey: 'unit-patch.locked' }]);
      expect(unitsRepository.update).not.toHaveBeenCalled();
    });

    it('should return a submitted unit to where it came from', async () => {
      const report = await service.patchReturnDropBoxHistory([1], 9, 'session-1');

      expect(report.messages).toEqual([]);
      expect(unitsRepository.update).toHaveBeenCalledWith(1, { workspaceId: 5, groupName: '' });
      expect(unitDropBoxHistoryRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          unitId: 1, sourceWorkspaceId: 5, targetWorkspaceId: 9, returned: true
        }),
        ['unitId', 'sourceWorkspaceId', 'targetWorkspaceId']
      );
    });

    // #1793: a unit created in the drop box, or moved into it, has no submission to undo
    it('should report a unit that was never submitted, and return the others', async () => {
      const report = await service.patchReturnDropBoxHistory([1, 2], 9, 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'NEVER', messageKey: 'unit-patch.not-submitted' }]);
      expect(unitsRepository.update).toHaveBeenCalledTimes(1);
      expect(unitsRepository.update).toHaveBeenCalledWith(1, { workspaceId: 5, groupName: '' });
      expect(unitDropBoxHistoryRepository.upsert).toHaveBeenCalledTimes(1);
    });

    // #2027: the workspace it came from has been moved into another group since
    it('should report a unit submitted from a workspace of another group, and leave it in the drop box', async () => {
      unitDropBoxHistoryRepository.findOne.mockResolvedValue(
        createMock<UnitDropBoxHistory>({ unitId: 1, sourceWorkspaceId: 7, targetWorkspaceId: 9 })
      );

      const report = await service.patchReturnDropBoxHistory([1], 9, 'session-1');

      expect(report.messages).toEqual([{ objectKey: 'SUBMITTED1', messageKey: 'unit-patch.other-group' }]);
      expect(unitsRepository.update).not.toHaveBeenCalled();
      expect(unitDropBoxHistoryRepository.upsert).not.toHaveBeenCalled();
    });

    // A workspace set as its own drop box before #1805 is in its own group, not in another one
    it('should not report a submission within the same workspace as one from another group', async () => {
      unitDropBoxHistoryRepository.findOne.mockResolvedValue(
        createMock<UnitDropBoxHistory>({ unitId: 1, sourceWorkspaceId: 9, targetWorkspaceId: 9 })
      );

      const report = await service.patchReturnDropBoxHistory([1], 9, 'session-1');

      expect(report.messages).not.toContainEqual(expect.objectContaining({ messageKey: 'unit-patch.other-group' }));
    });

    // #1806: an older, already returned submission from another workspace must not decide the target
    it('should look for the latest submission not yet returned', async () => {
      await service.patchReturnDropBoxHistory([1], 9, 'session-1');

      expect(unitDropBoxHistoryRepository.findOne).toHaveBeenCalledWith({
        where: { unitId: 1, targetWorkspaceId: 9, returned: false },
        order: { changedAt: 'DESC' }
      });
    });

    // #2334: every unit read both workspaces, and the one it returned to once more
    it('should return at most four units at the same time, reading each workspace once', async () => {
      const units = [1, 3, 4, 5, 6, 7, 8, 9, 10, 11];

      await service.patchReturnDropBoxHistory(units, 9, 'session-1');

      expect(atOnce.most).toBe(4);
      expect(unitsRepository.update).toHaveBeenCalledTimes(10);
      expect(workspaceRepository.findOne).toHaveBeenCalledTimes(2);
    });
  });

  describe('copy', () => {
    // the keys of the units, read for all of them before they are copied (#2335)
    const givenKeys = (keyOf: (id: number) => string) => {
      unitsRepository.find.mockResolvedValue(tenUnits.map(id => ({ id, key: keyOf(id) }) as Unit));
    };
    // Unit n under key Kn; no unit of the key in the target yet.
    const givenSources = (keyOf = (id: number) => `K${id}`) => {
      givenKeys(keyOf);
      unitsRepository.findOne.mockImplementation(async ({ where }) => {
        const { id } = where as { id?: number };
        return slowly({
          id, key: keyOf(id), scheme: '{"variableCodings": []}', variables: []
        } as unknown as Unit);
      });
      let nextId = 100;
      unitsRepository.create.mockImplementation((dto: Partial<Unit>) => {
        nextId += 1;
        return { ...dto, id: nextId } as Unit;
      });
      workspaceUserRepository.find.mockResolvedValue([]);
      usersRepository.findOne.mockResolvedValue({ firstName: 'F', lastName: 'L', name: 'N' } as User);
      unitMetadataService.getMetadataOfUnit.mockResolvedValue({ profiles: [], items: [] });
      unitDefinitionService.findOnesDefinition.mockResolvedValue({ definition: 'xml' } as UnitDefinitionDto);
    };

    it('should copy units', async () => {
      givenSources();

      await service.copy([1], 2, { id: 1, name: 'u' } as User, false);

      expect(unitsRepository.create).toHaveBeenCalled();
      expect(unitDefinitionService.findOnesDefinition).toHaveBeenCalledWith(1);
      expect(unitDefinitionService.patchDefinition)
        .toHaveBeenCalledWith(101, { definition: 'xml' }, undefined, null);
      expect(unitMetadataService.copyItemsWithMetadata).toHaveBeenCalledWith(101, { profiles: [], items: [] });
    });

    it('should not copy uuid to the new unit', async () => {
      givenSources();
      const capturedCreateArg: Partial<Unit> = {};
      const create = unitsRepository.create.getMockImplementation();
      unitsRepository.create.mockImplementation((dto: Partial<Unit>) => {
        Object.assign(capturedCreateArg, dto);
        return create(dto);
      });

      await service.copy([1], 2, { id: 1, name: 'u' } as User, false);

      expect(capturedCreateArg.uuid).toBeUndefined();
    });

    it('should report a unit whose key the target already carries', async () => {
      givenKeys(() => 'K');
      unitsRepository.findOne.mockResolvedValue({ id: 1, key: 'K' } as Unit);
      unitsRepository.exists.mockResolvedValue(true);

      const report = await service.copy([1], 2, { id: 1 } as User, false);

      expect(report.messages).toEqual([{ objectKey: 'K', messageKey: 'unit-patch.duplicate-unit-id' }]);
      expect(unitsRepository.create).not.toHaveBeenCalled();
    });

    // #2334: all units at once took every connection of the pool
    it('should copy at most four units at the same time', async () => {
      givenSources();

      await service.copy(tenUnits, 2, { id: 1 } as User, false);

      expect(atOnce.most).toBe(4);
      expect(unitsRepository.create).toHaveBeenCalledTimes(10);
    });

    // #2334: the first failure answered the request while the other units were still being copied
    it('should name a copy that fails in the report, and copy the others', async () => {
      givenSources();
      unitDefinitionService.findOnesDefinition.mockImplementation(async unitId => {
        if (unitId === 3) throw new QueryFailedError('SELECT', [], new Error('lost'));
        return { definition: 'xml' } as UnitDefinitionDto;
      });
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      const report = await service.copy(tenUnits, 2, { id: 1 } as User, false);

      expect(report.messages).toEqual([{ objectKey: 'K3', messageKey: 'unit-patch.save-error' }]);
      expect(unitDefinitionService.patchDefinition).toHaveBeenCalledTimes(9);
    });

    // #2335: of two units with the same key, whichever was read first was copied
    it('should copy the first of two units with the same key in the selection, though it is read last', async () => {
      givenSources(id => (id === 1 ? 'M1' : 'm1'));
      const read = unitsRepository.findOne.getMockImplementation();
      unitsRepository.findOne.mockImplementation(async options => {
        if ((options.where as { id?: number }).id === 1) await slowly(null);
        return read(options);
      });
      let copied = false;
      unitsRepository.save.mockImplementation(async unit => {
        copied = true;
        return unit as Unit;
      });
      unitsRepository.exists.mockImplementation(async () => copied);

      const report = await service.copy([1, 2], 2, { id: 1 } as User, false);

      expect(report.messages).toEqual([{ objectKey: 'm1', messageKey: 'unit-patch.duplicate-unit-id' }]);
      expect(unitDefinitionService.findOnesDefinition).toHaveBeenCalledTimes(1);
      expect(unitDefinitionService.findOnesDefinition).toHaveBeenCalledWith(1);
    });

    // #2335: the key stayed claimed by the failed copy, and the second unit was reported as there already
    it('should copy the second of two units with the same key when the copy of the first fails', async () => {
      givenSources(id => (id === 1 ? 'M1' : 'm1'));
      unitDefinitionService.findOnesDefinition.mockImplementation(async unitId => {
        if (unitId === 1) throw new QueryFailedError('SELECT', [], new Error('lost'));
        return { definition: 'xml' } as UnitDefinitionDto;
      });
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      const report = await service.copy([1, 2], 2, { id: 1 } as User, false);

      expect(report.messages).toEqual([{ objectKey: 'M1', messageKey: 'unit-patch.save-error' }]);
      expect(unitDefinitionService.patchDefinition).toHaveBeenCalledTimes(1);
    });
  });

  describe('ensureUuid', () => {
    const setupTransaction = (unit: Unit | null) => {
      const mockManager = createMock<EntityManager>();
      mockManager.findOne.mockResolvedValue(unit);
      const transaction = jest.fn().mockImplementation(
        (cb: (manager: EntityManager) => Promise<string>) => cb(mockManager)
      );
      Object.defineProperty(unitsRepository, 'manager', {
        value: { transaction },
        configurable: true
      });
      return mockManager;
    };

    it('should return existing uuid without saving', async () => {
      const mockManager = setupTransaction({ id: 1, uuid: 'existing-uuid' } as Unit);

      const result = await service.ensureUuid(1);

      expect(result).toBe('existing-uuid');
      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('should generate, persist and return uuid when none exists', async () => {
      const mockManager = setupTransaction({ id: 1, uuid: null } as Unit);
      mockManager.save.mockResolvedValue({ id: 1 } as Unit);

      const result = await service.ensureUuid(1);

      expect(result).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
      expect(mockManager.save).toHaveBeenCalled();
    });

    it('should throw UnitNotFoundException when unit does not exist', async () => {
      setupTransaction(null);

      await expect(service.ensureUuid(999)).rejects.toThrow(UnitNotFoundException);
    });
  });

  describe('adoptUuidIfFree', () => {
    it('should adopt the uuid when no other unit holds it', async () => {
      (unitsRepository.findOne as jest.Mock).mockResolvedValue(null);

      await service.adoptUuidIfFree(1, 'imported-uuid');

      expect(unitsRepository.update).toHaveBeenCalledWith(1, { uuid: 'imported-uuid' });
    });

    it('should keep none when another unit already holds the uuid', async () => {
      (unitsRepository.findOne as jest.Mock).mockResolvedValue({ id: 2 } as Unit);

      await service.adoptUuidIfFree(1, 'taken-uuid');

      expect(unitsRepository.update).not.toHaveBeenCalled();
    });

    it('should silently swallow a unique constraint violation from a concurrent import', async () => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      (unitsRepository.findOne as jest.Mock).mockResolvedValue(null);
      (unitsRepository.update as jest.Mock).mockRejectedValue(
        new QueryFailedError('UPDATE', [], Object.assign(new Error('duplicate key'), { code: '23505' }))
      );

      await expect(service.adoptUuidIfFree(1, 'raced-uuid')).resolves.toBeUndefined();

      expect(warnSpy).not.toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it('should warn about other update failures instead of hiding them', async () => {
      const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      (unitsRepository.findOne as jest.Mock).mockResolvedValue(null);
      (unitsRepository.update as jest.Mock).mockRejectedValue(new Error('connection lost'));

      await expect(service.adoptUuidIfFree(1, 'imported-uuid')).resolves.toBeUndefined();

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('connection lost'));
      warnSpy.mockRestore();
    });
  });

  describe('removeAll', () => {
    // the units of the route come in the body since #2333, and an empty list passes its guard
    it('should delete nothing for an empty list', async () => {
      const report = await service.removeAll([], 'session-1');

      expect(unitsRepository.delete).not.toHaveBeenCalled();
      expect(report.messages).toEqual([]);
    });

    // #2384: the session editing it would save into a unit that has gone
    it('should leave out the units another session is editing, and name them', async () => {
      const manager = givenTransactions();
      unitLockService.lockedByOthers.mockResolvedValue([lockOf(2)]);
      unitsRepository.findOne.mockResolvedValue({ key: 'K2' } as Unit);

      const report = await service.removeAll([1, 2, 3], 'session-1');

      const [ids, session, used] = unitLockService.lockedByOthers.mock.calls[0];
      expect([ids, session]).toEqual([[1, 2, 3], 'session-1']);
      expect(used).toBe(manager);
      expect(unitsRepository.delete).toHaveBeenCalledWith([1, 3]);
      expect(report).toEqual({
        source: 'unit-delete', messages: [{ objectKey: 'K2', messageKey: 'unit-patch.locked' }]
      });
    });

    // #2384: a lock taken between the question and the delete went with its unit, and with it what its
    // holder had not saved. Held first, the units keep a session that takes a lock waiting until they are gone.
    it('should ask who edits the units only once it holds them', async () => {
      givenTransactions();

      await service.removeAll([1, 2], 'session-1');

      expect(unitsRepository.find).toHaveBeenCalledWith(expect.objectContaining({
        lock: { mode: 'pessimistic_write' }
      }));
      expect(unitsRepository.find.mock.invocationCallOrder[0])
        .toBeLessThan(unitLockService.lockedByOthers.mock.invocationCallOrder[0]);
    });
  });

  describe('patchUnitGroup', () => {
    let manager: EntityManager;

    beforeEach(() => {
      manager = givenTransactions();
    });

    // The ids come from the body unchecked, and the route's guard asks about the workspace alone:
    // only the workspace in both conditions keeps the units of other workspaces out of reach (#1957).
    it('should limit both updates to the workspace of the path', async () => {
      await service.patchUnitGroup(3, 'Gruppe', [1, 2], 'session-1');

      expect(unitsRepository.update).toHaveBeenCalledWith(
        { workspaceId: 3, groupName: 'Gruppe', id: Not(In([1, 2])) },
        { groupName: '' }
      );
      expect(unitsRepository.update).toHaveBeenCalledWith(
        { workspaceId: 3, id: In([1, 2]) },
        { groupName: 'Gruppe' }
      );
    });

    // #2384: the session editing it would save its own group over the one given here
    it('should keep the group of a unit another session is editing, joining and leaving alike', async () => {
      unitLockService.listForWorkspace.mockResolvedValue([lockOf(2), { ...lockOf(4), ownSession: true }]);
      unitsRepository.find.mockResolvedValue([]);

      await service.patchUnitGroup(3, 'Gruppe', [1, 2], 'session-1');

      const [workspaceId, session, used] = unitLockService.listForWorkspace.mock.calls[0];
      expect([workspaceId, session]).toEqual([3, 'session-1']);
      expect(used).toBe(manager);
      // held first, the units keep a session that takes a lock waiting until the groups are written
      expect(unitsRepository.find).toHaveBeenCalledWith(expect.objectContaining({
        where: { workspaceId: 3 }, lock: { mode: 'pessimistic_write' }
      }));
      expect(unitsRepository.find.mock.invocationCallOrder[0])
        .toBeLessThan(unitLockService.listForWorkspace.mock.invocationCallOrder[0]);
      expect(unitsRepository.update).toHaveBeenCalledWith(
        { workspaceId: 3, groupName: 'Gruppe', id: Not(In([1, 2, 2])) },
        { groupName: '' }
      );
      expect(unitsRepository.update).toHaveBeenCalledWith(
        { workspaceId: 3, id: In([1]) },
        { groupName: 'Gruppe' }
      );
    });

    // #2384: the dialog said the group was saved, and the unit was missing from it after the next load
    it('should name the units another session is editing that keep their group otherwise than asked', async () => {
      unitLockService.listForWorkspace.mockResolvedValue([lockOf(2), lockOf(5), lockOf(6)]);
      unitsRepository.find.mockResolvedValue([
        { id: 2, key: 'U2', groupName: '' } as Unit, // asked to join
        { id: 5, key: 'U5', groupName: 'Gruppe' } as Unit, // asked to leave
        { id: 6, key: 'U6', groupName: '' } as Unit // not in the group, and not asked to join
      ]);

      const report = await service.patchUnitGroup(3, 'Gruppe', [1, 2], 'session-1');

      expect(report).toEqual({
        source: 'unit-group',
        messages: [
          { objectKey: 'U2', messageKey: 'unit-patch.locked' },
          { objectKey: 'U5', messageKey: 'unit-patch.locked' }
        ]
      });
    });

    // #2131: the column holds 50 characters, and the second update failed with a server problem
    it('should refuse a group of more than 50 characters before updating', async () => {
      await expect(service.patchUnitGroup(3, 'G'.repeat(51), [1, 2], 'session-1'))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(unitsRepository.update).not.toHaveBeenCalled();
    });
  });
});
