import {
  Component, EventEmitter, Input, Output
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { InputTextComponent } from '../../../../components/input-text/input-text.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { CheckForChangesDirective } from '../../directives/check-for-changes.directive';

@Component({
  selector: 'studio-lite-add-review-button',
  templateUrl: './add-review-button.component.html',
  styleUrls: ['./add-review-button.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class AddReviewButtonComponent extends CheckForChangesDirective {
  @Input() selectedReviewId!: number;
  @Input() changed!: boolean;
  @Input() workspaceId!: number;
  @Output() added: EventEmitter<number> = new EventEmitter<number>();
  @Output() changedChange: EventEmitter<boolean> = new EventEmitter<boolean>();

  constructor(
    private inputTextDialog: MatDialog,
    private backendService: WorkspaceBackendService,
    private snackBar: MatSnackBar,
    protected translateService: TranslateService,
    protected confirmDiscardChangesDialog: MatDialog
  ) {
    super();
  }

  addReview() {
    this.checkForChangesAndContinue(this.changed).then(go => {
      if (go) {
        const dialogRef = this.inputTextDialog.open(InputTextComponent, {
          width: '500px',
          data: {
            title: this.translateService.instant('workspace.new-review'),
            default: '',
            okButtonLabel: this.translateService.instant('workspace.save'),
            prompt: this.translateService.instant('workspace.new-review-name'),
            // as the column of the review's name holds; a longer one failed with a server problem (#2133)
            maxLength: 100
          }
        });

        dialogRef.afterClosed()
          .subscribe(result => {
            if (typeof result === 'string') {
              if (result.length) {
                this.backendService.addReview(
                  this.workspaceId,
                  {
                    workspaceId: this.workspaceId,
                    name: result
                  }
                )
                  .subscribe(isOK => {
                    if (typeof isOK === 'number') {
                      // only now: a name dialog cancelled leaves the changes, which stay marked and savable
                      this.changedChange.emit(false);
                      this.added.emit(isOK);
                    } else {
                      this.snackBar
                        .open(this.translateService.instant('workspace.review-not-added'),
                          '',
                          { duration: 3000 });
                    }
                  });
              }
            }
          });
      }
    });
  }
}
