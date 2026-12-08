import { Injectable } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import {
  from, merge, Observable, of
} from 'rxjs';
import {
  distinctUntilChanged, exhaustMap, filter, switchMap, tap
} from 'rxjs/operators';
import { HeartbeatService } from '../../../services/heartbeat.service';
import { UnitLockNoticeService } from '../../../services/unit-lock-notice.service';
import { UnitLockRefusal, WorkspaceBackendService } from './workspace-backend.service';
import { UnitLockService } from './unit-lock.service';
import { WorkspaceService } from './workspace.service';
import { UnitStoresService } from './unit-stores.service';
import {
  UnitLockDialogComponent,
  UnitLockDialogData
} from '../components/unit-lock-dialog/unit-lock-dialog.component';

/**
 * Ends the editing of a unit that the user did not end (#2386).
 *
 * - When the tab turns passive -- 30 minutes without input in this tab --, the open unit is saved if
 *   anything is unsaved, its lock is given back and it is shown for reading. Measured in the tab, not in
 *   the session: work in another tab keeps the session, and with it the lock, but nobody edits here
 *   (#2414). Until another session has taken the lock, it still counts, so saving works.
 * - When the server refuses a change because this session does not hold the lock -- another session took
 *   it while the computer slept, say --, nothing can be saved any more. A dialog names who edits the unit
 *   now, and the unit is shown as it is stored.
 * - When asking for the locks shows that the unit was taken from this tab -- by another session, or by the
 *   group admin (#2416) --, the unit is shown as it is stored, and a band below the header says so (#2417).
 *   The band stays until it is closed or this tab edits a unit again.
 */
@Injectable({
  providedIn: 'root'
})
export class UnitLockEndService {
  constructor(
    private heartbeatService: HeartbeatService,
    private backendService: WorkspaceBackendService,
    private unitLock: UnitLockService,
    private workspaceService: WorkspaceService,
    private unitStores: UnitStoresService,
    private dialog: MatDialog,
    private notice: UnitLockNoticeService
  ) {
    this.editing$ = toObservable(unitLock.editing);
  }

  private readonly editing$: Observable<boolean>;

  /** Ends the editing as described for as long as it is subscribed to: while the workspace is open. */
  watch(): Observable<unknown> {
    return merge(this.passiveEditing(), this.refusals(), this.losses(), this.editingAgain());
  }

  private passiveEditing(): Observable<unknown> {
    return this.heartbeatService.tabPassive$.pipe(
      distinctUntilChanged(),
      filter(passive => passive && this.unitLock.editing()),
      exhaustMap(() => this.endEditing(this.workspaceService.selectedUnit$.getValue()))
    );
  }

  /**
   * Saves what is unsaved and gives the lock back. Not saved, the editing goes on: a refusal for the lock
   * shows its own dialog, any other failure is in the error box, and the changes are not to be lost.
   */
  private endEditing(unitId: number): Observable<unknown> {
    const changed = this.unitStores.changed();
    const saved$ = changed ? from(this.workspaceService.saveUnitData()) : of(true);
    return saved$.pipe(
      filter(saved => saved),
      switchMap(() => this.unitLock.release(unitId)),
      filter(released => released),
      switchMap(() => {
        this.workspaceService.showUnitAnew(unitId);
        return this.openDialog({ reason: 'expired', saved: changed });
      })
    );
  }

  /**
   * A refusal changes who holds the unit at once; the dialog is shown once for refusals that come
   * together, such as a note saved again from the dialog that reopens after the refusal.
   */
  private refusals(): Observable<unknown> {
    return this.backendService.lockRefusals$.pipe(
      tap(refusal => this.unitLock.noteRefused(refusal.unitId, refusal.lock)),
      exhaustMap(refusal => this.showRefusal(refusal))
    );
  }

  private showRefusal(refusal: UnitLockRefusal): Observable<unknown> {
    return this.openDialog({ reason: 'lost', lock: refusal.lock }).pipe(
      tap(() => this.workspaceService.showUnitAnew(refusal.unitId))
    );
  }

  private losses(): Observable<unknown> {
    return this.unitLock.lost$.pipe(
      tap(loss => {
        this.workspaceService.showUnitAnew(loss.unitId);
        this.notice.show({ unitKey: this.keyOf(loss.unitId), lock: loss.lock });
      })
    );
  }

  private editingAgain(): Observable<unknown> {
    return this.editing$.pipe(
      filter(editing => editing),
      tap(() => this.notice.clear())
    );
  }

  private keyOf(unitId: number): string {
    return Object.values(this.workspaceService.units()).flat().find(unit => unit.id === unitId)?.key ?? '';
  }

  /** Opens the dialog and answers once it is closed, however it is closed. */
  private openDialog(data: UnitLockDialogData): Observable<unknown> {
    return this.dialog.open(UnitLockDialogComponent, { width: '400px', data }).afterClosed();
  }
}
