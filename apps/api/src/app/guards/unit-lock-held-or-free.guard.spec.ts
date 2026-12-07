import { ExecutionContext } from '@nestjs/common';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitLockHeldOrFreeGuard } from './unit-lock-held-or-free.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { WorkspaceUserService } from '../services/workspace-user.service';

describe('UnitLockHeldOrFreeGuard', () => {
  let unitLockService: DeepMocked<UnitLockService>;
  let workspaceUserService: DeepMocked<WorkspaceUserService>;
  let guard: UnitLockHeldOrFreeGuard;

  const context = createMock<ExecutionContext>({
    switchToHttp: () => ({
      getRequest: () => ({ user: { id: 1, sessionId: 'mine' }, params: { workspace_id: '3', unit_id: '7' } })
    })
  });

  beforeEach(() => {
    unitLockService = createMock<UnitLockService>();
    workspaceUserService = createMock<WorkspaceUserService>();
    guard = new UnitLockHeldOrFreeGuard(unitLockService, workspaceUserService);
  });

  it('should ask whoever may write for the lock, as on any change', async () => {
    workspaceUserService.canWrite.mockResolvedValue(true);

    expect(await guard.canActivate(context)).toBe(true);
    expect(workspaceUserService.canWrite).toHaveBeenCalledWith(1, 3);
    expect(unitLockService.requireHeld).toHaveBeenCalledWith(7, 'mine');
    expect(unitLockService.requireNotHeldByOthers).not.toHaveBeenCalled();
  });

  // a group admin without write access cannot take the lock, and still keeps the notes (#87)
  it('should ask a group admin only that no other session holds the unit', async () => {
    workspaceUserService.canWrite.mockResolvedValue(false);

    expect(await guard.canActivate(context)).toBe(true);
    expect(unitLockService.requireNotHeldByOthers).toHaveBeenCalledWith(7, 'mine');
    expect(unitLockService.requireHeld).not.toHaveBeenCalled();
  });
});
