import {
  Component, EventEmitter, Input, Output
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { compareText } from '@studio-lite/shared-code';
import { finalize } from 'rxjs';
import { InputTextComponent } from '../../../../components/input-text/input-text.component';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { unitGroupAsWritten } from '../../utils/unit-group.utils';

@Component({
  selector: 'studio-lite-new-group-button',
  templateUrl: './new-group-button.component.html',
  styleUrls: ['./new-group-button.component.scss'],
  imports: [MatIconButton, MatTooltip, MatIcon, TranslateModule]
})
export class NewGroupButtonComponent {
  constructor(
    private inputTextDialog: MatDialog,
    public workspaceService: WorkspaceService,
    private backendService: WorkspaceBackendService,
    private snackBar: MatSnackBar,
    private translateService: TranslateService
  ) {}

  @Input() disabled!: boolean;
  @Output() groupNameChange: EventEmitter<string> = new EventEmitter<string>();

  newGroup() {
    const dialogRef = this.inputTextDialog.open(InputTextComponent, {
      width: '500px',
      data: {
        title: this.translateService.instant('workspace.new-group'),
        default: '',
        okButtonLabel: this.translateService.instant('workspace.save'),
        prompt: this.translateService.instant('workspace.group-name'),
        maxLength: WorkspaceService.unitGroupNameMaxLength
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (typeof result === 'string') {
        const unitGroups = this.workspaceService.workspaceSettings.unitGroups || [];
        // A group there is, also typed in another case, is chosen as it is written: the server would add nothing,
        // and the dialog closed without a word (#2566)
        const group = unitGroupAsWritten(unitGroups, result);
        if (unitGroups.includes(group)) {
          this.groupNameChange.emit(group);
        } else {
          // A workspace built meanwhile asks for the settings only once these are saved (#2243). The group alone,
          // as "Gruppen verwalten" adds one: with all the settings it was for the group admin only (#2566).
          this.workspaceService.beginSettingsSave();
          this.backendService.addUnitGroup(this.workspaceService.selectedWorkspaceId, result).pipe(
            finalize(() => this.workspaceService.endSettingsSave())
          ).subscribe(isOK => {
            if (!isOK) {
              this.snackBar.open(
                this.translateService.instant('workspace.group-not-saved'),
                this.translateService.instant('workspace.error'),
                { duration: 3000 });
            } else {
              // taken over only once saved: refused, it stayed in the select and the next save took it along (#2502);
              // into the list as it is now, which may hold a group a new unit brought meanwhile
              const unitGroupsNow = this.workspaceService.workspaceSettings.unitGroups || [];
              if (unitGroupsNow.indexOf(result) < 0) {
                this.workspaceService.updateWorkspaceSettings({
                  unitGroups: [...unitGroupsNow, result].sort(compareText)
                });
              }
              this.snackBar.open(
                this.translateService.instant('workspace.group-saved'),
                '',
                { duration: 1000 });
              this.groupNameChange.emit(result);
            }
          });
        }
      }
    });
  }
}
