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

/** The actions on the unit group chosen: renaming and deleting it. A new one is added beside the list. */
@Component({
  selector: 'studio-lite-group-menu',
  templateUrl: './group-menu.component.html',
  styleUrls: ['./group-menu.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class GroupMenuComponent {
  @Input() selectedGroup!: string;

  @Output() groupRenamed: EventEmitter<string> = new EventEmitter<string>();
  @Output() groupDeleted: EventEmitter<void> = new EventEmitter<void>();

  constructor(
    private dialog: MatDialog,
    private translateService: TranslateService
  ) {}

  renameGroup() {
    // greyed out, the button still takes clicks: disabledInteractive keeps its tooltip
    if (!this.selectedGroup) return;
    const dialogRef = this.dialog.open(InputTextComponent, {
      width: '500px',
      data: {
        title: this.translateService.instant('workspace.rename-unit-group'),
        default: this.selectedGroup,
        okButtonLabel: this.translateService.instant('save'),
        prompt: this.translateService.instant('workspace.group-name'),
        maxLength: WorkspaceService.unitGroupNameMaxLength
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (typeof result === 'string') {
        this.groupRenamed.emit(result || '');
      }
    });
  }

  deleteGroup() {
    // greyed out, the button still takes clicks: disabledInteractive keeps its tooltip
    if (!this.selectedGroup) return;
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: <ConfirmDialogData>{
        title: this.translateService.instant('workspace.delete-unit-group'),
        content: this.translateService
          .instant('workspace.confirm-delete-unit-group', { group: this.selectedGroup }),
        confirmButtonLabel: this.translateService.instant('delete'),
        showCancel: true
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result === true) {
        this.groupDeleted.emit();
      }
    });
  }
}
