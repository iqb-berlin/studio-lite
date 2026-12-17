import {
  Component, EventEmitter, Input, Output
} from '@angular/core';
import { ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { MatDialog } from '@angular/material/dialog';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { InputTextComponent } from '../../../../components/input-text/input-text.component';
import { WorkspaceService } from '../../services/workspace.service';
import { CheckForChangesDirective } from '../../directives/check-for-changes.directive';

/** The actions on the unit group chosen: renaming and deleting it. A new one is added beside the list. */
@Component({
  selector: 'studio-lite-group-menu',
  templateUrl: './group-menu.component.html',
  styleUrls: ['./group-menu.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class GroupMenuComponent extends CheckForChangesDirective {
  @Input() selectedGroup!: string;
  /** Units ticked or unticked for the selected group and not saved: a renamed group drops them (#2501). */
  @Input() changed = false;

  // Both name the group the dialog was opened for: the page may have gone to another one meanwhile, as that one is
  // gone.
  @Output() groupRenamed = new EventEmitter<{ group: string; name: string }>();
  @Output() groupDeleted = new EventEmitter<string>();

  constructor(
    private dialog: MatDialog,
    protected translateService: TranslateService,
    protected confirmDiscardChangesDialog: MatDialog
  ) {
    super();
  }

  async renameGroup() {
    // greyed out, the button still takes clicks: disabledInteractive keeps its tooltip
    if (!this.selectedGroup) return;
    if (!await this.checkForChangesAndContinue(this.changed, 'workspace.reject-group-continue')) return;
    const group = this.selectedGroup;
    const dialogRef = this.dialog.open(InputTextComponent, {
      width: '500px',
      data: {
        title: this.translateService.instant('workspace.rename-unit-group'),
        default: group,
        okButtonLabel: this.translateService.instant('save'),
        prompt: this.translateService.instant('workspace.group-name'),
        maxLength: WorkspaceService.unitGroupNameMaxLength
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (typeof result === 'string') {
        this.groupRenamed.emit({ group, name: result });
      }
    });
  }

  deleteGroup() {
    // greyed out, the button still takes clicks: disabledInteractive keeps its tooltip
    if (!this.selectedGroup) return;
    const group = this.selectedGroup;
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: <ConfirmDialogData>{
        title: this.translateService.instant('workspace.delete-unit-group'),
        content: this.translateService
          .instant('workspace.confirm-delete-unit-group', { group }),
        confirmButtonLabel: this.translateService.instant('delete'),
        showCancel: true
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result === true) {
        this.groupDeleted.emit(group);
      }
    });
  }
}
