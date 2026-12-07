import { ExecutionContext } from '@nestjs/common';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitLockHeldGuard } from './unit-lock-held.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { UnitLockedException } from '../exceptions/unit-locked.exception';

describe('UnitLockHeldGuard', () => {
  let unitLockService: DeepMocked<UnitLockService>;
  let guard: UnitLockHeldGuard;

  const context = createMock<ExecutionContext>({
    switchToHttp: () => ({
      getRequest: () => ({ user: { id: 1, sessionId: 'mine' }, params: { workspace_id: '3', unit_id: '7' } })
    })
  });

  beforeEach(() => {
    unitLockService = createMock<UnitLockService>();
    guard = new UnitLockHeldGuard(unitLockService);
  });

  it('should ask whether the session of the token holds the lock of the unit in the path', async () => {
    unitLockService.requireHeld.mockResolvedValue(undefined);

    expect(await guard.canActivate(context)).toBe(true);
    expect(unitLockService.requireHeld).toHaveBeenCalledWith(7, 'mine');
  });

  it('should pass the refusal on', async () => {
    unitLockService.requireHeld.mockRejectedValue(new UnitLockedException({ unitId: 7 }));

    await expect(guard.canActivate(context)).rejects.toThrow(UnitLockedException);
  });
});
