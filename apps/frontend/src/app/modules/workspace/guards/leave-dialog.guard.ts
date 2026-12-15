import { inject } from '@angular/core';
import { CanDeactivateFn, ChildrenOutletContexts, PRIMARY_OUTLET } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { from, Observable, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { UnitRoutingCanDeactivateGuard } from './unit-routing.guard';

/** A dialog of the workspace, or a page of its own shown as a tab, that holds changes until they are saved. */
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

// what the router shows down its primary outlets, the outermost first
const shownComponents = (contexts: ChildrenOutletContexts): unknown[] => {
  const context = contexts.getContext(PRIMARY_OUTLET);
  if (!context) return [];
  const shown = context.outlet?.isActivated ? [context.outlet.component] : [];
  return [...shown, ...shownComponents(context.children)];
};

/**
 * Asks the pages the router shows that hold changes until they are saved, as a tab of the workspace does: for a way
 * out that passes the router and its guards by, as reloading the page in another language does.
 */
export async function leaveShownPages(contexts: ChildrenOutletContexts): Promise<boolean> {
  return shownComponents(contexts).filter(isLeavable).reduce<Promise<boolean>>(
    async (asked, page) => (await asked) && page.canLeave(),
    Promise.resolve(true)
  );
}

/**
 * Leaving a page of the workspace's own that holds nothing unsaved, as the overview: the dialogs open over it are
 * asked (#2501).
 */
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

/**
 * Leaving a page of the workspace's own that holds changes until they are saved, such as the reviews or the unit
 * groups, on every way out of it: another tab, a unit, the row of the overview, the browser's back. The dialogs open
 * over it are asked first, then the page, for the same reason as with a unit.
 */
export const canLeaveDialogsAndPage: CanDeactivateFn<LeavableDialog> = page => {
  const dialog = inject(MatDialog);
  return leaveDialogs(dialog).then(mayLeave => mayLeave && page.canLeave());
};
