import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { unitLockOf } from './unit-lock-of.pipe';

describe('unitLockOf', () => {
  const lock = (unitId: number, ownSession: boolean): UnitLockDto => ({
    unitId, userId: 5, userName: 'Muster, Erika', acquiredAt: new Date('2026-12-08T09:00:00Z'), ownSession
  });

  // #2445: the group admin's table shows the locks of the admin's own session as well
  it('should answer the lock of the unit, also one of the own session', () => {
    const locks = [lock(1, false), lock(2, true)];
    expect(unitLockOf(2, locks)).toBe(locks[1]);
    expect(unitLockOf(3, locks)).toBeUndefined();
  });
});
