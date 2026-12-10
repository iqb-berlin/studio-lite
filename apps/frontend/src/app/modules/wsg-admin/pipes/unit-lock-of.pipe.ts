import { Pipe, PipeTransform } from '@angular/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/**
 * The lock of the unit, whoever holds it: the group admin's table shows the admin's own locks as well (#2445),
 * where the workspace's lists show only those of others (`UnitHeldByOtherPipe`).
 */
export const unitLockOf = (unitId: number, locks: UnitLockDto[]): UnitLockDto | undefined => locks
  .find(lock => lock.unitId === unitId);

/** {@link unitLockOf} for the template. */
@Pipe({
  name: 'unitLockOf',
  standalone: true
})
export class UnitLockOfPipe implements PipeTransform {
  // eslint-disable-next-line class-methods-use-this
  transform(unitId: number, locks: UnitLockDto[]): UnitLockDto | undefined {
    return unitLockOf(unitId, locks);
  }
}
