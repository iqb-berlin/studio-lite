import { Directive } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { MatDialog } from '@angular/material/dialog';
import { TranslateService } from '@ngx-translate/core';

@Directive({
  selector: '[studioLiteCheckForChanges]',
  standalone: false
})
export abstract class CheckForChangesDirective {
  protected abstract confirmDiscardChangesDialog: MatDialog;
  protected abstract translateService: TranslateService;

  /** Asks whether to discard the changes, if there are any, in the words of `content`, a key of the texts. */
  async checkForChangesAndContinue(changed: boolean, content = 'workspace.reject-review-continue'): Promise<boolean> {
    if (!changed) return true;
    const dialogResult = await lastValueFrom(this.confirmDiscardChangesDialog
      .open(ConfirmDialogComponent, {
        width: '400px',
        data: <ConfirmDialogData>{
          title: this.translateService.instant('workspace.reject-changes'),
          content: this.translateService.instant(content),
          confirmButtonLabel: this.translateService.instant('workspace.reject'),
          showCancel: true
        }
      }).afterClosed());
    return dialogResult === true;
  }
}
