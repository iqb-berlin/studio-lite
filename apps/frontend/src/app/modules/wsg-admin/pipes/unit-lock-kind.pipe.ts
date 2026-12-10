import { Pipe, PipeTransform } from '@angular/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/**
 * Whose a lock is, as the group admin's table names it (#2445): another person's, the admin's own in this
 * browser -- its tabs share the session --, or the admin's own in another session, another browser.
 *
 * A lock of this browser is not said to be held in another tab, although it mostly is: a tab closed while it
 * edits leaves its lock behind, given back a minute or two later, and over plain HTTP not at all
 * (`ForgottenUnitLocksService`). Another session may, on the other hand, be an earlier one of this browser, logged
 * in anew without logging out; it counts for as long as it was active within the last 30 minutes.
 */
export type UnitLockKind = 'other-person' | 'this-browser' | 'other-browser';

export const unitLockKind = (lock: UnitLockDto, ownUserId: number): UnitLockKind => {
  if (lock.ownSession) return 'this-browser';
  return lock.userId === ownUserId ? 'other-browser' : 'other-person';
};

/** {@link unitLockKind} for the template. */
@Pipe({
  name: 'unitLockKind',
  standalone: true
})
export class UnitLockKindPipe implements PipeTransform {
  // eslint-disable-next-line class-methods-use-this
  transform(lock: UnitLockDto, ownUserId: number): UnitLockKind {
    return unitLockKind(lock, ownUserId);
  }
}
