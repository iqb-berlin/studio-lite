import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { unitLockKind } from './unit-lock-kind.pipe';

// #2445: the group admin's table names the admin's own locks as such
describe('unitLockKind', () => {
  const lock = (userId: number, ownSession: boolean): UnitLockDto => ({
    unitId: 1, userId, userName: 'Muster, Erika', acquiredAt: new Date('2026-12-08T09:00:00Z'), ownSession
  });

  it('should name the lock of another person', () => {
    expect(unitLockKind(lock(2, false), 5)).toBe('other-person');
  });

  it('should name the admin\'s own lock in another session as held in another browser', () => {
    expect(unitLockKind(lock(5, false), 5)).toBe('other-browser');
  });

  it('should name a lock of the session as held in this browser', () => {
    expect(unitLockKind(lock(5, true), 5)).toBe('this-browser');
  });
});
