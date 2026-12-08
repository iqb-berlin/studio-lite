import { inject, Injectable } from '@angular/core';
import {
  defer, EMPTY, firstValueFrom, from, fromEvent, merge, Observable, timer
} from 'rxjs';
import {
  distinctUntilChanged, exhaustMap, filter, map, startWith, switchMap, tap
} from 'rxjs/operators';
import { UNIT_LOCKS_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { AppService } from './app.service';
import { BackendService } from './backend.service';
import { TabLockService } from './tab-lock.service';

/**
 * How long none of the tabs must have held a lock before it is given back: a reloaded tab takes it again within
 * seconds. Less than the minute between two askings, so that the second finding gives it back: measured when the
 * answers come, the second can come a few milliseconds sooner after the first, and a whole minute would then wait
 * another round (#2414).
 */
export const FORGOTTEN_UNIT_LOCK_GRACE_MS = 50 * 1000;

/**
 * Gives back the session's edit locks that none of its tabs holds (#2414). A tab gives its lock back when
 * it leaves the unit; one closed while it edits, or one whose giving back failed, cannot. Its lock would
 * count for as long as the session is active, and with work in another part of the studio that can be all
 * day long.
 *
 * Which tab holds which lock, the tabs tell each other through the browser's locks ({@link TabLockService}).
 * Without them nothing is given back: no tab could tell whether another one edits the unit. A lock is given
 * back while this tab holds the unit's browser lock, so that no tab opens the unit for editing meanwhile.
 */
@Injectable({
  providedIn: 'root'
})
export class ForgottenUnitLocksService {
  private readonly appService = inject(AppService);
  private readonly backendService = inject(BackendService);
  private readonly tabLocks = inject(TabLockService);
  // the units whose lock no tab held when asked, each with the time that was first found
  private readonly unheldSince = new Map<number, number>();

  /**
   * Asks every minute while someone is logged in and the tab is visible, and at once when it is shown
   * again. A lock is given back once two askings in a row, the grace apart, have found that no tab holds it.
   */
  watch(): Observable<unknown> {
    return defer(() => merge(
      // what was found belongs to the login before: a lock of the next one is not to go back at its first finding
      this.appService.authDataChanged.pipe(tap(() => this.unheldSince.clear())),
      fromEvent(document, 'visibilitychange').pipe(
        map(() => document.visibilityState === 'visible'),
        startWith(document.visibilityState === 'visible'),
        distinctUntilChanged(),
        switchMap(visible => (visible ? timer(0, UNIT_LOCKS_POLL_INTERVAL_MS) : EMPTY)),
        filter(() => (this.appService.authData?.userId || 0) > 0 && TabLockService.canTellTabsApart()),
        exhaustMap(() => this.giveBackUnheld())
      )
    ));
  }

  private giveBackUnheld(): Observable<unknown> {
    return this.backendService.getOwnUnitLocks().pipe(
      switchMap(unitIds => (unitIds ? from(this.unheld(unitIds)) : EMPTY)),
      switchMap(unheld => {
        const due = this.dueOf(unheld);
        return merge(...due.map(unitId => from(this.tabLocks.whileUnheld(
          unitId,
          () => firstValueFrom(this.backendService.releaseOwnUnitLock(unitId))
        )).pipe(
          tap(released => {
            if (released) this.unheldSince.delete(unitId);
          })
        )));
      })
    );
  }

  /** Of the session's locks, those that neither this tab nor another one holds. */
  private unheld(unitIds: number[]): Promise<number[]> {
    const held = this.tabLocks.held();
    const others = unitIds.filter(unitId => !held.has(unitId));
    return this.tabLocks.heldElsewhere(others)
      .then(heldElsewhere => others.filter(unitId => !heldElsewhere.has(unitId)));
  }

  /**
   * Notes when each lock was first found unheld, and answers those that have been for long enough. Measured
   * with the clock of the browser: only the time between two findings counts, and the server's clock, which
   * every answer sets anew, may move in between.
   */
  private dueOf(unheld: number[]): number[] {
    const now = Date.now();
    [...this.unheldSince.keys()]
      .filter(unitId => !unheld.includes(unitId))
      .forEach(unitId => this.unheldSince.delete(unitId));
    return unheld.filter(unitId => {
      const since = this.unheldSince.get(unitId);
      if (since === undefined) {
        this.unheldSince.set(unitId, now);
        return false;
      }
      return now - since >= FORGOTTEN_UNIT_LOCK_GRACE_MS;
    });
  }
}
