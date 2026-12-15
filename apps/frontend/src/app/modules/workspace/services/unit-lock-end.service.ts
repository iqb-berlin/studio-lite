import { Injectable } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { MatDialog, MatDialogState } from '@angular/material/dialog';
import {
  EMPTY, from, merge, Observable, of
} from 'rxjs';
import {
  distinctUntilChanged, exhaustMap, filter, finalize, ignoreElements, switchMap, take, takeUntil, tap
} from 'rxjs/operators';
import { HeartbeatService } from '../../../services/heartbeat.service';
import { UnitLockNoticeService } from '../../../services/unit-lock-notice.service';
import { UnitLockRefusal, WorkspaceBackendService } from './workspace-backend.service';
import { UnitLockService } from './unit-lock.service';
import { WorkspaceService } from './workspace.service';
import { UnitStoresService } from './unit-stores.service';
import {
  UnitLockDialogChoice,
  UnitLockDialogComponent,
  UnitLockDialogData
} from '../components/unit-lock-dialog/unit-lock-dialog.component';

/**
 * Ends the editing of a unit that the user did not end (#2386).
 *
 * - When the tab turns passive -- 30 minutes without input in this tab --, the open unit's lock is given back and
 *   it is shown for reading. With unsaved changes, nothing is saved unasked (#2505): a question offers to go on
 *   with them or to discard them. Measured in the tab, not in the session: work in another tab keeps the session,
 *   and with it the lock, but nobody edits here (#2414). Until another session has taken the lock, it still
 *   counts, so going on and saving works.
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
      exhaustMap(() => {
        const unitId = this.workspaceService.selectedUnit$.getValue();
        // a save under way is waited for: given back meanwhile, the lock would make the server refuse it
        const saved$ = this.workspaceService.saving() ? from(this.workspaceService.whenSaved()) : of(undefined);
        return saved$.pipe(
          // refused for the lock, the save has ended the editing meanwhile, and the dialog of the refusal says so
          filter(() => this.unitLock.editing() && this.workspaceService.selectedUnit$.getValue() === unitId),
          switchMap(() => (this.unitStores.changed() ? this.askAboutUnsaved(unitId) : this.endEditing(unitId)))
        );
      })
    );
  }

  /** Gives the lock back and shows the unit for reading. Not given back, the editing goes on. */
  private endEditing(unitId: number): Observable<unknown> {
    return this.unitLock.release(unitId).pipe(
      filter(released => released),
      switchMap(() => {
        this.workspaceService.showUnitAnew(unitId);
        return this.openDialog({ reason: 'expired' });
      })
    );
  }

  /**
   * Asks whether to go on with what is unsaved, rather than saving it unasked (#2505). The lock stays meanwhile:
   * until another session takes it, the unit is still this tab's.
   * - While another dialog is open, it does not ask: the question on leaving the unit asks about the same changes,
   *   and any other is to be answered first. The lock stays as it does while the question is open.
   * - Discarding gives the lock back and shows the unit as it is stored.
   * - Going on asks for the locks at once, so that a unit taken meanwhile is told now rather than when saving. It
   *   takes no lock: one given back by whoever took the unit would let the changes overwrite theirs, which the
   *   server refuses (#2384). Closed without an answer -- going back in the browser closes it --, the editing
   *   goes on the same way.
   * - Once the editing ends otherwise -- asking for the locks shows that the unit was taken (#2417), or the server
   *   refused a change for the lock --, the question goes, and the band or the dialog of the refusal says why. It
   *   goes as well when the workspace is left.
   */
  private askAboutUnsaved(unitId: number): Observable<unknown> {
    if (this.dialog.openDialogs.length) return EMPTY;
    const dialogRef = this.dialog.open<UnitLockDialogComponent, UnitLockDialogData, UnitLockDialogChoice>(
      UnitLockDialogComponent,
      { width: '500px', disableClose: true, data: { reason: 'unsaved', unitKey: this.unitLock.unitKey(unitId) } }
    );
    const closed$ = dialogRef.afterClosed();
    const closedWhenEditingEnds$ = this.editing$.pipe(
      // read anew: the stream replays the value its effect last saw, which may be older than the signal's
      filter(() => !this.unitLock.editing()),
      take(1),
      tap(() => dialogRef.close()),
      ignoreElements(),
      takeUntil(closed$)
    );
    const answered$ = closed$.pipe(
      switchMap(choice => {
        if (choice === 'discard') {
          return this.unitLock.release(unitId)
            .pipe(tap(() => this.workspaceService.showUnitAnew(unitId)));
        }
        if (choice === 'continue' || choice === undefined) {
          this.unitLock.refreshLocks();
          return of(true);
        }
        return of(false);
      })
    );
    return merge(closedWhenEditingEnds$, answered$).pipe(
      finalize(() => {
        if (dialogRef.getState() === MatDialogState.OPEN) dialogRef.close();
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
        this.notice.show({ unitId: loss.unitId, unitKey: this.unitLock.unitKey(loss.unitId), lock: loss.lock });
      })
    );
  }

  private editingAgain(): Observable<unknown> {
    return this.editing$.pipe(
      filter(editing => editing),
      tap(() => this.notice.clear())
    );
  }

  /** Opens the dialog and answers once it is closed, however it is closed. */
  private openDialog(data: UnitLockDialogData): Observable<unknown> {
    return this.dialog.open(UnitLockDialogComponent, { width: '400px', data }).afterClosed();
  }
}
