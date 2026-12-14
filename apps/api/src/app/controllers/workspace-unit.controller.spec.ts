import { Test, TestingModule } from '@nestjs/testing';
import { createMock } from '@golevelup/ts-jest';
import {
  CodeBookContentSetting,
  CopyUnitDto,
  CreateUnitDto,
  IdArrayDto,
  MoveToDto,
  NewNameDto,
  UnitDefinitionDto,
  UnitInListDto,
  UnitPropertiesDto,
  UnitSchemeDto
} from '@studio-lite-lib/api-dto';
import { BadRequestException, StreamableFile } from '@nestjs/common';
import { WorkspaceUnitController } from './workspace-unit.controller';
import { AuthService } from '../services/auth.service';
import { UnitService } from '../services/unit.service';
import { UnitMetadataService } from '../services/unit-metadata.service';
import { UnitDefinitionService } from '../services/unit-definition.service';
import { WorkspaceUserService } from '../services/workspace-user.service';
import { SettingService } from '../services/setting.service';
import { WorkspaceService } from '../services/workspace.service';
import { DownloadWorkspacesClass } from '../classes/download-workspaces.class';
import UserEntity from '../entities/user.entity';
import { UnitCommentService } from '../services/unit-comment.service';
import { UnitRichNoteService } from '../services/unit-rich-note.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkspaceGuard } from '../guards/workspace.guard';
import { IsWorkspaceGroupAdminGuard } from '../guards/is-workspace-group-admin.guard';
import { UnitInWorkspaceGuard } from '../guards/unit-in-workspace.guard';
import { UnitsInWorkspaceGuard } from '../guards/units-in-workspace.guard';
import { DeleteAccessGuard } from '../guards/delete-access.guard';
import { CommentAccessGuard } from '../guards/comment-access.guard';
import { WriteAccessGuard } from '../guards/write-access.guard';
import { MoveTargetAccessGuard } from '../guards/move-target-access.guard';
import { DropBoxTargetGuard } from '../guards/drop-box-target.guard';
import { CopySourcesAccessibleGuard } from '../guards/copy-sources-accessible.guard';
import { AppVersionGuard } from '../guards/app-version.guard';
import { ManageAccessGuard } from '../guards/manage-access.guard';
import { WorkspaceAccessGuard } from '../guards/workspace-access.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { UnitLockHeldGuard } from '../guards/unit-lock-held.guard';
import { UnitLockFreeGuard } from '../guards/unit-lock-free.guard';
import { UnitGroupNameGuard } from '../guards/unit-group-name.guard';
import { ManageOrGroupAdminAccessGuard } from '../guards/manage-or-group-admin-access.guard';

