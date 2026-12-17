import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { of, Subject } from 'rxjs';
import { NewGroupButtonComponent } from './new-group-button.component';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';

describe('NewGroupButtonComponent', () => {
  let component: NewGroupButtonComponent;
  let fixture: ComponentFixture<NewGroupButtonComponent>;

  const mockDialog = {
    open: jest.fn()
  };

  const mockWorkspaceService = {
    workspaceSettings: {
      unitGroups: [] as string[]
    },
    selectedWorkspaceId: 1,
    mayManageUnitGroups: signal(true),
    settingsSaving: signal(false),
    beginSettingsSave: jest.fn(),
    endSettingsSave: jest.fn(),
    // as the service changes them
    updateWorkspaceSettings: jest.fn((changes: { unitGroups?: string[] }) => {
      Object.assign(mockWorkspaceService.workspaceSettings, changes);
    })
  };

  const mockBackendService = {
    addUnitGroup: jest.fn()
  };

  const mockSnackBar = {
    open: jest.fn()
  };

  const mockTranslateService = {
    instant: jest.fn(key => key),
    get: jest.fn(key => of(key)),
    onLangChange: of({}),
    onTranslationChange: of({}),
    onDefaultLangChange: of({})
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewGroupButtonComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MatDialog, useValue: mockDialog },
        { provide: WorkspaceService, useValue: mockWorkspaceService },
        { provide: WorkspaceBackendService, useValue: mockBackendService },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: TranslateService, useValue: mockTranslateService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(NewGroupButtonComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.clearAllMocks();
    mockWorkspaceService.workspaceSettings.unitGroups = [];
    mockWorkspaceService.settingsSaving.set(false);
    mockWorkspaceService.mayManageUnitGroups.set(true);
  });

  // Added while settings were saved, the group went with the settings as before that save (#2502)
  it('should not be offered while settings are being saved (#2502)', () => {
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.disabled).toBe(false);

    mockWorkspaceService.settingsSaving.set(true);
    fixture.detectChanges();

    expect(button.disabled).toBe(true);
  });

  // Not everyone who may change a unit may make a group; the plus was there for them and failed (#2566)
  it('should not be offered to who may not make groups (#2566)', () => {
    mockWorkspaceService.mayManageUnitGroups.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  // Saved with all the settings, the group was for the group admin only: the admin of the workspace got a 403 (#2566)
  it('should save the new group alone, as "Gruppen verwalten" does (#2566)', () => {
    const newGroupName = 'New Group';
    mockDialog.open.mockReturnValue({ afterClosed: () => of(newGroupName) });
    mockBackendService.addUnitGroup.mockReturnValue(of(true));

    const emitSpy = jest.spyOn(component.groupNameChange, 'emit');

    component.newGroup();

    expect(mockWorkspaceService.workspaceSettings.unitGroups).toContain(newGroupName);
    expect(mockBackendService.addUnitGroup).toHaveBeenCalledWith(1, newGroupName);
    expect(mockSnackBar.open).toHaveBeenCalledWith('workspace.group-saved', '', { duration: 1000 });
    expect(emitSpy).toHaveBeenCalledWith(newGroupName);
  });

  // a workspace built while the group is saved asked for the settings and could get the ones without it (#2243)
  it('should count the save of the group as a save of the settings until it has ended', () => {
    const answer = new Subject<boolean>();
    mockDialog.open.mockReturnValue({ afterClosed: () => of('Neue Gruppe') });
    mockBackendService.addUnitGroup.mockReturnValue(answer);

    component.newGroup();

    expect(mockWorkspaceService.beginSettingsSave).toHaveBeenCalledTimes(1);
    expect(mockWorkspaceService.endSettingsSave).not.toHaveBeenCalled();
    answer.next(true);
    answer.complete();
    expect(mockWorkspaceService.endSettingsSave).toHaveBeenCalledTimes(1);
  });

  it('should sort the new group in among the others (#1872)', () => {
    mockWorkspaceService.workspaceSettings.unitGroups = ['Gruppe 10', 'lesen', 'Zusatz'];
    mockDialog.open.mockReturnValue({ afterClosed: () => of('Gruppe 2') });
    mockBackendService.addUnitGroup.mockReturnValue(of(true));

    component.newGroup();

    expect(mockWorkspaceService.workspaceSettings.unitGroups).toEqual(['Gruppe 2', 'Gruppe 10', 'lesen', 'Zusatz']);
  });

  // #2131: the units' column holds 50 characters, and a longer group failed when saved
  it('should limit the name typed for the group to 50 characters', () => {
    mockDialog.open.mockReturnValue({ afterClosed: () => of(false) });

    component.newGroup();

    expect(mockDialog.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: expect.objectContaining({ maxLength: 50 })
    }));
  });

  it('should show error snackbar if checking backend returns false', () => {
    const newGroupName = 'New Group 2';
    mockDialog.open.mockReturnValue({ afterClosed: () => of(newGroupName) });
    mockBackendService.addUnitGroup.mockReturnValue(of(false));

    component.newGroup();

    expect(mockSnackBar.open).toHaveBeenCalledWith(
      'workspace.group-not-saved',
      'workspace.error',
      { duration: 3000 }
    );
  });

  // Added before the save, a refused group stayed in the group select, and the next save of the settings took it
  // along (#2502)
  it('should leave the groups as they were when the backend refuses the new one (#2502)', () => {
    mockWorkspaceService.workspaceSettings.unitGroups = ['Alt'];
    mockDialog.open.mockReturnValue({ afterClosed: () => of('Neu') });
    mockBackendService.addUnitGroup.mockReturnValue(of(false));

    component.newGroup();

    expect(mockBackendService.addUnitGroup).toHaveBeenCalledWith(1, 'Neu');
    expect(mockWorkspaceService.workspaceSettings.unitGroups).toEqual(['Alt']);
  });

  // Taken over as the list was before the save, the new group dropped one that a new unit brought meanwhile (#2502)
  it('should keep a group added while the new one is being saved (#2502)', () => {
    mockWorkspaceService.workspaceSettings.unitGroups = ['Alt'];
    mockDialog.open.mockReturnValue({ afterClosed: () => of('Neu') });
    const saved = new Subject<boolean>();
    mockBackendService.addUnitGroup.mockReturnValue(saved);

    component.newGroup();
    // as "Neue Aufgabe" adds the group of the unit it created
    mockWorkspaceService.workspaceSettings.unitGroups.push('Mitte');
    saved.next(true);
    saved.complete();

    expect(mockWorkspaceService.workspaceSettings.unitGroups).toEqual(['Alt', 'Mitte', 'Neu']);
  });

  it('should not add group if it already exists', () => {
    const existingGroup = 'Existing Group';
    mockWorkspaceService.workspaceSettings.unitGroups = [existingGroup];
    mockDialog.open.mockReturnValue({ afterClosed: () => of(existingGroup) });

    component.newGroup();

    expect(mockBackendService.addUnitGroup).not.toHaveBeenCalled();
    expect(mockWorkspaceService.workspaceSettings.unitGroups.length).toBe(1);
  });

  // The server took it for the group it has and stored nothing; the button said it was saved (#2566)
  it('should not add a group the workspace has in another case (#2566)', () => {
    mockWorkspaceService.workspaceSettings.unitGroups = ['Block 1'];
    mockDialog.open.mockReturnValue({ afterClosed: () => of('block 1') });
    const emitSpy = jest.spyOn(component.groupNameChange, 'emit');

    component.newGroup();

    expect(mockBackendService.addUnitGroup).not.toHaveBeenCalled();
    expect(mockWorkspaceService.workspaceSettings.unitGroups).toEqual(['Block 1']);
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should save no group when the dialog is cancelled', () => {
    mockDialog.open.mockReturnValue({ afterClosed: () => of(false) });

    component.newGroup();

    expect(mockBackendService.addUnitGroup).not.toHaveBeenCalled();
    expect(mockWorkspaceService.workspaceSettings.unitGroups).toEqual([]);
  });
});
