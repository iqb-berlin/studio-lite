import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { from, Observable, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { UnitRoutingCanDeactivateGuard } from './unit-routing.guard';

/** A dialog of the workspace that holds changes until they are saved. */
export interface LeavableDialog {
  /** Whether the dialog may be left: at once without unsaved changes, else as the user answers. */
  canLeave(): Promise<boolean>;
}

const isLeavable = (component: unknown): component is LeavableDialog => (
  typeof (component as Partial<LeavableDialog> | null)?.canLeave === 'function'
);

/**
 * Asks the open dialogs that hold unsaved changes, one after the other, and closes them once all may be left.
 * They stay open on navigation (`closeOnNavigation: false`): closed by it, they dropped the changes without a
 * word when the browser went back (#2501).
 */
export async function leaveDialogs(dialog: MatDialog): Promise<boolean> {
  const leavable = dialog.openDialogs.filter(ref => isLeavable(ref.componentInstance));
  const mayLeave = await leavable.reduce<Promise<boolean>>(
    async (asked, ref) => (await asked) && (ref.componentInstance as LeavableDialog).canLeave(),
    Promise.resolve(true)
  );
  if (mayLeave) leavable.forEach(ref => ref.close());
  return mayLeave;
}

/** Leaving the workspace without a unit: the dialogs open over it are asked first (#2501). */
export const canLeaveDialogs: CanDeactivateFn<unknown> = () => leaveDialogs(inject(MatDialog));

/**
 * Leaving a unit: the dialogs open over it are asked first, then the unit. Guards of one route run at the same
 * time, so as two guards, both would ask at once.
 */
export const canLeaveDialogsAndUnit: CanDeactivateFn<unknown> = (): Observable<boolean> => {
  const unitGuard = inject(UnitRoutingCanDeactivateGuard);
  return from(leaveDialogs(inject(MatDialog))).pipe(
    switchMap(mayLeave => (mayLeave ? unitGuard.canDeactivate() : of(false)))
  );
};
