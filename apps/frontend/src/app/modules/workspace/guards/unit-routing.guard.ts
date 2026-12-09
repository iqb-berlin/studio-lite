import { Injectable } from '@angular/core';
import { from, Observable, of } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { switchMap, map } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { SaveOrDiscardComponent } from '../components/save-or-discard/save-or-discard.component';
import { WorkspaceService } from '../services/workspace.service';
import { UnitStoresService } from '../services/unit-stores.service';
import { UnitLockService } from '../services/unit-lock.service';
import { ConfirmDialogData } from '../models/confirm-dialog.interface';

/**
 * Stops unsaved work from being lost when a unit is left: it asks whether to save, discard or stay,
 * and only lets the navigation through once that is answered. Saving from here reports its outcome,
 * so a failed save keeps the user on the unit rather than dropping the changes silently.
 *
 * Only asked of the session editing the unit (#87); whoever only reads it has nothing to save, and a unit
 * already left -- the next one is being opened -- had its changes saved or discarded on the way out. A form
 * the studio considers incomplete is offered with a warning rather than refused -- the unit may be saved
 * half-finished, and a key that only breaks the format rules is one that units in use carry (#1842).
 * Saving is refused only as the save button refuses it: for a key that is taken, too long or empty (#2127).
 * While a save is under way, it waits for the save and asks only about what is unsaved then: the changes
 * being saved are no longer the user's to discard (#2434).
 */
@Injectable({
  providedIn: 'root'
})
export class UnitRoutingCanDeactivateGuard {
  constructor(
    public confirmDialog: MatDialog,
    private snackBar: MatSnackBar,
    public workspaceService: WorkspaceService,
    private unitStores: UnitStoresService,
    private translateService: TranslateService,
    private unitLock: UnitLockService
  ) { }

  canDeactivate(): Observable<boolean> | Promise<boolean> | boolean {
    if (this.workspaceService.saving()) {
      return from(this.workspaceService.whenSaved()).pipe(switchMap(() => this.askIfUnsaved()));
    }
    return this.askIfUnsaved();
  }

  private askIfUnsaved(): Observable<boolean> {
    if (this.unitStores.changed() && this.unitLock.editsShownUnit()) {
      const isValid = this.workspaceService.isValidFormKey.value;
      const hasWarning = !isValid;
      const content = isValid ?
        this.translateService.instant('workspace.save-unit-data-changes') :
        this.translateService.instant('workspace.save-unit-data-changes-warning');

      const dialogRef = this.confirmDialog.open(SaveOrDiscardComponent, {
        width: '500px',
        data: <ConfirmDialogData> {
          title: this.translateService.instant('workspace.save'),
          content: content,
          confirmButtonLabel: this.translateService.instant('workspace.save'),
          confirmButtonReturn: 'YES',
          confirmButton2Label: this.translateService.instant('workspace.reject-changes-label'),
          confirmButton2Return: 'NO',
          warning: hasWarning,
          confirmButtonDisabled: this.workspaceService.unitKeyRefused()
        }
      });
      return dialogRef.afterClosed().pipe(
        switchMap(result => {
          switch (result) {
            case false:
              return of(false);

            case 'NO':
              return of(true);

            case 'YES':
              return from(this.workspaceService.saveUnitData()).pipe(
                map(saveResult => {
                  const message = saveResult ?
                    this.translateService.instant(
                      'workspace.unit-saved'
                    ) :
                    this.translateService.instant(
                      'workspace.unit-not-saved'
                    );
                  this.snackBar.open(message, '', { duration: 1000 });
                  return saveResult;
                })
              );

            default:
              return of(false);
          }
        })
      );
    }
    return of(true);
  }
}
