import { Test, TestingModule } from '@nestjs/testing';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { CreateUnitRichNoteDto } from '@studio-lite-lib/api-dto';
import { WorkspaceUnitRichNoteController } from './workspace-unit-rich-note.controller';
import { UnitRichNoteService } from '../services/unit-rich-note.service';
import { ItemRichNoteService } from '../services/item-rich-note.service';
import { AuthService } from '../services/auth.service';
import { WorkspaceService } from '../services/workspace.service';
import { WorkspaceUserService } from '../services/workspace-user.service';
import { UnitService } from '../services/unit.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkspaceGuard } from '../guards/workspace.guard';
import { UnitInWorkspaceGuard } from '../guards/unit-in-workspace.guard';
import { WriteOrGroupAdminAccessGuard } from '../guards/write-or-group-admin-access.guard';
import { RichNoteInUnitGuard } from '../guards/rich-note-in-unit.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { UnitLockHeldOrFreeGuard } from '../guards/unit-lock-held-or-free.guard';

describe('WorkspaceUnitRichNoteController', () => {
  let controller: WorkspaceUnitRichNoteController;
  let unitRichNoteService: DeepMocked<UnitRichNoteService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WorkspaceUnitRichNoteController],
      providers: [
        { provide: UnitRichNoteService, useValue: createMock<UnitRichNoteService>() },
        { provide: ItemRichNoteService, useValue: createMock<ItemRichNoteService>() },
        { provide: AuthService, useValue: createMock<AuthService>() },
        { provide: WorkspaceService, useValue: createMock<WorkspaceService>() },
        { provide: WorkspaceUserService, useValue: createMock<WorkspaceUserService>() },
        { provide: UnitLockService, useValue: createMock<UnitLockService>() },
        { provide: UnitService, useValue: createMock<UnitService>() }
      ]
    }).compile();

    controller = module.get<WorkspaceUnitRichNoteController>(WorkspaceUnitRichNoteController);
    unitRichNoteService = module.get(UnitRichNoteService);
  });

  // The access guards ask about the workspace in the path alone (#1775).
  it.each(['findNotes', 'countNotes', 'createNote', 'patchNote', 'patchNoteItems', 'removeNote'] as const)(
    'should hold the unit of %s to the workspace in its path',
    method => {
      expect(Reflect.getMetadata('__guards__', WorkspaceUnitRichNoteController.prototype[method]).slice(0, 3))
        .toEqual([JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard]);
    }
  );

  // whoever may not read the notes may not learn whether there are any (#2135)
  it('should guard the count of the notes as their list', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitRichNoteController.prototype.countNotes))
      .toEqual(Reflect.getMetadata('__guards__', WorkspaceUnitRichNoteController.prototype.findNotes));
  });

  // The note of the path is held to the unit last, after the access is known (#1778).
  it.each(['patchNote', 'patchNoteItems', 'removeNote'] as const)(
    'should hold the note of %s to the unit in its path',
    method => {
      expect(Reflect.getMetadata('__guards__', WorkspaceUnitRichNoteController.prototype[method])).toEqual([
        JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WriteOrGroupAdminAccessGuard, RichNoteInUnitGuard,
        UnitLockHeldOrFreeGuard
      ]);
    }
  );

  // A note is changed under the lock of its unit, or by a group admin while no other session edits it (#2384).
  it('should create a note only under the lock of its unit, or while no other session holds it', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitRichNoteController.prototype.createNote)).toEqual([
      JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WriteOrGroupAdminAccessGuard, UnitLockHeldOrFreeGuard
    ]);
  });

  it('should create the note on the unit of the path, whatever the body names', async () => {
    const dto: CreateUnitRichNoteDto = { unitId: 99, tagId: 'tag', content: 'note' };
    unitRichNoteService.createNote.mockResolvedValue(1);

    expect(await controller.createNote(10, dto)).toBe(1);
    expect(unitRichNoteService.createNote).toHaveBeenCalledWith({ ...dto, unitId: 10 });
  });
});
