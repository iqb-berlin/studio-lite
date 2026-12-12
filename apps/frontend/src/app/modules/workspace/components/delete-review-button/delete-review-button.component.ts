import {
  Component, EventEmitter, Input, Output
} from '@angular/core';
import { ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { AppService } from '../../../../services/app.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';

@Component({
  selector: 'studio-lite-delete-review-button',
  templateUrl: './delete-review-button.component.html',
  styleUrls: ['./delete-review-button.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class DeleteReviewButtonComponent {
  @Input() selectedReviewId!: number;
  @Input() workspaceId!: number;
  @Output() deleted: EventEmitter<null> = new EventEmitter<null>();
  @Output() changedChange: EventEmitter<boolean> = new EventEmitter<boolean>();

  constructor(
    public appService: AppService,
    private backendService: WorkspaceBackendService,
    private snackBar: MatSnackBar,
    protected translateService: TranslateService,
    private confirmDiscardChangesDialog: MatDialog
  ) {}

  deleteReview() {
    // greyed out, the button still takes clicks: disabledInteractive keeps its tooltip
    if (!this.selectedReviewId) return;
    const dialogRef = this.confirmDiscardChangesDialog
      .open(ConfirmDialogComponent, {
        width: '400px',
        data: <ConfirmDialogData>{
          title: this.translateService.instant('workspace.delete-review'),
          content: this.translateService.instant('workspace.delete-review-continue'),
          confirmButtonLabel: this.translateService.instant('workspace.delete'),
          showCancel: true
        }
      });

    dialogRef.afterClosed()
      .subscribe(result => {
        // only the delete button confirms; Esc, a click beside the dialog or navigation give undefined
        if (result === true) {
          this.changedChange.emit(false);
          this.appService.dataLoading = true;
          this.backendService.deleteReview(
            this.workspaceId,
            this.selectedReviewId
          ).subscribe(ok => {
            this.selectedReviewId = 0;
            this.appService.dataLoading = false;
            if (ok) {
              this.deleted.emit();
            } else {
              this.snackBar
                .open(this.translateService.instant('workspace.review-not-deleted'),
                  this.translateService.instant('workspace.error'),
                  { duration: 3000 });
            }
          });
        }
      });
  }
}
