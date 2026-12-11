import { Component, OnDestroy } from '@angular/core';
import {
  from, isObservable, Observable, of, Subject
} from 'rxjs';
import { filter, switchMap, takeUntil } from 'rxjs/operators';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';
import { UnitEditStartService } from '../../services/unit-edit-start.service';
import { UnitRoutingCanDeactivateGuard } from '../../guards/unit-routing.guard';

/**
 * Starts and ends the editing of the open unit (#87). Starting is the same as from the band below the header
 * (#2467). Ending asks about unsaved changes, as leaving the unit does, gives the lock back and shows the unit
 * anew, without what was discarded.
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
    private unitEditStart: UnitEditStartService,
    private unitRoutingGuard: UnitRoutingCanDeactivateGuard
  ) {}

  startEditing(): void {
    this.unitEditStart.start();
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
