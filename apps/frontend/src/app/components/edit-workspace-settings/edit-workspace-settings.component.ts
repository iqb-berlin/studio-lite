import { Component, Inject, signal } from '@angular/core';
import {
  MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose
} from '@angular/material/dialog';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { TranslateModule } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { WorkspaceService } from '../../modules/workspace/services/workspace.service';
import { WorkspaceSettingsFormComponent } from '../workspace-settings-form/workspace-settings-form.component';

type SelectedRow = {
  id: number,
  groupId: number,
  name: string,
  unitsCount: number,
};

/**
 * The settings of a workspace in a dialog, for the group administration and for the workspace menu: it closes with
 * the settings as edited for whoever opened it to save them, or with `false`. The workspace shows the same form on
 * a page of its own as well.
 */
@Component({
  selector: 'studio-lite-edit-workspace-settings',
  templateUrl: './edit-workspace-settings.component.html',
  styleUrls: ['./edit-workspace-settings.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, MatDialogClose, TranslateModule,
    WorkspaceSettingsFormComponent
  ]
})
export class EditWorkspaceSettingsComponent {
  /** What the dialog closes with when saved: the settings as given until the form has changed them. */
  readonly edited = signal<WorkspaceSettingsDto>({} as WorkspaceSettingsDto);
  readonly groupId: number;

  constructor(
    workspaceService: WorkspaceService,
    @Inject(MAT_DIALOG_DATA) public data: { settings: WorkspaceSettingsDto, selectedRow: SelectedRow }
  ) {
    this.edited.set({ ...data.settings });
    this.groupId = data.selectedRow?.groupId || workspaceService.groupId;
  }
}
