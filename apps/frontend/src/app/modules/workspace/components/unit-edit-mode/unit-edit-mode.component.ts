import { Component, OnDestroy } from '@angular/core';
import {
  from, isObservable, Observable, of, Subject
} from 'rxjs';
import { filter, switchMap, takeUntil } from 'rxjs/operators';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';
import { UnitRoutingCanDeactivateGuard } from '../../guards/unit-routing.guard';
import { UnitLockDialogComponent, UnitLockDialogData } from '../unit-lock-dialog/unit-lock-dialog.component';

/**
 * Starts and ends the editing of the open unit (#87). Starting takes the unit's lock; another session
 * holding it is named in a dialog, as is another tab of the browser editing it (#2408). Ending asks about
 * unsaved changes, as leaving the unit does, and gives the lock back. Either way the unit is shown anew:
 * started, with what the server holds now -- someone may have saved it while it was only read --, ended,
 * without what was discarded.
 */
@Component({
  selector: 'studio-lite-unit-edit-mode',
  templateUrl: './unit-edit-mode.component.html',
  styleUrls: ['./unit-edit-mode.component.scss'],
  imports: [MatButton, MatIcon, MatTooltip, TranslateModule]
})
export class UnitEditModeComponent implements OnDestroy {
  private ngUnsubscribe = new Subject<void>();

  constructor(
    public unitLock: UnitLockService,
    private workspaceService: WorkspaceService,
    private unitRoutingGuard: UnitRoutingCanDeactivateGuard,
    private dialog: MatDialog
  ) {}

  startEditing(): void {
    const unitId = this.workspaceService.selectedUnit$.getValue();
    this.unitLock.acquire(unitId)
      .pipe(takeUntil(this.ngUnsubscribe))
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

  endEditing(): void {
    const unitId = this.workspaceService.selectedUnit$.getValue();
    UnitEditModeComponent.asObservable(this.unitRoutingGuard.canDeactivate())
      .pipe(
        filter(mayEnd => mayEnd),
        switchMap(() => this.unitLock.release(unitId)),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(() => this.workspaceService.showUnitAnew(unitId));
  }

  private static asObservable(answer: Observable<boolean> | Promise<boolean> | boolean): Observable<boolean> {
    if (isObservable(answer)) return answer;
    return answer instanceof Promise ? from(answer) : of(answer);
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
