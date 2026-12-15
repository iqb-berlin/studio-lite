// eslint-disable-next-line max-classes-per-file
import {
  Component, Input, input, output, signal
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { of } from 'rxjs';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceSettingsComponent } from './workspace-settings.component';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceSettingsSaveService } from '../../services/workspace-settings-save.service';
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
  settingsRevision = signal(0);
}

describe('WorkspaceSettingsComponent', () => {
  let fixture: ComponentFixture<WorkspaceSettingsComponent>;
  let component: WorkspaceSettingsComponent;
  let workspaceService: MockWorkspaceService;
  let settingsSave: DeepMocked<WorkspaceSettingsSaveService>;
  let dialog: DeepMocked<MatDialog>;
  // saved, the changes are taken over, as the service takes them over
  const saveAnswering = (saved: boolean) => async (changes: Partial<WorkspaceSettingsDto>) => {
    if (saved) {
      Object.assign(workspaceService.workspaceSettings, changes);
      workspaceService.settingsRevision.update(revision => revision + 1);
    }
    return saved;
  };
  // a save that answers when told to
  const saveOnAnswer = (): ((saved: boolean) => void) => {
    let answer: (saved: boolean) => void = () => undefined;
    settingsSave.save.mockImplementation(changes => new Promise<boolean>(resolve => {
      answer = saved => saveAnswering(saved)(changes).then(resolve);
    }));
    return saved => answer(saved);
  };

  const show = (loaded = true): void => {
    workspaceService = new MockWorkspaceService();
    workspaceService.settingsLoaded.set(loaded);
    settingsSave = createMock<WorkspaceSettingsSaveService>({ save: jest.fn(saveAnswering(true)) });
    dialog = createMock<MatDialog>();
    dialog.open.mockReturnValue(createMock<MatDialogRef<unknown>>({ afterClosed: () => of(true) }));
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot(), WorkspaceSettingsComponent],
      providers: [
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: WorkspaceSettingsSaveService, useValue: settingsSave },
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

  // the unit list beside the page may have added unit groups meanwhile: the copy of the form would put them back
  it('should save only what the form changed, and start the form over from the settings saved', async () => {
    show();
    edit({ defaultEditor: 'editor2' });

    await component.save();
    fixture.detectChanges();

    expect(settingsSave.save.mock.calls).toEqual([[{ defaultEditor: 'editor2' }]]);
    expect(component.changed()).toBe(false);
    expect(form()?.settings()).toEqual(expect.objectContaining({ defaultEditor: 'editor2' }));
  });

  it('should keep what is edited while the settings are saved', async () => {
    show();
    const answer = saveOnAnswer();
    edit({ defaultEditor: 'editor2' });

    const saved = component.save();
    edit({ defaultEditor: 'editor2', defaultPlayer: 'player2' });
    answer(true);
    await saved;

    expect(workspaceService.workspaceSettings.defaultEditor).toBe('editor2');
    expect(component.changed()).toBe(true);
    expect(component.edited()).toEqual(expect.objectContaining({ defaultPlayer: 'player2' }));
  });

  // what is saved is what the edits are measured against, not what the form started from
  it('should count a change edited back while the settings are saved', async () => {
    show();
    const answer = saveOnAnswer();
    edit({ defaultEditor: 'editor2' });

    const saved = component.save();
    edit({ defaultEditor: 'editor1' });
    answer(true);
    await saved;

    expect(component.changed()).toBe(true);
  });

  it('should show what is saved when the changes were discarded while they were saved', async () => {
    show();
    const answer = saveOnAnswer();
    edit({ defaultEditor: 'editor2' });

    const saved = component.save();
    component.discard();
    answer(true);
    await saved;
    fixture.detectChanges();

    expect(component.changed()).toBe(false);
    expect(form()?.settings()).toEqual(expect.objectContaining({ defaultEditor: 'editor2' }));
  });

  // opened while the dialog of the menu still saved them, the page showed them as before that save
  it('should start the form over from settings saved elsewhere, only while nothing is edited', () => {
    show();
    workspaceService.workspaceSettings = { ...workspaceService.workspaceSettings, defaultEditor: 'editor3' };
    workspaceService.settingsRevision.update(revision => revision + 1);
    fixture.detectChanges();
    expect(form()?.settings()).toEqual(expect.objectContaining({ defaultEditor: 'editor3' }));

    edit({ defaultPlayer: 'player2' });
    workspaceService.workspaceSettings = { ...workspaceService.workspaceSettings, defaultEditor: 'editor4' };
    workspaceService.settingsRevision.update(revision => revision + 1);
    fixture.detectChanges();

    expect(form()?.settings()).toEqual(expect.objectContaining({ defaultEditor: 'editor3' }));
  });

  // an edit begun before a save ended started from the settings before it, and took back what it changed
  it('should let the form be edited only while no settings are saved', () => {
    show();
    const formElement = () => fixture.debugElement.query(By.directive(MockWorkspaceSettingsFormComponent))
      .nativeElement as HTMLElement;
    expect(formElement().hasAttribute('inert')).toBe(false);

    workspaceService.settingsSaving.set(true);
    fixture.detectChanges();

    expect(formElement().hasAttribute('inert')).toBe(true);
  });

  it('should keep the changes when they could not be saved', async () => {
    show();
    settingsSave.save.mockImplementation(saveAnswering(false));
    edit({ defaultEditor: 'editor2' });

    await component.save();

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

  // the save goes on when the page is left: asked whether to discard, the changes seemed lost
  it.each([[false, 0], [true, 1]])(
    'should not ask while the changes are saved, but for those edited meanwhile (%s)',
    async (editedMeanwhile, asked) => {
      show();
      const answer = saveOnAnswer();
      edit({ defaultEditor: 'editor2' });

      const saved = component.save();
      if (editedMeanwhile) edit({ defaultEditor: 'editor2', defaultPlayer: 'player2' });

      await expect(component.canLeave()).resolves.toBe(true);
      expect(dialog.open.mock.calls).toHaveLength(asked);
      answer(true);
      await saved;
    }
  );

  it.each([[false, 0], [true, 1]])('should ask before it is left only with changes (%s)', async (changed, asked) => {
    show();
    if (changed) edit({ defaultEditor: 'editor2' });

    await expect(component.canLeave()).resolves.toBe(true);
    expect(dialog.open.mock.calls).toHaveLength(asked);
  });
});
