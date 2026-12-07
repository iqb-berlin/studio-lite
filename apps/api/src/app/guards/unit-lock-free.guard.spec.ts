import { ExecutionContext } from '@nestjs/common';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitLockFreeGuard } from './unit-lock-free.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { UnitLockedException } from '../exceptions/unit-locked.exception';

describe('UnitLockFreeGuard', () => {
  let unitLockService: DeepMocked<UnitLockService>;
  let guard: UnitLockFreeGuard;

  const context = createMock<ExecutionContext>({
    switchToHttp: () => ({
      getRequest: () => ({ user: { id: 1, sessionId: 'mine' }, params: { workspace_id: '3', unit_id: '7' } })
    })
  });

  beforeEach(() => {
    unitLockService = createMock<UnitLockService>();
    guard = new UnitLockFreeGuard(unitLockService);
  });

  it('should ask whether another session holds the unit in the path', async () => {
    unitLockService.requireNotHeldByOthers.mockResolvedValue(undefined);

    expect(await guard.canActivate(context)).toBe(true);
    expect(unitLockService.requireNotHeldByOthers).toHaveBeenCalledWith(7, 'mine');
  });

  it('should pass the refusal on', async () => {
    unitLockService.requireNotHeldByOthers.mockRejectedValue(new UnitLockedException({ unitId: 7 }));

    await expect(guard.canActivate(context)).rejects.toThrow(UnitLockedException);
  });
});
