import {
  Component, computed, inject, linkedSignal, signal
} from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { SaveChangesComponent } from '../save-changes/save-changes.component';
import {
  WorkspaceSettingsFormComponent
} from '../../../../components/workspace-settings-form/workspace-settings-form.component';
import { CheckForChangesDirective } from '../../directives/check-for-changes.directive';
import { LeavablePage } from '../../guards/leave-page.guard';
import { workspaceSettingsChanges } from '../../utils/workspace-settings.utils';

/**
 * The settings of the workspace, a tab of its own for an admin of its group: the form, saved or discarded at
 * the foot of the page, and asked about before the page is left unsaved.
 */
@Component({
  selector: 'studio-lite-workspace-settings',
  templateUrl: './workspace-settings.component.html',
  styleUrls: ['./workspace-settings.component.scss'],
  imports: [WorkspaceSettingsFormComponent, SaveChangesComponent]
})
export class WorkspaceSettingsComponent extends CheckForChangesDirective implements LeavablePage {
  readonly workspaceService = inject(WorkspaceService);
  private readonly appBackendService = inject(AppBackendService);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly translateService = inject(TranslateService);
  protected readonly confirmDiscardChangesDialog = inject(MatDialog);

  /** The settings as saved, for the form to start from once the workspace has them; a new copy starts it over. */
  readonly stored = linkedSignal<WorkspaceSettingsDto | null>(() => (
    this.workspaceService.settingsLoaded() ? { ...this.workspaceService.workspaceSettings } : null
  ));

  /** The settings as the form edited them; null while it has not. */
  readonly edited = signal<WorkspaceSettingsDto | null>(null);
  /**
   * Only what the form changed is saved: the unit groups beside the page may have changed meanwhile, and the
   * copy the form started from would put the ones before back.
   */
  private readonly changes = computed<Partial<WorkspaceSettingsDto>>(() => {
    const stored = this.stored();
    const edited = this.edited();
    return stored && edited ? workspaceSettingsChanges(stored, edited) : {};
  });

  readonly changed = computed(() => Object.keys(this.changes()).length > 0);

  canLeave(): Promise<boolean> {
    return this.checkForChangesAndContinue(this.changed(), 'workspace.reject-page-changes');
  }

  discard(): void {
    this.edited.set(null);
    this.stored.set({ ...this.workspaceService.workspaceSettings });
  }

  async save(): Promise<void> {
    const edited = this.edited();
    const changes = this.changes();
    if (!edited || !Object.keys(changes).length) return;
    // A workspace entered while the settings are saved asks for them only once they are: asked for during the
    // save, the server could answer with the ones before, and they replaced the new (#2243).
    this.workspaceService.beginSettingsSave();
    try {
      // taken over once saved: refused, they would stand as saved, and a discard would start over from them
      const isOK = await lastValueFrom(this.appBackendService.setWorkspaceSettings(
        this.workspaceService.selectedWorkspaceId, { ...this.workspaceService.workspaceSettings, ...changes }
      ));
      if (isOK) {
        this.workspaceService.updateWorkspaceSettings(changes);
        // edited again while saved, the form keeps what is not saved yet
        if (this.edited() === edited) {
          this.edited.set(null);
          this.stored.set({ ...this.workspaceService.workspaceSettings });
        }
        this.snackBar.open(this.translateService.instant('workspace.settings-saved'), '', { duration: 1000 });
      } else {
        this.snackBar.open(
          this.translateService.instant('workspace.settings-not-saved'),
          this.translateService.instant('workspace.error'),
          { duration: 3000 }
        );
      }
    } finally {
      this.workspaceService.endSettingsSave();
    }
  }
}
