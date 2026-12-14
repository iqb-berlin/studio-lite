import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  EntityManager, In, Repository, UpdateResult
} from 'typeorm';
import {
  CodingReportDto, CreateWorkspaceDto, UsersWorkspaceInListDto,
  WorkspaceSettingsDto, RenameGroupNameDto, UnitRichNoteTagDto, UserWorkspaceAccessDto
} from '@studio-lite-lib/api-dto';
// `unstable_mockModule` is missing from the global `jest` object's type (see users.service.spec.ts).
import { jest as jestEsm } from '@jest/globals';
import type { WorkspaceService } from './workspace.service';
import { CodingReportClass } from '../classes/coding-report.class';
import Workspace from '../entities/workspace.entity';
import WorkspaceUser from '../entities/workspace-user.entity';
import WorkspaceGroup from '../entities/workspace-group.entity';
import WorkspaceGroupAdmin from '../entities/workspace-group-admin.entity';
import Unit from '../entities/unit.entity';
import { WorkspaceUserService } from './workspace-user.service';
import { UsersService } from './users.service';
import { UnitForCoding, UnitService } from './unit.service';
import { UnitMetadataService } from './unit-metadata.service';
import { UnitUserService } from './unit-user.service';
import { AdminWorkspaceNotFoundException } from '../exceptions/admin-workspace-not-found.exception';
import { GroupAdminUnprocessableWorkspaceException } from '../exceptions/group-admin-unprocessable-workspace.exception';
import { SettingService } from './setting.service';
import UnitRichNote from '../entities/unit-rich-note.entity';

// Which locks go is the util's own test; here only that the service asks it, and for which workspaces.
jestEsm.unstable_mockModule('../utils/locks-without-write-access', () => ({
  removeLocksWithoutWriteAccess: jest.fn()
}));

const { removeLocksWithoutWriteAccess } = await import('../utils/locks-without-write-access');
const { WorkspaceService: WorkspaceServiceClass } = await import('./workspace.service');

