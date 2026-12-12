// eslint-disable-next-line max-classes-per-file
import {
  Component, Input, input, output, signal
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { of, Subject } from 'rxjs';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceSettingsComponent } from './workspace-settings.component';
import { WorkspaceService } from '../../services/workspace.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { SaveChangesComponent } from '../save-changes/save-changes.component';
import {
  WorkspaceSettingsFormComponent
} from '../../../../components/workspace-settings-form/workspace-settings-form.component';

@Component({ selector: 'studio-lite-workspace-settings-form', template: '', standalone: true })
class MockWorkspaceSettingsFormComponent {
  readonly settings = input.required<WorkspaceSettingsDto>();
  readonly groupId = input.required<number>();
  readonly settingsChange = output<WorkspaceSettingsDto>();
}

@Component({ selector: 'studio-lite-save-changes', template: '', standalone: true })
class MockSaveChangesComponent {
  @Input() changed!: boolean;
  @Input() disabled!: boolean;
}

// A class rather than createMock: a createMock keeps answering with what a property held when it was first read,
// and the settings change in place, as the service changes them.
class MockWorkspaceService {
  selectedWorkspaceId = 1;
  groupId = 10;
  workspaceSettings = {
    defaultEditor: 'editor1', unitMDProfile: 'profile1', unitGroups: ['Gruppe 1']
  } as WorkspaceSettingsDto;

  settingsLoaded = signal(true);
  settingsSaving = signal(false);
  saves = 0;
  beginSettingsSave = jest.fn(() => { this.saves += 1; });
  endSettingsSave = jest.fn(() => { this.saves -= 1; });
  updateWorkspaceSettings = jest.fn((changes: Partial<WorkspaceSettingsDto>) => {
    Object.assign(this.workspaceSettings, changes);
  });
}

