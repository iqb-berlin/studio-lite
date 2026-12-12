import { CanDeactivateFn } from '@angular/router';

/** A page of the workspace's own that holds changes until they are saved. */
export interface LeavablePage {
  /** Whether the page may be left: at once without unsaved changes, else as the user answers. */
  canLeave(): Promise<boolean>;
}

/**
 * Asks a page of the workspace's own before it is left, on every way out of it: another tab, a unit, the
 * row of the overview, the browser's back. In a dialog, closing was refused while something was unsaved.
 */
export const canLeavePage: CanDeactivateFn<LeavablePage> = page => page.canLeave();
