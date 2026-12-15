import { MatDialogRef } from '@angular/material/dialog';
import {
  exhaustMap, filter, from, merge, takeUntil
} from 'rxjs';
import { LeavableDialog } from '../guards/leave-dialog.guard';

/**
 * Lets Esc and a click beside the dialog close it only once it may be left: at once without unsaved changes, else
 * as the user answers. Material's own closing dropped the changes without a word (#2501).
 */
export function closeWhenLeft(dialogRef: MatDialogRef<LeavableDialog>): void {
  dialogRef.disableClose = true;
  merge(
    dialogRef.backdropClick(),
    dialogRef.keydownEvents().pipe(filter(event => event.key === 'Escape'))
  ).pipe(
    // asked once at a time: a second Esc while the question is open asks nothing more
    exhaustMap(() => from(dialogRef.componentInstance.canLeave())),
    filter(mayLeave => mayLeave),
    // closing, it has nothing more to ask: a second Esc meanwhile would ask about what is being discarded
    takeUntil(dialogRef.beforeClosed())
  ).subscribe(() => dialogRef.close());
}
