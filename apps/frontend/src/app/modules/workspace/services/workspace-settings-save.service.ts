import { inject, Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from './workspace.service';
import { BackendService as AppBackendService } from '../../../services/backend.service';

/**
 * Saves changes to the settings of the workspace open, for its settings tab and for the dialog of its menu alike.
 * Only what was changed is saved, onto the settings as they stand: the unit list may have added unit groups
 * meanwhile, and the copy an editor started from would put the ones before back.
 */
@Injectable({
  providedIn: 'root'
})
export class WorkspaceSettingsSaveService {
  private readonly workspaceService = inject(WorkspaceService);
  private readonly appBackendService = inject(AppBackendService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly translateService = inject(TranslateService);

  /**
   * Saves the changes and takes them over once saved, saying either way how it went. `before` runs once the save
   * counts as under way and can still call it off, as leaving the open unit for another profile can. Tells
   * whether the changes were saved.
   */
  async save(
    changes: Partial<WorkspaceSettingsDto>,
    before: () => Promise<boolean> = () => Promise.resolve(true)
  ): Promise<boolean> {
    // A workspace entered while the settings are saved asks for them only once they are: asked for during the
    // save, the server could answer with the ones before, and they replaced the new (#2243).
    this.workspaceService.beginSettingsSave();
    try {
      if (!await before()) return false;
      const isOK = await lastValueFrom(this.appBackendService.setWorkspaceSettings(
        this.workspaceService.selectedWorkspaceId, { ...this.workspaceService.workspaceSettings, ...changes }
      ));
      if (isOK) {
        // taken over only once saved: refused, they stayed in force, and the next save took them along (#2502)
        this.workspaceService.updateWorkspaceSettings(changes);
        this.snackBar.open(this.translateService.instant('workspace.settings-saved'), '', { duration: 1000 });
      } else {
        this.snackBar.open(
          this.translateService.instant('workspace.settings-not-saved'),
          this.translateService.instant('workspace.error'),
          { duration: 3000 }
        );
      }
      return isOK;
    } finally {
      this.workspaceService.endSettingsSave();
    }
  }
}
