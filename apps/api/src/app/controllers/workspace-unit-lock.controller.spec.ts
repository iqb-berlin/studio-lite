import { WorkspaceUnitLockController } from './workspace-unit-lock.controller';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkspaceGuard } from '../guards/workspace.guard';
import { WorkspaceAccessGuard } from '../guards/workspace-access.guard';
import { WriteAccessGuard } from '../guards/write-access.guard';
import { UnitInWorkspaceGuard } from '../guards/unit-in-workspace.guard';
import { BACKGROUND_REQUEST_KEY } from '../decorators/background-request.decorator';

describe('WorkspaceUnitLockController', () => {
  it('should take write access to lock a unit of the workspace', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitLockController.prototype.acquire)).toEqual([
      JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WriteAccessGuard
    ]);
  });

  it('should let anyone with access to the workspace give a lock back and list the locks', () => {
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitLockController.prototype.release)).toEqual([
      JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WorkspaceAccessGuard
    ]);
    expect(Reflect.getMetadata('__guards__', WorkspaceUnitLockController.prototype.findAll)).toEqual([
      JwtAuthGuard, WorkspaceGuard, WorkspaceAccessGuard
    ]);
  });

  // Asked for with every load of the unit list: counted as activity, it would keep its own session active.
  it('should not count listing the locks as activity', () => {
    expect(Reflect.getMetadata(BACKGROUND_REQUEST_KEY, WorkspaceUnitLockController.prototype.findAll))
      .toBe('always');
  });
});
