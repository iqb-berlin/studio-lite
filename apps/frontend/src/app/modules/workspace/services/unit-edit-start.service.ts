import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { UnitLockService } from './unit-lock.service';
import { WorkspaceService } from './workspace.service';
import { UnitLockDialogComponent, UnitLockDialogData } from '../components/unit-lock-dialog/unit-lock-dialog.component';

/**
 * Starts the editing of the open unit (#87), as "Bearbeiten" asks for it in the bar above the unit list and in the
 * band below the header (#2467). Starting takes the unit's lock; another session holding it is named in a dialog, as
 * is another tab of the browser editing it (#2408). Granted, the unit is shown anew, with what the server holds now:
 * someone may have saved it while it was only read.
 */
@Injectable({
  providedIn: 'root'
})
export class UnitEditStartService {
  constructor(
    private unitLock: UnitLockService,
    private workspaceService: WorkspaceService,
    private dialog: MatDialog
  ) {}

  /**
   * Asks for the lock of the open unit. The answer comes once, and as null if the unit was left meanwhile: the lock
   * is not acted on then. Nothing is asked while the next unit's locks are: the band still names the unit before
   * then, whose lock would be held unseen, and the bar offers no "Bearbeiten".
   */
  start(): void {
    if (!this.unitLock.locksLoaded()) return;
    const unitId = this.workspaceService.selectedUnit$.getValue();
    this.unitLock.acquire(unitId)
      .subscribe(answer => {
        // a failure of another kind is in the error box already
        if (!answer) return;
        if (answer !== 'other-tab' && answer.granted) {
          this.workspaceService.showUnitAnew(unitId);
        } else {
          const data: UnitLockDialogData = answer === 'other-tab' ?
            { reason: 'other-tab' } :
            { reason: 'held', lock: answer.lock };
          this.dialog.open(UnitLockDialogComponent, { width: '400px', data });
        }
      });
  }
}
