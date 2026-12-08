import { Pipe, PipeTransform } from '@angular/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/**
 * The lock another session holds on the unit, if any (#2387): the lists mark such a unit, and whoever is
 * about to delete, move, submit or return it cannot select it. The group admin's table offers to take it
 * from its holder (#2416). The session's own lock is not meant.
 */
@Pipe({
  name: 'unitHeldByOther',
  standalone: true
})
export class UnitHeldByOtherPipe implements PipeTransform {
  // eslint-disable-next-line class-methods-use-this
  transform(unitId: number, locks: UnitLockDto[]): UnitLockDto | undefined {
    return locks.find(lock => lock.unitId === unitId && !lock.ownSession);
  }
}
