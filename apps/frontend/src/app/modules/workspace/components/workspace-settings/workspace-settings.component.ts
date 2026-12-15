import {
  Component, computed, inject, linkedSignal, signal, untracked
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceSettingsSaveService } from '../../services/workspace-settings-save.service';
import { SaveChangesComponent } from '../save-changes/save-changes.component';
import { WorkspacePageComponent } from '../workspace-page/workspace-page.component';
import {
  WorkspaceSettingsFormComponent
} from '../../../../components/workspace-settings-form/workspace-settings-form.component';
import { CheckForChangesDirective } from '../../directives/check-for-changes.directive';
import { LeavableDialog } from '../../guards/leave-dialog.guard';
import { workspaceSettingsChanges } from '../../utils/workspace-settings.utils';

/**
 * The settings of the workspace, a tab of its own for an admin of its group: the form, saved or discarded at
 * the foot of the page, and asked about before the page is left unsaved. The menu shows the same form in the
 * dialog the group administration has, and saves it the same way.
 */
@Component({
  selector: 'studio-lite-workspace-settings',
  templateUrl: './workspace-settings.component.html',
  styleUrls: ['./workspace-settings.component.scss'],
  imports: [WorkspacePageComponent, WorkspaceSettingsFormComponent, SaveChangesComponent, TranslateModule]
})
export class WorkspaceSettingsComponent extends CheckForChangesDirective implements LeavableDialog {
  readonly workspaceService = inject(WorkspaceService);
  private readonly settingsSave = inject(WorkspaceSettingsSaveService);
  protected readonly translateService = inject(TranslateService);
  protected readonly confirmDiscardChangesDialog = inject(MatDialog);

  /** The settings as the form edited them; null while it has not. */
  readonly edited = signal<WorkspaceSettingsDto | null>(null);

  /** The settings as saved, once the workspace has them: what the edits are measured against. */
  private readonly saved = computed<WorkspaceSettingsDto | null>(() => {
    // a copy anew whenever they are set or changed: saved here, or in the dialog of the menu
    this.workspaceService.settingsRevision();
    return this.workspaceService.settingsLoaded() ? { ...this.workspaceService.workspaceSettings } : null;
  });

  /**
   * The settings the form starts from: those saved, and those saved later while nothing is edited, as the menu's
   * dialog may still save them when the page is opened. A new copy starts the form over.
   */
  readonly stored = linkedSignal<WorkspaceSettingsDto | null, WorkspaceSettingsDto | null>({
    source: this.saved,
    computation: (saved, previous) => (previous?.value && untracked(this.edited) ? previous.value : saved)
  });

  /**
   * What the form changed of the settings saved: only that is saved, onto the settings as they stand then. Measured
   * against those saved, not those the form started from: edited back while saved, a change was taken for none.
   */
  private readonly changes = computed<Partial<WorkspaceSettingsDto>>(() => {
    const saved = this.saved();
    const edited = this.edited();
    return saved && edited ? workspaceSettingsChanges(saved, edited) : {};
  });

  readonly changed = computed(() => Object.keys(this.changes()).length > 0);
  // the edits on their way to the server: left meanwhile, they are saved all the same
  private readonly beingSaved = signal<WorkspaceSettingsDto | null>(null);

  canLeave(): Promise<boolean> {
    return this.checkForChangesAndContinue(
      this.changed() && this.edited() !== this.beingSaved(),
      'workspace.reject-settings-continue'
    );
  }

  discard(): void {
    this.edited.set(null);
    this.restart();
  }

  async save(): Promise<void> {
    const edited = this.edited();
    const changes = this.changes();
    if (!edited || !Object.keys(changes).length) return;
    this.beingSaved.set(edited);
    const saved = await this.settingsSave.save(changes).finally(() => this.beingSaved.set(null));
    // Edited again while saved, the form keeps what is not saved yet. Discarded meanwhile, it shows what is saved.
    if (saved && (this.edited() === edited || this.edited() === null)) {
      this.edited.set(null);
      this.restart();
    }
  }

  // the form starts over from the settings saved
  private restart(): void {
    const saved = this.saved();
    this.stored.set(saved && { ...saved });
  }
}