describe('WorkspaceSettingsComponent', () => {
  let fixture: ComponentFixture<WorkspaceSettingsComponent>;
  let component: WorkspaceSettingsComponent;
  let workspaceService: MockWorkspaceService;
  let appBackendService: DeepMocked<AppBackendService>;
  let snackBar: DeepMocked<MatSnackBar>;
  let dialog: DeepMocked<MatDialog>;

  const show = (loaded = true): void => {
    workspaceService = new MockWorkspaceService();
    workspaceService.settingsLoaded.set(loaded);
    appBackendService = createMock<AppBackendService>({ setWorkspaceSettings: jest.fn().mockReturnValue(of(true)) });
    snackBar = createMock<MatSnackBar>();
    dialog = createMock<MatDialog>();
    dialog.open.mockReturnValue(createMock<MatDialogRef<unknown>>({ afterClosed: () => of(true) }));
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), WorkspaceSettingsComponent],
      providers: [
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: AppBackendService, useValue: appBackendService },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: MatDialog, useValue: dialog }
      ]
    }).overrideComponent(WorkspaceSettingsComponent, {
      remove: { imports: [WorkspaceSettingsFormComponent, SaveChangesComponent] },
      add: { imports: [MockWorkspaceSettingsFormComponent, MockSaveChangesComponent] }
    });
    fixture = TestBed.createComponent(WorkspaceSettingsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };
  const form = () => fixture.debugElement.query(By.directive(MockWorkspaceSettingsFormComponent))
    ?.componentInstance as MockWorkspaceSettingsFormComponent | undefined;
  const edit = (changes: Partial<WorkspaceSettingsDto>): void => {
    form()?.settingsChange.emit({ ...workspaceService.workspaceSettings, ...changes });
    fixture.detectChanges();
  };

  it('should show the form once the workspace has its settings, with those and the profiles of its group', () => {
    show(false);
    expect(form()).toBeUndefined();

    workspaceService.settingsLoaded.set(true);
    fixture.detectChanges();

    expect(form()?.settings()).toEqual(workspaceService.workspaceSettings);
    expect(form()?.groupId()).toBe(10);
  });

  it('should count as changed only what differs from the settings saved', () => {
    show();

    edit({ defaultEditor: 'editor2' });
    expect(component.changed()).toBe(true);

    edit({ defaultEditor: 'editor1' });
    expect(component.changed()).toBe(false);
  });

  it('should save the settings as edited, and start the form over from them', async () => {
    show();
    edit({ defaultEditor: 'editor2' });

    await component.save();
    fixture.detectChanges();

    expect(appBackendService.setWorkspaceSettings.mock.calls)
      .toEqual([[1, expect.objectContaining({ defaultEditor: 'editor2', unitMDProfile: 'profile1' })]]);
    expect(component.changed()).toBe(false);
    expect(form()?.settings()).toEqual(expect.objectContaining({ defaultEditor: 'editor2' }));
    expect(snackBar.open).toHaveBeenCalledWith('workspace.settings-saved', '', { duration: 1000 });
  });

  // #2243: a workspace entered while the settings are saved asks for them only once they are; asked for during
  // the save, they came back as they were before
  it('should count as a save of the settings until the answer has come', async () => {
    show();
    const answer = new Subject<boolean>();
    appBackendService.setWorkspaceSettings.mockReturnValue(answer);
    edit({ unitMDProfile: 'profile2' });

    const saved = component.save();
    expect(workspaceService.saves).toBe(1);
    answer.next(true);
    answer.complete();
    await saved;

    expect(workspaceService.saves).toBe(0);
  });

  // the unit list beside the page adds groups to the settings and saves them
  it('should save only what the form changed, and leave the unit groups added meanwhile', async () => {
    show();
    edit({ defaultEditor: 'editor2' });
    workspaceService.workspaceSettings.unitGroups = ['Gruppe 1', 'Gruppe 2'];

    await component.save();

    expect(appBackendService.setWorkspaceSettings.mock.calls[0][1])
      .toEqual(expect.objectContaining({ defaultEditor: 'editor2', unitGroups: ['Gruppe 1', 'Gruppe 2'] }));
    expect(workspaceService.workspaceSettings.unitGroups).toEqual(['Gruppe 1', 'Gruppe 2']);
  });

  it('should keep what is edited while the settings are saved', async () => {
    show();
    const answer = new Subject<boolean>();
    appBackendService.setWorkspaceSettings.mockReturnValue(answer);
    edit({ defaultEditor: 'editor2' });

    const saved = component.save();
    edit({ defaultEditor: 'editor2', defaultPlayer: 'player2' });
    answer.next(true);
    answer.complete();
    await saved;

    expect(workspaceService.workspaceSettings.defaultEditor).toBe('editor2');
    expect(component.changed()).toBe(true);
    expect(component.edited()).toEqual(expect.objectContaining({ defaultPlayer: 'player2' }));
  });

  it('should keep the changes and say so when the backend refuses the settings', async () => {
    show();
    appBackendService.setWorkspaceSettings.mockReturnValue(of(false));
    edit({ defaultEditor: 'editor2' });

    await component.save();

    expect(snackBar.open).toHaveBeenCalledWith('workspace.settings-not-saved', 'workspace.error', { duration: 3000 });
    expect(workspaceService.saves).toBe(0);
    expect(workspaceService.workspaceSettings.defaultEditor).toBe('editor1');
    expect(component.changed()).toBe(true);
  });

  it('should start the form over from the settings saved when the changes are discarded', () => {
    show();
    const before = form()?.settings();
    edit({ defaultEditor: 'editor2' });

    component.discard();
    fixture.detectChanges();

    expect(component.changed()).toBe(false);
    expect(form()?.settings()).not.toBe(before);
    expect(form()?.settings()).toEqual(expect.objectContaining({ defaultEditor: 'editor1' }));
  });

  it.each([[false, 0], [true, 1]])('should ask before it is left only with changes (%s)', async (changed, asked) => {
    show();
    if (changed) edit({ defaultEditor: 'editor2' });

    await expect(component.canLeave()).resolves.toBe(true);
    expect(dialog.open.mock.calls).toHaveLength(asked);
  });
});
