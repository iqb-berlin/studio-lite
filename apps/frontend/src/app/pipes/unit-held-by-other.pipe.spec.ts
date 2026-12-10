import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitHeldByOtherPipe } from './unit-held-by-other.pipe';

describe('UnitHeldByOtherPipe', () => {
  const lock = (unitId: number, ownSession: boolean): UnitLockDto => ({
    unitId, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession
  });
  const pipe = new UnitHeldByOtherPipe();

  it('should name the lock another session holds on the unit', () => {
    expect(pipe.transform(7, [lock(8, false), lock(7, false)])).toEqual(lock(7, false));
  });

  // the unit this session edits is not marked as held
  it('should leave out the lock of this session', () => {
    expect(pipe.transform(7, [lock(7, true)])).toBeUndefined();
  });
});