describe('WorkspaceUnitController', () => {
  let controller: WorkspaceUnitController;
  let unitService: UnitService;
  let unitDefinitionService: UnitDefinitionService;
  let settingsService: SettingService;
  let unitCommentService: UnitCommentService;
  let unitRichNoteService: UnitRichNoteService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WorkspaceUnitController],
      providers: [
        {
          provide: 'APP_VERSION',
          useValue: '0.0.0'
        },
        {
          provide: AuthService,
          useValue: createMock<AuthService>()
        },
        {
          provide: UnitService,
          useValue: createMock<UnitService>()
        },
        {
          provide: UnitMetadataService,
          useValue: createMock<UnitMetadataService>()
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
          provide: WorkspaceService,
          useValue: createMock<WorkspaceService>()
        },
        {
          provide: WorkspaceUserService,
          useValue: createMock<WorkspaceUserService>()
        },
        {
          provide: UnitCommentService,
          useValue: createMock<UnitCommentService>()
        },
        {
          provide: UnitRichNoteService,
          useValue: createMock<UnitRichNoteService>()
        },
        {
          provide: UnitLockService,
          useValue: createMock<UnitLockService>()
        },
        // asked by UnitGroupNameGuard (#2566)
        {
          provide: ManageOrGroupAdminAccessGuard,
          useValue: createMock<ManageOrGroupAdminAccessGuard>()
        }
      ]
    }).compile();

    controller = module.get<WorkspaceUnitController>(WorkspaceUnitController);
    unitService = module.get<UnitService>(UnitService);
    unitDefinitionService = module.get<UnitDefinitionService>(UnitDefinitionService);
    settingsService = module.get<SettingService>(SettingService);
    unitCommentService = module.get<UnitCommentService>(UnitCommentService);
    unitRichNoteService = module.get<UnitRichNoteService>(UnitRichNoteService);
  });

  // The guards are the authorisation of each method; no other unit test sees them (#1953).
  it('should let only who has access to the workspace, with a current app version, reach findAll', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype.findAll))
      .toEqual([JwtAuthGuard, WorkspaceGuard, AppVersionGuard, WorkspaceAccessGuard]);
  });

  it.each([
    'getCodingReport', 'downloadCodingBook', 'downloadChosenCodingBook', 'findAllWithProperties', 'findMetadataReport',
    'findExportContents', 'findOverview'
  ] as const)(
    'should let only who has access to the workspace reach %s',
    method => {
      expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype[method]))
        .toEqual([JwtAuthGuard, WorkspaceGuard, WorkspaceAccessGuard]);
    }
  );

  it('should let only who may manage the workspace reach patchUnitsGroup', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype.patchUnitsGroup))
      .toEqual([JwtAuthGuard, WorkspaceGuard, ManageAccessGuard]);
  });

  // The access guards ask about the workspace in the path alone; the unit has to be held to it
  // before anything else is asked about the unit (#1775).
  it.each([
    'findOnesProperties', 'findOnesMetadata', 'findOnesDefinition', 'findOnesDefinitionSummary', 'findOnesScheme',
    'patchUnitProperties', 'patchOnesMetadata', 'patchDefinition', 'patchScheme'
  ] as const)('should hold the unit of %s to the workspace in its path', method => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype[method]).slice(0, 3))
      .toEqual([JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard]);
  });

  // whoever may write the properties may write the metadata, which were saved with them until #2200;
  // and only the session that holds the lock of the unit, asked last: whoever may not write gets a 403 (#2384)
  it.each(['patchOnesMetadata', 'patchDefinition', 'patchScheme'] as const)(
    'should let only who may write and holds the lock of the unit reach %s',
    method => {
      expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype[method]))
        .toEqual([JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WriteAccessGuard, UnitLockHeldGuard]);
    }
  );

  // a group name the workspace does not have yet makes a new group, which is for who manages the groups (#2566)
  it('should let only who may write, holds the lock and may make the group named reach patchUnitProperties', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype.patchUnitProperties)).toEqual([
      JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WriteAccessGuard, UnitLockHeldGuard, UnitGroupNameGuard
    ]);
  });

  // a unit another session is editing is not deleted from under it (#2384)
  it('should hold the unit of removeUnit to the workspace in its path, after the group admin, and to no lock', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype.removeUnit))
      .toEqual([JwtAuthGuard, IsWorkspaceGroupAdminGuard, UnitInWorkspaceGuard, UnitLockFreeGuard]);
  });

  // remove since its units come in the body (#2333): a guard that read the query would be shown other units
  it.each(['moveUnits', 'patchDropBoxHistory', 'remove'] as const)(
    'should hold the units in the body of %s to the workspace in its path',
    method => {
      expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype[method]).slice(0, 3))
        .toEqual([JwtAuthGuard, WorkspaceGuard, UnitsInWorkspaceGuard]);
    }
  );

  // Where units cross into another workspace, that one is asked about too, after the path (#1779, #1780);
  // a new unit's group the workspace does not have yet is for who manages the groups (#2566)
  it.each([
    ['moveUnits', [UnitsInWorkspaceGuard, DeleteAccessGuard, MoveTargetAccessGuard]],
    ['patchDropBoxHistory', [UnitsInWorkspaceGuard, CommentAccessGuard, DropBoxTargetGuard]],
    ['create', [WriteAccessGuard, CopySourcesAccessibleGuard, UnitGroupNameGuard]]
  ] as const)('should hold the other workspace of %s to the user', (method, guards) => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitController.prototype[method]))
      .toEqual([JwtAuthGuard, WorkspaceGuard, ...guards]);
  });

  describe('findAll', () => {
    it('should return units', async () => {
      const result: UnitInListDto[] = [];
      jest.spyOn(unitService, 'findAllForWorkspace').mockResolvedValue(result);

      expect(await controller.findAll({ user: { id: 1 } }, 1, false, false, null)).toBe(result);
      expect(unitService.findAllForWorkspace).toHaveBeenCalledWith(1, 1, false, null, false);
    });
  });

  describe('downloadCodingBook', () => {
    it.each([undefined, 'all', 'required', 'not-required'] as const)(
      'forwards training selection %s to the shared generator',
      async trainingRequirement => {
        const mockFileBuffer = Buffer.from('test');
        jest.spyOn(DownloadWorkspacesClass, 'getWorkspaceCodingBook').mockResolvedValue(mockFileBuffer);
        const result = await controller.downloadCodingBook(
          1,
          [1, 2],
          'json',
          'profile',
          false,
          false,
          false,
          false,
          false,
          false,
          false,
          false,
          trainingRequirement
        );
        expect(DownloadWorkspacesClass.getWorkspaceCodingBook).toHaveBeenCalledWith(
          1,
          unitService,
          settingsService,
          expect.objectContaining({ trainingRequirement: trainingRequirement || 'all' }),
          [1, 2]
        );
        expect(result).toBeInstanceOf(StreamableFile);
      }
    );
  });

  // the ids of a large selection come in the body, as they do not fit into the request line (#2300)
  describe('downloadChosenCodingBook', () => {
    it.each([undefined, 'required'] as const)(
      'should make the book of the ids and the settings of the body, training selection %s',
      async trainingRequirement => {
        jest.spyOn(DownloadWorkspacesClass, 'getWorkspaceCodingBook').mockResolvedValue(Buffer.from('test'));
        const contentSetting: CodeBookContentSetting = {
          exportFormat: 'docx',
          missingsProfile: 'profile',
          hasClosedVars: true,
          hasOnlyManualCoding: false,
          hasDerivedVars: true,
          hasGeneralInstructions: false,
          codeLabelToUpper: true,
          showScore: false,
          hideItemVarRelation: true,
          hasOnlyVarsWithCodes: false,
          trainingRequirement
        };

        const result = await controller.downloadChosenCodingBook(1, [3, 4], contentSetting);

        expect(DownloadWorkspacesClass.getWorkspaceCodingBook).toHaveBeenCalledWith(
          1,
          unitService,
          settingsService,
          { ...contentSetting, trainingRequirement: trainingRequirement || 'all' },
          [3, 4]
        );
        expect(result).toBeInstanceOf(StreamableFile);
      }
    );

    // #2338: taken unchecked, settings without a switch made another book than asked for
    it('should refuse settings without a switch before it makes a book', async () => {
      const spy = jest.spyOn(DownloadWorkspacesClass, 'getWorkspaceCodingBook');
      // the spy of the tests above, with their calls
      spy.mockClear();

      await expect(controller.downloadChosenCodingBook(1, [3, 4], { exportFormat: 'docx' }))
        .rejects.toThrow(BadRequestException);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('findExportContents', () => {
    it('should answer for every unit of the workspace which optional export files it fills', async () => {
      jest.spyOn(unitService, 'findAllExportSources').mockResolvedValue([
        {
          id: 1, player: 'p@1', metadata: { profiles: [], items: [{ id: 'item1' }] }, scheme: '{}', variables: []
        },
        {
          id: 2, player: null, metadata: null, scheme: '', variables: []
        }
      ]);
      jest.spyOn(unitCommentService, 'findUnitIdsWithComments').mockResolvedValue(new Set([2]));
      jest.spyOn(unitRichNoteService, 'findUnitIdsWithNotes').mockResolvedValue(new Set([1]));
      jest.spyOn(unitDefinitionService, 'findUnitIdsWithWidgets').mockResolvedValue(new Set([2]));

      expect(await controller.findExportContents(7)).toEqual([
        {
          unitId: 1,
          player: 'p@1',
          metadata: false,
          items: true,
          codingScheme: true,
          comments: false,
          richNotes: true,
          widgets: false,
          variableIdConflicts: [],
          schemeProblems: []
        },
        {
          unitId: 2,
          player: null,
          metadata: false,
          items: false,
          codingScheme: false,
          comments: true,
          richNotes: false,
          widgets: true,
          variableIdConflicts: [],
          schemeProblems: []
        }
      ]);
      expect(unitService.findAllExportSources).toHaveBeenCalledWith(7);
      expect(unitCommentService.findUnitIdsWithComments).toHaveBeenCalledWith([1, 2]);
      expect(unitRichNoteService.findUnitIdsWithNotes).toHaveBeenCalledWith([1, 2]);
      expect(unitDefinitionService.findUnitIdsWithWidgets).toHaveBeenCalledWith([1, 2]);
    });
  });

  describe('patchUnitProperties', () => {
    it('should record the display name of the caller as the one who changed the properties', async () => {
      const dto: UnitPropertiesDto = {} as UnitPropertiesDto;
      jest.spyOn(unitService, 'patchUnit').mockResolvedValue(undefined);
      jest.spyOn(unitService, 'getDisplayNameForUser').mockResolvedValue('User');

      await controller.patchUnitProperties(1, { id: 7 } as UserEntity, dto);

      expect(unitService.getDisplayNameForUser).toHaveBeenCalledWith(7);
      expect(unitService.patchUnit).toHaveBeenCalledWith(1, dto, 'User');
    });
  });

  describe('moveUnits', () => {
    it('should move the units out of the workspace of the path', async () => {
      const dto: MoveToDto = { ids: [1], targetId: 2 };
      const user = { id: 7 } as UserEntity;
      jest.spyOn(unitService, 'patchWorkspace').mockResolvedValue(undefined);

      await controller.moveUnits(dto, user, 3, 'session-1');

      expect(unitService.patchWorkspace).toHaveBeenCalledWith([1], 2, user, 3, 'moveTo', 'session-1');
    });
  });

  describe('patchDropBoxHistory', () => {
    it('should submit the units to the drop box a body with a target names', async () => {
      const dto: MoveToDto = { ids: [1], targetId: 2 };
      const user = { id: 7 } as UserEntity;
      jest.spyOn(unitService, 'patchDropBoxHistory').mockResolvedValue(undefined);

      await controller.patchDropBoxHistory(user, 3, dto, 'session-1');

      expect(unitService.patchDropBoxHistory).toHaveBeenCalledWith([1], 2, 3, user, 'session-1');
      expect(unitService.patchReturnDropBoxHistory).not.toHaveBeenCalled();
    });

    it('should send the units back when the body names no target', async () => {
      const dto: IdArrayDto = { ids: [1] };
      const user = { id: 7 } as UserEntity;
      jest.spyOn(unitService, 'patchReturnDropBoxHistory').mockResolvedValue(undefined);

      await controller.patchDropBoxHistory(user, 3, dto, 'session-1');

      expect(unitService.patchReturnDropBoxHistory).toHaveBeenCalledWith([1], 3, 'session-1');
      expect(unitService.patchDropBoxHistory).not.toHaveBeenCalled();
    });
  });

  describe('patchUnitsGroup', () => {
    it('should patch units group', async () => {
      const dto: NewNameDto = { name: 'New Group', ids: [1] };
      jest.spyOn(unitService, 'patchUnitGroup').mockResolvedValue(undefined);

      await controller.patchUnitsGroup(1, dto, 'session-1');
      expect(unitService.patchUnitGroup).toHaveBeenCalledWith(1, dto.name, dto.ids, 'session-1');
    });
  });

  describe('patchDefinition', () => {
    it('should record the display name of the caller with the definition', async () => {
      const dto: UnitDefinitionDto = {} as UnitDefinitionDto;
      jest.spyOn(unitDefinitionService, 'patchDefinition').mockResolvedValue(undefined);
      jest.spyOn(unitService, 'getDisplayNameForUser').mockResolvedValue('User');

      await controller.patchDefinition(1, { id: 7 } as UserEntity, dto);

      expect(unitService.getDisplayNameForUser).toHaveBeenCalledWith(7);
      expect(unitDefinitionService.patchDefinition).toHaveBeenCalledWith(1, dto, 'User', expect.any(Date));
    });
  });

  describe('patchScheme', () => {
    it('should record the display name of the caller with the scheme', async () => {
      const dto: UnitSchemeDto = {} as UnitSchemeDto;
      jest.spyOn(unitDefinitionService, 'patchScheme').mockResolvedValue(undefined);
      jest.spyOn(unitService, 'getDisplayNameForUser').mockResolvedValue('User');

      await controller.patchScheme(1, { id: 7 } as UserEntity, dto);

      expect(unitService.getDisplayNameForUser).toHaveBeenCalledWith(7);
      expect(unitDefinitionService.patchScheme).toHaveBeenCalledWith(1, dto, 'User', expect.any(Date));
    });
  });

  describe('create', () => {
    it('should create a unit in the workspace of the path when the body is no copy', async () => {
      const dto: CreateUnitDto = { key: 'unit', name: 'Unit' } as CreateUnitDto;
      const user = { id: 7 } as UserEntity;
      jest.spyOn(unitService, 'create').mockResolvedValue(1);

      await controller.create(3, dto, user);

      expect(unitService.create).toHaveBeenCalledWith(3, dto, user, false);
      expect(unitService.copy).not.toHaveBeenCalled();
    });

    it('should copy the units when the body says whether to take the comments', async () => {
      const dto: CopyUnitDto = { ids: [1], addComments: true };
      const user = { id: 7 } as UserEntity;
      jest.spyOn(unitService, 'copy').mockResolvedValue(undefined);

      await controller.create(3, dto, user);

      expect(unitService.copy).toHaveBeenCalledWith([1], 3, user, true);
      expect(unitService.create).not.toHaveBeenCalled();
    });
  });
});
