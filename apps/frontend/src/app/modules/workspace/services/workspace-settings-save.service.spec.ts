import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateModule } from '@ngx-translate/core';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { of, Subject } from 'rxjs';
import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceSettingsSaveService } from './workspace-settings-save.service';
import { WorkspaceService } from './workspace.service';
import { BackendService as AppBackendService } from '../../../services/backend.service';

// A class rather than createMock: a createMock keeps answering with what a property held when it was first read,
// and the settings change in place, as the service changes them.
class MockWorkspaceService {
  selectedWorkspaceId = 1;
  workspaceSettings = {
    defaultEditor: 'editor1', unitMDProfile: 'profile1', unitGroups: ['Gruppe 1']
  } as WorkspaceSettingsDto;

  saves = 0;
  beginSettingsSave = jest.fn(() => { this.saves += 1; });
  endSettingsSave = jest.fn(() => { this.saves -= 1; });
  updateWorkspaceSettings = jest.fn((changes: Partial<WorkspaceSettingsDto>) => {
    Object.assign(this.workspaceSettings, changes);
  });
}

describe('WorkspaceSettingsSaveService', () => {
  let service: WorkspaceSettingsSaveService;
  let workspaceService: MockWorkspaceService;
  let appBackendService: DeepMocked<AppBackendService>;
  let snackBar: DeepMocked<MatSnackBar>;

  beforeEach(() => {
    workspaceService = new MockWorkspaceService();
    appBackendService = createMock<AppBackendService>({ setWorkspaceSettings: jest.fn().mockReturnValue(of(true)) });
    snackBar = createMock<MatSnackBar>();
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: AppBackendService, useValue: appBackendService },
        { provide: MatSnackBar, useValue: snackBar }
      ]
    });
    service = TestBed.inject(WorkspaceSettingsSaveService);
  });

  // the unit list may have added unit groups since the copy the changes were made on
  it('should save the changes onto the settings as they stand, and take them over', async () => {
    workspaceService.workspaceSettings.unitGroups = ['Gruppe 1', 'Gruppe 2'];

    await expect(service.save({ defaultEditor: 'editor2' })).resolves.toBe(true);

    expect(appBackendService.setWorkspaceSettings.mock.calls).toEqual([[1, {
      defaultEditor: 'editor2', unitMDProfile: 'profile1', unitGroups: ['Gruppe 1', 'Gruppe 2']
    }]]);
    expect(workspaceService.workspaceSettings.defaultEditor).toBe('editor2');
    expect(snackBar.open).toHaveBeenCalledWith('workspace.settings-saved', '', { duration: 1000 });
  });

  // Taken over before the save, refused settings stayed in force until the page was loaded again, and the next save
  // of the settings took them along (#2502)
  it('should leave the settings as they were, and say so, when the backend refuses the changes (#2502)', async () => {
    appBackendService.setWorkspaceSettings.mockReturnValue(of(false));

    await expect(service.save({ defaultEditor: 'editor2' })).resolves.toBe(false);

    expect(workspaceService.workspaceSettings.defaultEditor).toBe('editor1');
    expect(snackBar.open).toHaveBeenCalledWith('workspace.settings-not-saved', 'workspace.error', { duration: 3000 });
    expect(workspaceService.saves).toBe(0);
  });

  // #2243: a workspace entered while the settings are saved asks for them only once they are; asked for during
  // the save, they came back as they were before
  it('should count as a save of the settings from before it runs until the answer has come', async () => {
    const answer = new Subject<boolean>();
    appBackendService.setWorkspaceSettings.mockReturnValue(answer);
    let savesBefore = 0;

    const saved = service.save({ unitMDProfile: 'profile2' }, async () => {
      savesBefore = workspaceService.saves;
      return true;
    });
    await Promise.resolve();
    expect(workspaceService.saves).toBe(1);
    answer.next(true);
    answer.complete();
    await saved;

    expect(savesBefore).toBe(1);
    expect(workspaceService.saves).toBe(0);
  });

  it('should save nothing when what runs before calls it off', async () => {
    await expect(service.save({ unitMDProfile: 'profile2' }, async () => false)).resolves.toBe(false);

    expect(appBackendService.setWorkspaceSettings).not.toHaveBeenCalled();
    expect(workspaceService.workspaceSettings.unitMDProfile).toBe('profile1');
    expect(workspaceService.saves).toBe(0);
  });
});