describe('WorkspaceService', () => {
  let service: WorkspaceService;
  let workspaceRepository: Repository<Workspace>;
  let workspaceUsersRepository: Repository<WorkspaceUser>;
  let workspaceGroupRepository: Repository<WorkspaceGroup>;
  let workspaceGroupAdminRepository: Repository<WorkspaceGroupAdmin>;
  let unitsRepository: Repository<Unit>;
  let workspaceUserService: WorkspaceUserService;
  let usersService: UsersService;
  let unitService: UnitService;
  let unitMetadataService: UnitMetadataService;
  let unitUserService: UnitUserService;
  let settingService: DeepMocked<SettingService>;

  beforeEach(async () => {
    workspaceRepository = createMock<Repository<Workspace>>();
    workspaceUsersRepository = createMock<Repository<WorkspaceUser>>();
    workspaceGroupRepository = createMock<Repository<WorkspaceGroup>>();
    workspaceGroupAdminRepository = createMock<Repository<WorkspaceGroupAdmin>>();
    unitsRepository = createMock<Repository<Unit>>();
    workspaceUserService = createMock<WorkspaceUserService>();
    usersService = createMock<UsersService>();
    unitService = createMock<UnitService>();
    unitMetadataService = createMock<UnitMetadataService>();
    unitUserService = createMock<UnitUserService>();
    settingService = createMock<SettingService>();
    settingService.findUnitRichNoteTags.mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspaceServiceClass,
        { provide: getRepositoryToken(Workspace), useValue: workspaceRepository },
        { provide: getRepositoryToken(WorkspaceUser), useValue: workspaceUsersRepository },
        { provide: getRepositoryToken(WorkspaceGroup), useValue: workspaceGroupRepository },
        { provide: getRepositoryToken(WorkspaceGroupAdmin), useValue: workspaceGroupAdminRepository },
        { provide: getRepositoryToken(Unit), useValue: unitsRepository },
        { provide: WorkspaceUserService, useValue: workspaceUserService },
        { provide: UsersService, useValue: usersService },
        { provide: UnitService, useValue: unitService },
        { provide: UnitMetadataService, useValue: unitMetadataService },
        { provide: UnitUserService, useValue: unitUserService },
        { provide: SettingService, useValue: settingService }
      ]
    }).compile();

    service = module.get<WorkspaceService>(WorkspaceServiceClass);
    workspaceRepository = module.get<Repository<Workspace>>(getRepositoryToken(Workspace));
    workspaceUsersRepository = module.get<Repository<WorkspaceUser>>(getRepositoryToken(WorkspaceUser));
    workspaceGroupRepository = module.get<Repository<WorkspaceGroup>>(getRepositoryToken(WorkspaceGroup));
    workspaceGroupAdminRepository = module
      .get<Repository<WorkspaceGroupAdmin>>(getRepositoryToken(WorkspaceGroupAdmin));
    unitsRepository = module.get<Repository<Unit>>(getRepositoryToken(Unit));
    workspaceUserService = module.get<WorkspaceUserService>(WorkspaceUserService);
    usersService = module.get<UsersService>(UsersService);
    unitService = module.get<UnitService>(UnitService);
    unitMetadataService = module.get<UnitMetadataService>(UnitMetadataService);
    unitUserService = module.get<UnitUserService>(UnitUserService);
    (unitService.countByWorkspace as jest.Mock).mockResolvedValue(new Map());
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return workspaces for user', async () => {
      const userId = 1;
      const wsUser = [{ workspaceId: 1, accessLevel: 1 }];
      const workspaces = [{ id: 1, name: 'w1' }];

      (workspaceUsersRepository.find as jest.Mock).mockResolvedValueOnce(wsUser);
      (workspaceRepository.find as jest.Mock).mockResolvedValueOnce(workspaces);

      const result = await service.findAll(userId);
      expect(result).toHaveLength(1);
    });

    // The units were loaded in full to be counted, on every start of the studio (#2288).
    it('should have the units of the user\'s workspaces counted, and none for a workspace without', async () => {
      (workspaceUsersRepository.find as jest.Mock).mockResolvedValueOnce([
        { workspaceId: 1, accessLevel: 1 }, { workspaceId: 3, accessLevel: 2 }
      ]);
      (workspaceRepository.find as jest.Mock)
        .mockResolvedValueOnce([{ id: 1, name: 'a' }, { id: 2, name: 'b' }, { id: 3, name: 'c' }]);
      (unitService.countByWorkspace as jest.Mock).mockResolvedValue(new Map([[1, 5]]));

      const result = await service.findAll(9);

      expect(unitService.countByWorkspace).toHaveBeenCalledWith([1, 3]);
      expect(result.map(({ id, unitsCount }) => ({ id, unitsCount })))
        .toEqual([{ id: 1, unitsCount: 5 }, { id: 3, unitsCount: 0 }]);
    });
  });

  // A group admin used to get a person's workspaces in every group, names and access levels
  // included (#1650). The group is now the one in the path (#1216).
  describe('findAllInGroup', () => {
    it('should keep only the workspaces of the group', async () => {
      jest.spyOn(service, 'findAll').mockResolvedValue([
        { id: 1, groupId: 10 },
        { id: 2, groupId: 20 },
        { id: 3, groupId: 10 }
      ] as UsersWorkspaceInListDto[]);

      const result = await service.findAllInGroup(5, 10);

      expect(service.findAll).toHaveBeenCalledWith(5);
      expect(result.map(workspace => workspace.id)).toEqual([1, 3]);
    });
  });

  describe('setWorkspacesByUser', () => {
    // These rows are the user's access to the workspaces of the group (#1957).
    it('should replace the access of the user in the group by one row per workspace with its level', async () => {
      const deleteRows = workspaceUserService.deleteAllByWorkspaceGroup as jest.Mock;
      const saveRow = workspaceUsersRepository.save as jest.Mock;
      deleteRows.mockResolvedValue(null);
      (workspaceUsersRepository.create as jest.Mock).mockImplementation(row => row);

      await service.setWorkspacesByUser(7, 2, [{ id: 1, accessLevel: 1 }, { id: 4, accessLevel: 3 }]);

      // what the user has seen stays in the workspaces of the new list (#2290)
      expect(deleteRows).toHaveBeenCalledWith(2, 7, [1, 4]);
      // the old rows go first: deleted afterwards, they would take the new ones with them
      expect(deleteRows.mock.invocationCallOrder[0]).toBeLessThan(saveRow.mock.invocationCallOrder[0]);
      expect(saveRow).toHaveBeenCalledTimes(2);
      expect(saveRow).toHaveBeenCalledWith({ userId: 7, workspaceId: 1, accessLevel: 1 });
      expect(saveRow).toHaveBeenCalledWith({ userId: 7, workspaceId: 4, accessLevel: 3 });
      expect(unitUserService.addUnitUsers).toHaveBeenCalledWith([1, 4], [7]);
    });

    // #2384: in every workspace of the group, the user may have lost the right to write
    it('should have the locks of the group\'s workspaces checked, after the new access is saved', async () => {
      (workspaceRepository.find as jest.Mock).mockResolvedValue([{ id: 1 }, { id: 4 }, { id: 5 }]);

      await service.setWorkspacesByUser(7, 2, [{ id: 1, accessLevel: 1 }]);

      expect(workspaceRepository.find).toHaveBeenCalledWith({ where: { groupId: 2 }, select: { id: true } });
      const [usedManager, workspaceIds] = (removeLocksWithoutWriteAccess as jest.Mock).mock.calls[0];
      expect(usedManager).toBe(workspaceUsersRepository.manager);
      expect(workspaceIds).toEqual([1, 4, 5]);
      expect((removeLocksWithoutWriteAccess as jest.Mock).mock.invocationCallOrder[0])
        .toBeGreaterThan((workspaceUsersRepository.save as jest.Mock).mock.invocationCallOrder[0]);
    });

    // Stored as it came, a level off the ladder opened the workspace with a level nobody knows, and null
    // locked its user out (#2380). Refused before the delete, the user keeps the access they had.
    it('should refuse a level off the ladder and keep the access the user had', async () => {
      // as it arrives: the type holds nothing back at runtime
      const body: UserWorkspaceAccessDto[] =
        JSON.parse('[{ "id": 1, "accessLevel": 2 }, { "id": 4, "accessLevel": 99 }]');

      await expect(service.setWorkspacesByUser(7, 2, body)).rejects.toThrow(BadRequestException);

      expect(workspaceUserService.deleteAllByWorkspaceGroup).not.toHaveBeenCalled();
      expect(workspaceUsersRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAllGroupwise', () => {
    it('should return groupwise workspaces', async () => {
      const userId = 1;
      (usersService.getUserIsAdmin as jest.Mock).mockResolvedValue(true);
      (workspaceGroupRepository.find as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.find as jest.Mock).mockResolvedValue([]);
      (workspaceUsersRepository.find as jest.Mock).mockResolvedValue([]);

      const result = await service.findAllGroupwise(userId);
      expect(result).toBeDefined();
    });

    // The workspace report of the administration asks without a user (DownloadWorkspacesClass).
    it('should list every group with every workspace when asked without a user', async () => {
      (workspaceGroupRepository.find as jest.Mock).mockResolvedValue([{ id: 1, name: 'g1' }, { id: 2, name: 'g2' }]);
      (workspaceRepository.find as jest.Mock).mockResolvedValue([{ id: 10, groupId: 1 }, { id: 20, groupId: 1 }]);

      const groups = await service.findAllGroupwise();

      expect(groups.map(({ id, workspaces }) => ({ id, workspaces: workspaces.map(workspace => workspace.id) })))
        .toEqual([{ id: 1, workspaces: [10, 20] }, { id: 2, workspaces: [] }]);
      expect(workspaceUsersRepository.find).not.toHaveBeenCalled();
    });

    it('should sort the groups and the workspaces of each as a dictionary does (#1872)', async () => {
      (workspaceGroupRepository.find as jest.Mock)
        .mockResolvedValue([{ id: 1, name: 'Zebra' }, { id: 2, name: 'apfel' }, { id: 3, name: 'Ärger' }]);
      (workspaceRepository.find as jest.Mock).mockResolvedValue([
        { id: 10, groupId: 2, name: 'Klasse 10' }, { id: 20, groupId: 2, name: 'klasse 9' }
      ]);

      const groups = await service.findAllGroupwise();

      expect(groups.map(group => group.name)).toEqual(['apfel', 'Ärger', 'Zebra']);
      expect(groups[0].workspaces.map(workspace => workspace.name)).toEqual(['klasse 9', 'Klasse 10']);
    });

    describe('for the groups', () => {
      beforeEach(() => {
        (workspaceGroupRepository.find as jest.Mock).mockResolvedValue([
          { id: 1, name: 'administered, empty' },
          { id: 2, name: 'foreign, empty' },
          { id: 3, name: 'foreign, with a workspace of the user' }
        ] as WorkspaceGroup[]);
        jest.spyOn(service, 'findAll').mockResolvedValue([{ id: 30, groupId: 3 }] as UsersWorkspaceInListDto[]);
      });

      it('should let an administrator administer every group and list them all', async () => {
        (usersService.getUserIsAdmin as jest.Mock).mockResolvedValue(true);

        const groups = await service.findAllGroupwise(5);

        expect(groups.map(({ id, isAdmin }) => ({ id, isAdmin }))).toEqual([
          { id: 1, isAdmin: true }, { id: 2, isAdmin: true }, { id: 3, isAdmin: true }
        ]);
      });

      // A group admin has to reach an empty group to fill it; other groups show only where the user works.
      it('should list the groups a group admin administers, empty or not, and the others only with a workspace',
        async () => {
          (usersService.getUserIsAdmin as jest.Mock).mockResolvedValue(false);
          (workspaceGroupAdminRepository.find as jest.Mock).mockResolvedValue([{ workspaceGroupId: 1 }]);

          const groups = await service.findAllGroupwise(5);

          expect(groups.map(({ id, isAdmin, workspaces }) => ({ id, isAdmin, workspaces: workspaces.length })))
            .toEqual([{ id: 1, isAdmin: true, workspaces: 0 }, { id: 3, isAdmin: false, workspaces: 1 }]);
        });
    });
  });

  describe('findGroupIdsOfWorkspaces', () => {
    it('should name each group once and ignore ids that belong to no workspace', async () => {
      // Two of the three ids share a group and the third belongs to nothing: the caller wants the
      // groups this list reaches, not one answer per id.
      (workspaceRepository.find as jest.Mock).mockResolvedValue([{ groupId: 7 }, { groupId: 7 }, { groupId: 8 }]);

      const result = await service.findGroupIdsOfWorkspaces([1, 2, 3, 999]);

      expect(result).toEqual([7, 8]);
      expect(workspaceRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({ select: { groupId: true } })
      );
    });
  });

  describe('findOne', () => {
    it('should return workspace', async () => {
      const ws = { id: 1, groupId: 2 };
      const group = { id: 2, name: 'g' };
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
      (workspaceGroupRepository.findOne as jest.Mock).mockResolvedValue(group);

      const result = await service.findOne(1);
      expect(result.id).toBe(1);
    });
  });

  it.each([
    ['findOne', () => service.findOne(9)],
    ['findAllWorkspaceGroups', () => service.findAllWorkspaceGroups(9)]
  ])('should answer %s for an unknown workspace with not found', async (_, call) => {
    (workspaceRepository.findOne as jest.Mock).mockResolvedValue(null);

    await expect(call()).rejects.toThrow(AdminWorkspaceNotFoundException);
    expect(workspaceRepository.save).not.toHaveBeenCalled();
  });

  describe('findOneByUser', () => {
    // The frontend opens a workspace with this level; for an unassigned administrator it is the
    // implicit one, where there used to be "workspace not found" (#1571).
    it('should hand on the level WorkspaceUserService grants, the implicit one of an administrator included',
      async () => {
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, groupId: 2 });
        (workspaceUserService.accessLevel as jest.Mock).mockResolvedValue(1);
        (workspaceGroupRepository.findOne as jest.Mock).mockResolvedValue({ name: 'g' });

        const result = await service.findOneByUser(1, 5);

        expect(workspaceUserService.accessLevel).toHaveBeenCalledWith(5, 1);
        expect(result.userAccessLevel).toBe(1);
      });

    it('should refuse a user who holds no level in the workspace', async () => {
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, groupId: 2 });
      (workspaceUserService.accessLevel as jest.Mock).mockResolvedValue(null);

      await expect(service.findOneByUser(1, 5)).rejects.toThrow(AdminWorkspaceNotFoundException);
    });

    // Left in the settings of workspaces where a group was renamed onto another one (#1989)
    it('should name a group once that the settings hold twice', async () => {
      (workspaceRepository.findOne as jest.Mock)
        .mockResolvedValue({ id: 1, groupId: 2, settings: { defaultEditor: 'e', unitGroups: ['B', 'B'] } });
      (workspaceUserService.accessLevel as jest.Mock).mockResolvedValue(1);
      (workspaceGroupRepository.findOne as jest.Mock).mockResolvedValue({ name: 'g' });

      const result = await service.findOneByUser(1, 5);

      expect(result.settings).toEqual({ defaultEditor: 'e', unitGroups: ['B'] });
    });
  });

  describe('findAllByGroup', () => {
    it('should sort the workspaces of the group as a dictionary does (#1872)', async () => {
      (workspaceRepository.find as jest.Mock)
        .mockResolvedValue([{ id: 1, name: 'b' }, { id: 2, name: 'A 10' }, { id: 3, name: 'a 2' }]);

      const workspaces = await service.findAllByGroup(7);

      expect(workspaces.map(workspace => workspace.name)).toEqual(['a 2', 'A 10', 'b']);
    });
  });

  describe('findAllWorkspaceGroups', () => {
    it('should return groups', async () => {
      const ws = { id: 1, settings: { unitGroups: ['g1'] } };
      const units = [{ groupName: 'g2' }];

      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
      (unitsRepository.find as jest.Mock).mockResolvedValue(units);

      const result = await service.findAllWorkspaceGroups(1);
      expect(result).toContain('g1');
      expect(result).toContain('g2');
    });

    it('should name each group of the units once, sorted, without the empty one', async () => {
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, settings: { unitGroups: ['B'] } });
      (unitsRepository.find as jest.Mock).mockResolvedValue(
        [{ groupName: 'C' }, { groupName: '' }, { groupName: 'A' }, { groupName: 'C' }, { groupName: 'B' }]
      );

      expect(await service.findAllWorkspaceGroups(1)).toEqual(['A', 'B', 'C']);
    });

    it('should sort the groups as a dictionary does (#1872)', async () => {
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, settings: { unitGroups: ['Zusatz'] } });
      (unitsRepository.find as jest.Mock).mockResolvedValue(
        [{ groupName: 'lesen' }, { groupName: 'Gruppe 10' }, { groupName: 'Ökologie' }, { groupName: 'Gruppe 2' }]
      );

      expect(await service.findAllWorkspaceGroups(1))
        .toEqual(['Gruppe 2', 'Gruppe 10', 'lesen', 'Ökologie', 'Zusatz']);
    });

    it('should take the groups of the units alone when the settings name none', async () => {
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, settings: {} });
      (unitsRepository.find as jest.Mock).mockResolvedValue([{ groupName: 'A' }]);

      expect(await service.findAllWorkspaceGroups(1)).toEqual(['A']);
    });

    // Left in the settings of workspaces where a group was renamed onto another one (#1989)
    it('should name a group once that the settings hold twice', async () => {
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, settings: { unitGroups: ['B', 'B'] } });
      (unitsRepository.find as jest.Mock).mockResolvedValue([]);

      expect(await service.findAllWorkspaceGroups(1)).toEqual(['B']);
    });
  });

  describe('patchGroupName', () => {
    const groupName = (name: string, operation: 'add' | 'remove') => service
      .patchGroupName(1, { groupName: name, operation });

    it.each([
      ['add a group', 'Beta', ['Alpha', 'Beta'], 1],
      ['not add a group that differs only in case', 'ALPHA', ['Alpha'], 0]
    ])('should %s', async (_, name, expected, saves) => {
      const workspace = { id: 1, settings: { unitGroups: ['Alpha'] } };
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(workspace);

      await groupName(name, 'add');

      expect(workspace.settings.unitGroups).toEqual(expected);
      expect(workspaceRepository.save).toHaveBeenCalledTimes(saves);
    });

    it('should add the first group to a workspace without settings', async () => {
      const workspace: Partial<Workspace> = { id: 1, settings: null };
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(workspace);

      await groupName('Alpha', 'add');

      expect(workspace.settings.unitGroups).toEqual(['Alpha']);
    });

    it('should take a removed group out of the settings and off its units', async () => {
      const workspace = { id: 1, settings: { unitGroups: ['Alpha', 'Beta'] } };
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(workspace);

      await groupName('Alpha', 'remove');

      expect(workspace.settings.unitGroups).toEqual(['Beta']);
      expect(workspaceRepository.save).toHaveBeenCalledWith(workspace);
      expect(unitsRepository.update).toHaveBeenCalledWith({ workspaceId: 1, groupName: 'Alpha' }, { groupName: '' });
    });
  });

  describe('create', () => {
    it('should create workspace', async () => {
      const dto = { name: 'w', groupId: 1 };
      const group = { id: 1, name: 'g' };
      const saved = { id: 1, ...dto };

      (workspaceGroupRepository.findOne as jest.Mock).mockResolvedValue(group);
      (workspaceRepository.create as jest.Mock).mockReturnValue(saved);
      (workspaceRepository.save as jest.Mock).mockResolvedValue(saved);

      const result = await service.create(dto as CreateWorkspaceDto);
      expect(result).toBe(1);
      expect(workspaceRepository.create).toHaveBeenCalledWith(expect.objectContaining({
        settings: expect.objectContaining({
          hiddenRoutes: ['notes']
        })
      }));
    });

    it('should take nothing from the body but the name and the group (#2029)', async () => {
      (workspaceGroupRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, name: 'g' });
      (workspaceRepository.save as jest.Mock).mockResolvedValue({ id: 5 });
      // What a client can send: nothing strips the fields CreateWorkspaceDto does not name
      const body: CreateWorkspaceDto & { id: number, dropBoxId: number } = {
        name: 'w', groupId: 1, settings: {}, id: 99, dropBoxId: 98
      };

      await service.create(body);

      const created = (workspaceRepository.create as jest.Mock).mock.calls[0][0];
      expect(created).toEqual(expect.objectContaining({ name: 'w', groupId: 1 }));
      expect(created.id).toBeUndefined();
      expect(created.dropBoxId).toBeUndefined();
    });

    describe('in a group holding workspaces already', () => {
      const givenGroup = (name: string, workspaces: number) => {
        (workspaceGroupRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, name });
        (workspaceRepository.find as jest.Mock).mockResolvedValue(new Array(workspaces).fill({}));
        (workspaceRepository.save as jest.Mock).mockResolvedValue({ id: 5 });
      };
      const create = () => service.create({ name: 'w', groupId: 1 } as CreateWorkspaceDto);

      // The frontend keeps the same limit; this is the one that holds.
      it('should refuse an eleventh workspace in a backup group', async () => {
        givenGroup('Backup 2024', 10);

        await expect(create()).rejects.toThrow(GroupAdminUnprocessableWorkspaceException);
        expect(workspaceRepository.save).not.toHaveBeenCalled();
      });

      it.each([
        ['a tenth workspace in a backup group', 'Backup 2024', 9],
        ['an eleventh workspace in another group', 'Mathe', 10]
      ])('should create %s', async (_, name, workspaces) => {
        givenGroup(name, workspaces);

        expect(await create()).toBe(5);
      });
    });
  });

  describe('patchWorkspaceGroups', () => {
    let manager: DeepMocked<EntityManager>;
    let richNotesRepository: DeepMocked<Repository<UnitRichNote>>;

    beforeEach(() => {
      (workspaceRepository.find as jest.Mock).mockResolvedValue([
        createMock<Workspace>({ id: 1, groupId: 1 }),
        createMock<Workspace>({ id: 2, groupId: 2 })
      ]);
      manager = createMock<EntityManager>();
      manager.find.mockResolvedValue([]);
      richNotesRepository = createMock<Repository<UnitRichNote>>();
      richNotesRepository.find.mockResolvedValue([]);
      manager.getRepository.mockReturnValue(richNotesRepository as unknown as Repository<never>);
      Object.defineProperty(workspaceRepository, 'manager', {
        value: {
          transaction: jest.fn().mockImplementation(
            (work: (entityManager: EntityManager) => Promise<void>) => work(manager)
          )
        },
        configurable: true
      });
    });

    it('should move the workspaces and reset the states of their units', async () => {
      await service.patchWorkspaceGroups([1, 2], 3);

      expect(manager.update).toHaveBeenCalledWith(Workspace, { id: In([1, 2]) }, { groupId: 3 });
      expect(manager.update).toHaveBeenCalledWith(Unit, { workspaceId: In([1, 2]) }, { state: '0' });
    });

    it('should leave a workspace that is already in the target group as it is', async () => {
      await service.patchWorkspaceGroups([1, 2], 2);

      expect(manager.update).toHaveBeenCalledWith(Workspace, { id: In([1]) }, { groupId: 2 });
      expect(manager.update).toHaveBeenCalledWith(Unit, { workspaceId: In([1]) }, { state: '0' });
      expect(manager.update).not.toHaveBeenCalledWith(
        Workspace,
        expect.objectContaining({ id: In([1, 2]) }),
        expect.anything()
      );
      expect(manager.update).not.toHaveBeenCalledWith(Unit, { workspaceId: In([1, 2]) }, expect.anything());
    });

    it('should recognise the target group when it is sent as a string', async () => {
      await service.patchWorkspaceGroups([1, 2], '2' as unknown as number);

      expect(manager.update).toHaveBeenCalledWith(Workspace, { id: In([1]) }, { groupId: 2 });
      expect(manager.update).toHaveBeenCalledWith(Unit, { workspaceId: In([1]) }, { state: '0' });
    });

    it('should change nothing when no workspace leaves its group', async () => {
      (workspaceRepository.find as jest.Mock).mockResolvedValue([createMock<Workspace>({ id: 2, groupId: 2 })]);

      await service.patchWorkspaceGroups([2], 2);

      expect(workspaceRepository.manager.transaction).not.toHaveBeenCalled();
      expect(workspaceRepository.update).not.toHaveBeenCalled();
      expect(unitsRepository.update).not.toHaveBeenCalled();
    });

    it('should not be done before the states are reset (#1984)', async () => {
      let resetDone: () => void = () => undefined;
      manager.update.mockImplementation((target: unknown) => (target === Unit ?
        new Promise(resolve => { resetDone = () => resolve(createMock<UpdateResult>()); }) :
        Promise.resolve(createMock<UpdateResult>())));
      let moved = false;

      const move = service.patchWorkspaceGroups([1], 3).then(() => { moved = true; });
      await new Promise(resolve => { setImmediate(resolve); });
      expect(manager.update).toHaveBeenCalledWith(Unit, expect.anything(), { state: '0' });
      expect(moved).toBe(false);

      resetDone();
      await move;
      expect(moved).toBe(true);
    });

    // #2359: the notes stood under "unassigned" in the other group, with nothing to say what their tag had been
    it('should give the notes of each moved workspace the names its group gives the tags the target does not know',
      async () => {
        const tag = (id: string, value: string) => [{ id, label: [{ lang: 'de', value }] }] as UnitRichNoteTagDto[];
        settingService.findUnitRichNoteTags.mockImplementation(async groupId => (
          { 1: tag('one', 'Group one'), 2: tag('two', 'Group two') }[groupId] ?? []));
        // workspace 1 with unit 10 and its note 11, then workspace 2 with unit 20 and its note 21
        manager.find
          .mockResolvedValueOnce([{ id: 10 }] as Unit[])
          .mockResolvedValueOnce([{ id: 20 }] as Unit[]);
        richNotesRepository.find
          .mockResolvedValueOnce([{ id: 11, tagId: 'one', tagLabel: null }] as UnitRichNote[])
          .mockResolvedValueOnce([{ id: 21, tagId: 'two', tagLabel: null }] as UnitRichNote[]);

        await service.patchWorkspaceGroups([1, 2], 3);

        expect(manager.find).toHaveBeenCalledWith(Unit, { where: { workspaceId: 1 }, select: { id: true } });
        expect(richNotesRepository.update).toHaveBeenCalledWith({ id: In([11]) }, { tagLabel: 'Group one' });
        expect(richNotesRepository.update).toHaveBeenCalledWith({ id: In([21]) }, { tagLabel: 'Group two' });
      });
  });

  describe('patchGroupName', () => {
    it('should rename group', async () => {
      const ws = { id: 1, settings: { unitGroups: ['old'] } };
      jest.spyOn(workspaceRepository, 'findOne').mockResolvedValue(ws as unknown as Workspace);
      jest.spyOn(workspaceRepository, 'save').mockResolvedValue({} as never);
      jest.spyOn(unitsRepository, 'update').mockResolvedValue({} as never);

      await service.patchGroupName(1, {
        operation: 'rename',
        groupName: 'old',
        newGroupName: 'new'
      } as unknown as RenameGroupNameDto);
      expect(ws.settings.unitGroups).toContain('new');
      expect(workspaceRepository.save).toHaveBeenCalled();
      expect(unitsRepository.update).toHaveBeenCalled();
    });

    // The name stood twice in the settings and in every list of groups (#1989)
    it('should merge a group renamed onto an existing one', async () => {
      const ws = { id: 1, settings: { unitGroups: ['Alpha', 'Beta'] } };
      jest.spyOn(workspaceRepository, 'findOne').mockResolvedValue(ws as unknown as Workspace);
      jest.spyOn(workspaceRepository, 'save').mockResolvedValue({} as never);
      jest.spyOn(unitsRepository, 'update').mockResolvedValue({} as never);

      await service.patchGroupName(1, {
        operation: 'rename',
        groupName: 'Alpha',
        newGroupName: 'Beta'
      } as unknown as RenameGroupNameDto);

      expect(ws.settings.unitGroups).toEqual(['Beta']);
      expect(unitsRepository.update).toHaveBeenCalledWith(
        { workspaceId: 1, groupName: 'Alpha' },
        { groupName: 'Beta' }
      );
    });

    // #2131: the units' column holds 50 characters; a rename changed the settings and then failed on
    // the units with a server problem
    it.each([
      ['add', { operation: 'add', groupName: 'G'.repeat(51) }],
      ['rename to', { operation: 'rename', groupName: 'old', newGroupName: 'G'.repeat(51) }]
    ])('should refuse to %s a group of more than 50 characters before writing', async (_, dto) => {
      await expect(service.patchGroupName(1, dto as unknown as RenameGroupNameDto))
        .rejects.toBeInstanceOf(BadRequestException);
      expect(workspaceRepository.save).not.toHaveBeenCalled();
      expect(unitsRepository.update).not.toHaveBeenCalled();
    });

    // #2131: a longer group stored before can be renamed into one that fits
    it('should rename a group of more than 50 characters to a shorter one', async () => {
      const ws = { id: 1, settings: { unitGroups: ['G'.repeat(60)] } };
      jest.spyOn(workspaceRepository, 'findOne').mockResolvedValue(ws as unknown as Workspace);

      await service.patchGroupName(1, {
        operation: 'rename',
        groupName: 'G'.repeat(60),
        newGroupName: 'Kurz'
      } as unknown as RenameGroupNameDto);

      expect(ws.settings.unitGroups).toEqual(['Kurz']);
      expect(workspaceRepository.save).toHaveBeenCalled();
    });
  });

  describe('dropBoxIdOf', () => {
    const lookup = (workspaces: Workspace[]) => (workspaceRepository.findOne as jest.Mock)
      .mockImplementation(async ({ where }) => workspaces.find(w => w.id === where.id) ?? null);

    it('should return the drop box of the workspace', async () => {
      lookup([
        createMock<Workspace>({ id: 1, groupId: 7, dropBoxId: 100 }),
        createMock<Workspace>({ id: 100, groupId: 7 })
      ]);

      expect(await service.dropBoxIdOf(1)).toBe(100);
    });

    it.each<[string, Workspace[]]>([
      ['the workspace has none', [createMock<Workspace>({ id: 1, groupId: 7, dropBoxId: null })]],
      ['the workspace does not exist', []],
      ['the drop box does not exist', [createMock<Workspace>({ id: 1, groupId: 7, dropBoxId: 100 })]],
      ['the drop box is the workspace itself', [createMock<Workspace>({ id: 1, groupId: 7, dropBoxId: 1 })]],
      // #2027: a move before the fix left drop boxes in the old group
      ['the drop box is in another group', [
        createMock<Workspace>({ id: 1, groupId: 7, dropBoxId: 100 }),
        createMock<Workspace>({ id: 100, groupId: 8 })
      ]]
    ])('should return null when %s', async (_, workspaces) => {
      lookup(workspaces);

      expect(await service.dropBoxIdOf(1)).toBeNull();
    });
  });

  describe('patchDropBoxId', () => {
    const lookup = (workspaces: Partial<Workspace>[]) => (workspaceRepository.findOne as jest.Mock)
      .mockImplementation(async ({ where }) => workspaces.find(w => w.id === where.id) ?? null);

    it('should patch dropbox id', async () => {
      const ws = { id: 1, groupId: 7 } as Workspace;
      lookup([ws, { id: 100, groupId: 7 }]);
      await service.patchDropBoxId(1, 100);
      expect(ws.dropBoxId).toBe(100);
    });

    it('should clear the drop box', async () => {
      const ws = { id: 1, groupId: 7, dropBoxId: 100 } as Workspace;
      lookup([ws]);
      await service.patchDropBoxId(1, null);
      expect(ws.dropBoxId).toBeNull();
      expect(workspaceRepository.save).toHaveBeenCalledWith(ws);
    });

    // #1805: a drop box is another workspace of the same group
    it.each([
      ['of another group', 200],
      ['that does not exist', 300],
      ['that is the workspace itself', 1]
    ])('should refuse a drop box %s, and leave the setting as it was', async (_, dropBoxId) => {
      const ws = { id: 1, groupId: 7, dropBoxId: 100 } as Workspace;
      lookup([ws, { id: 100, groupId: 7 }, { id: 200, groupId: 8 }]);

      await expect(service.patchDropBoxId(1, dropBoxId)).rejects.toThrow(AdminWorkspaceNotFoundException);
      expect(ws.dropBoxId).toBe(100);
      expect(workspaceRepository.save).not.toHaveBeenCalled();
    });

    it('should refuse the workspace itself when the route hands its id on as text', async () => {
      const ws = { id: 1, groupId: 7 } as Workspace;
      (workspaceRepository.findOne as jest.Mock)
        .mockImplementation(async ({ where }) => ([ws].find(w => w.id === Number(where.id)) ?? null));

      await expect(service.patchDropBoxId('1' as unknown as number, 1))
        .rejects.toThrow(AdminWorkspaceNotFoundException);
    });
  });

  describe('patchSettings', () => {
    it('should patch settings', async () => {
      const ws = { id: 1, settings: {} as WorkspaceSettingsDto };
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
      (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([]);

      await service.patchSettings(1, { defaultEditor: 'e' } as WorkspaceSettingsDto);
      expect(ws.settings.defaultEditor).toBe('e');
    });

    // #1570: a client still holding the retired spelling must not undo the
    // migration of this column.
    it('canonicalizes the configured profile urls before storing them', async () => {
      const ws = { id: 1, settings: {} as WorkspaceSettingsDto };
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
      (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([]);

      await service.patchSettings(1, {
        unitMDProfile: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json',
        itemMDProfile: 'https://w3id.org/iqb/p11/item',
        defaultEditor: 'e'
      } as WorkspaceSettingsDto);

      expect(ws.settings.unitMDProfile).toBe('https://w3id.org/iqb/p11/unit/');
      expect(ws.settings.itemMDProfile).toBe('https://w3id.org/iqb/p11/item/');
    });

    it('leaves a foreign profile url and absent profile keys alone', async () => {
      const ws = { id: 1, settings: {} as WorkspaceSettingsDto };
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
      (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([]);

      await service.patchSettings(1, {
        unitMDProfile: 'https://example.org/own/profile.json'
      } as WorkspaceSettingsDto);

      expect(ws.settings.unitMDProfile).toBe('https://example.org/own/profile.json');
      expect(ws.settings.itemMDProfile).toBeUndefined();
    });

    // #1576: replacing the settings blob made every partial PATCH a profile
    // removal, which hid the metadata of every unit in the workspace.
    describe('profile reclassification (#1576)', () => {
      const unitProfile = 'https://w3id.org/iqb/p11/unit/';
      const itemProfile = 'https://w3id.org/iqb/p11/item/';
      const storedSettings = () => ({
        defaultEditor: 'old-editor',
        unitMDProfile: unitProfile,
        itemMDProfile: itemProfile
      } as WorkspaceSettingsDto);

      it('keeps the stored profiles and does not reclassify when the PATCH does not carry ' +
        'the profile keys', async () => {
        const ws = { id: 1, settings: storedSettings() };
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
        (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([7, 8]);

        await service.patchSettings(1, { defaultEditor: 'new-editor' } as WorkspaceSettingsDto);

        expect(ws.settings.defaultEditor).toBe('new-editor');
        expect(ws.settings.unitMDProfile).toBe(unitProfile);
        expect(ws.settings.itemMDProfile).toBe(itemProfile);
        expect(unitMetadataService.patchMetadataCurrentProfile).not.toHaveBeenCalled();
      });

      it('treats an explicitly emptied profile key as removal and reclassifies', async () => {
        const ws = { id: 1, settings: storedSettings() };
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
        (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([7]);

        await service.patchSettings(1, {
          unitMDProfile: '', itemMDProfile: ''
        } as WorkspaceSettingsDto);

        expect(ws.settings.unitMDProfile).toBe('');
        expect(unitMetadataService.patchMetadataCurrentProfile).toHaveBeenCalledWith([7], '', '');
      });

      it('does not reclassify when the same profile arrives in the retired spelling', async () => {
        const ws = { id: 1, settings: storedSettings() };
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
        (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([7]);

        await service.patchSettings(1, {
          unitMDProfile: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json',
          itemMDProfile: itemProfile
        } as WorkspaceSettingsDto);

        expect(unitMetadataService.patchMetadataCurrentProfile).not.toHaveBeenCalled();
        // ...but the stored spelling is still canonicalized
        expect(ws.settings.unitMDProfile).toBe(unitProfile);
      });

      it('reclassifies every unit and awaits it before saving on a real profile change', async () => {
        const calls: string[] = [];
        const ws = { id: 1, settings: storedSettings() };
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
        (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([7, 8]);
        (unitMetadataService.patchMetadataCurrentProfile as jest.Mock).mockImplementation(async () => {
          calls.push('reclassify');
        });
        (workspaceRepository.save as jest.Mock).mockImplementation(async () => {
          calls.push('save');
        });
        const newUnitProfile = 'https://w3id.org/iqb/p12/unit/';

        await service.patchSettings(1, { unitMDProfile: newUnitProfile } as WorkspaceSettingsDto);

        // all units at once (#2288). The item profile was not part of the request: the kept value is
        // passed on, so the unchanged side is not reclassified against ''.
        expect(unitMetadataService.patchMetadataCurrentProfile)
          .toHaveBeenCalledWith([7, 8], newUnitProfile, itemProfile);
        expect(calls).toEqual(['reclassify', 'save']);
      });

      it('fails the request and does not save the settings when a reclassification fails', async () => {
        const ws = { id: 1, settings: storedSettings() };
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue(ws);
        (unitService.getUnitIdsByWorkspaceId as jest.Mock).mockResolvedValue([7, 8]);
        (unitMetadataService.patchMetadataCurrentProfile as jest.Mock)
          .mockRejectedValueOnce(new Error('db gone'));

        await expect(service.patchSettings(1, {
          unitMDProfile: 'https://w3id.org/iqb/p12/unit/'
        } as WorkspaceSettingsDto)).rejects.toThrow('db gone');

        expect(workspaceRepository.save).not.toHaveBeenCalled();
      });
    });
  });

  describe('getCodingReport', () => {
    afterEach(() => jest.restoreAllMocks());

    it('builds the report with CodingReportClass from the units of the workspace', async () => {
      const units = [{ id: 10, key: 'DLB007' }] as UnitForCoding[];
      const rows = [{ unit: 'DLB007' }] as CodingReportDto[];
      (unitService.findAllForCoding as jest.Mock).mockResolvedValue(units);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, settings: {} });
      const build = jest.spyOn(CodingReportClass, 'build').mockReturnValue(rows);

      const result = await service.getCodingReport(1);

      expect(unitService.findAllForCoding).toHaveBeenCalledWith(1);
      expect(build).toHaveBeenCalledWith(1, units, []);
      expect(result).toBe(rows);
    });

    // A workspace that hides the coding tab was asked for a scheme for every unit (#2478).
    it('hands the tabs the workspace hides to the report', async () => {
      (unitService.findAllForCoding as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ id: 1, settings: { hiddenRoutes: ['schemer'] } });
      const build = jest.spyOn(CodingReportClass, 'build').mockReturnValue([]);

      await service.getCodingReport(1);

      expect(build).toHaveBeenCalledWith(1, [], ['schemer']);
    });
  });
});
