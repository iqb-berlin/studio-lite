// eslint-disable-next-line max-classes-per-file
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import {
  Component, EventEmitter, Input, Output
} from '@angular/core';
import {
  WorkspaceGroupInListDto, UserInListDto, WorkspaceInListDto
} from '@studio-lite-lib/api-dto';
import { UntypedFormGroup, FormControl } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { WorkspaceGroupsComponent } from './workspace-groups.component';
import { environment } from '../../../../../environments/environment';
import { AppService } from '../../../../services/app.service';
import { AppConfig } from '../../../../classes/app-config.class';
import { BackendService } from '../../services/backend.service';
import { WorkspaceGroupsMenuComponent } from '../workspace-groups-menu/workspace-groups-menu.component';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';

describe('WorkspaceGroupsComponent', () => {
  let component: WorkspaceGroupsComponent;
  let fixture: ComponentFixture<WorkspaceGroupsComponent>;
  let mockBackendService: Partial<BackendService>;
  let mockAppService: Partial<AppService>;
  let mockSnackBar: Partial<MatSnackBar>;

  @Component({ selector: 'studio-lite-search-filter', template: '', standalone: true })
  class MockSearchFilterComponent {
    @Input() title!: string;
  }

  @Component({ selector: 'studio-lite-workspace-groups-menu', template: '', standalone: true })
  class MockWorkspaceGroupsMenuComponent {
    @Input() selectedWorkspaceGroupId!: number;
    @Input() selectedRows!: WorkspaceGroupInListDto[];

    @Output() groupAdded: EventEmitter<UntypedFormGroup> = new EventEmitter<UntypedFormGroup>();
    @Output() groupEdited: EventEmitter<{ selection: WorkspaceGroupInListDto[], group: UntypedFormGroup }> =
      new EventEmitter<{ selection: WorkspaceGroupInListDto[], group: UntypedFormGroup }>();

    @Output() groupSettingsEdited = new EventEmitter();
  }

  beforeEach(async () => {
    mockBackendService = {
      getWorkspaceGroupAdmins: jest.fn().mockReturnValue(of([])),
      setWorkspaceGroupAdmins: jest.fn().mockReturnValue(of(true)),
      getWorkspaceGroupList: jest.fn().mockReturnValue(of([])),
      getUsers: jest.fn().mockReturnValue(of([])),
      addWorkspaceGroup: jest.fn().mockReturnValue(of(true)),
      changeWorkspaceGroup: jest.fn().mockReturnValue(of(true)),
      setWorkspaceGroupProfiles: jest.fn().mockReturnValue(of(true)),
      deleteWorkspaceGroups: jest.fn().mockReturnValue(of(true)),
      getWorkspacesOfGroup: jest.fn().mockReturnValue(of([]))
    };

    mockAppService = {
      dataLoading: false,
      appConfig: {
        setPageTitle: jest.fn()
      } as unknown as AppConfig
    };

    mockSnackBar = {
      open: jest.fn()
    };

    await TestBed.configureTestingModule({
      imports: [
        MatDialogModule,
        MatSnackBarModule,
        MatCheckboxModule,
        MatTooltipModule,
        MatIconModule,
        MatTableModule,
        TranslateModule.forRoot(),
        WorkspaceGroupsComponent,
        MockWorkspaceGroupsMenuComponent,
        MockSearchFilterComponent
      ],
      providers: [
        provideHttpClient(),
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        },
        { provide: BackendService, useValue: mockBackendService },
        { provide: AppService, useValue: mockAppService },
        { provide: MatSnackBar, useValue: mockSnackBar }
      ]
    })
      .overrideComponent(WorkspaceGroupsComponent, {
        remove: { imports: [WorkspaceGroupsMenuComponent, SearchFilterComponent] },
        add: { imports: [MockWorkspaceGroupsMenuComponent, MockSearchFilterComponent] }
      })
      .compileComponents();

    const translateService = TestBed.inject(TranslateService);
    jest.spyOn(translateService, 'instant').mockImplementation((key: string | string[]) => key as string);

    fixture = TestBed.createComponent(WorkspaceGroupsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should add group', () => {
    const groupData = new UntypedFormGroup({ name: new FormControl('newGroup') });
    component.addGroup(groupData);
    expect(mockBackendService.addWorkspaceGroup).toHaveBeenCalledWith(expect.objectContaining({ name: 'newGroup' }));
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.group-created', '', expect.anything());
    expect(mockBackendService.getWorkspaceGroupList).toHaveBeenCalled();
  });

  // Settings sent along would be laid over the stored ones and wipe the group's profiles (#1960).
  it('should send the new name of a group and none of its settings', () => {
    const group = { id: 1, name: 'oldGroup' } as WorkspaceGroupInListDto;
    const groupData = new UntypedFormGroup({ name: new FormControl('newGroup') });
    component.editGroup({ selection: [group], group: groupData });
    expect(mockBackendService.changeWorkspaceGroup).toHaveBeenCalledWith({ id: 1, name: 'newGroup' });
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.group-edited', '', expect.anything());
  });

  it('should delete groups', () => {
    const groups = [{ id: 1 }] as WorkspaceGroupInListDto[];
    component.deleteGroups(groups);
    expect(mockBackendService.deleteWorkspaceGroups).toHaveBeenCalledWith([1]);
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.groups-deleted', '', expect.anything());
  });

  it('should show a failed deletion of groups for three seconds', () => {
    (mockBackendService.deleteWorkspaceGroups as jest.Mock).mockReturnValueOnce(of(false));
    component.deleteGroups([{ id: 1 }] as WorkspaceGroupInListDto[]);
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.groups-not-deleted', 'error', { duration: 3000 });
  });

  it('should save users', () => {
    const mockUsers = [{ id: 1, name: 'user1' }] as UserInListDto[];
    (mockBackendService.getWorkspaceGroupAdmins as jest.Mock).mockReturnValue(of(mockUsers));

    // Select a group
    component.selectedWorkspaceGroupId = 1;

    // Simulate user change in user collection
    // (mocking collection behavior is tricky without mocking the class, assuming we can trigger change)
    // Actually, we interact with `workspaceUsers`.
    // Let's force hasChanged
    (component.workspaceUsers as unknown as {
      hasChanged: boolean,
      getChecks: () => number[],
      setHasChangedFalse: () => void,
      sortEntries: () => void,
      setChecks: () => void
    }) = {
      hasChanged: true,
      getChecks: jest.fn().mockReturnValue([] as number[]),
      setHasChangedFalse: jest.fn(),
      sortEntries: jest.fn(),
      setChecks: jest.fn()
    };

    component.saveUsers();

    expect(mockBackendService.setWorkspaceGroupAdmins).toHaveBeenCalled();
    expect(mockSnackBar.open).toHaveBeenCalledWith('access-rights.changed', '', expect.anything());
  });

  it('should update user list when group selection changes', () => {
    // We can manually trigger what happens when selection changes or call update user list
    component.selectedWorkspaceGroupId = 123;
    component.workspaceUsers.setChecks = jest.fn(); // Spy

    // Simulate calling update (which is called by subscription usually)
    (component as unknown as { updateUserList: () => void }).updateUserList();

    expect(mockBackendService.getWorkspaceGroupAdmins).toHaveBeenCalledWith(123);
  });

  const anna: UserInListDto = { id: 1, name: 'anna', isAdmin: false };
  const bert: UserInListDto = { id: 2, name: 'bert', isAdmin: false };
  const group5: WorkspaceGroupInListDto = { id: 5, name: 'group5' };
  const group6: WorkspaceGroupInListDto = { id: 6, name: 'group6' };

  const selectGroupWithAdmin = (): void => {
    (mockBackendService.getUsers as jest.Mock).mockReturnValue(of([anna, bert]));
    (mockBackendService.getWorkspaceGroupAdmins as jest.Mock).mockReturnValue(of([bert]));
    component.createUserList();
    component.tableSelectionRow.select(group5);
  };

  it('should check the admins of a selected group and nobody once it is deselected', () => {
    selectGroupWithAdmin();

    expect(mockBackendService.getWorkspaceGroupAdmins).toHaveBeenCalledWith(5);
    expect(component.workspaceUsers.getChecks()).toEqual([2]);

    component.tableSelectionRow.deselect(group5);

    expect(component.workspaceUsers.getChecks()).toEqual([]);
  });

  it('should warn about unsaved admins when another group is selected', () => {
    selectGroupWithAdmin();
    component.workspaceUsers.entries.find(user => user.id === 1)!.isChecked = true;
    component.workspaceUsers.updateHasChanged();

    component.tableSelectionRow.select(group6);

    expect(mockSnackBar.open).toHaveBeenCalledWith('access-rights.not-saved', 'warning', { duration: 3000 });
  });

  it('should keep the admins unsaved when saving them fails', () => {
    (mockBackendService.setWorkspaceGroupAdmins as jest.Mock).mockReturnValue(of(false));
    selectGroupWithAdmin();
    component.workspaceUsers.entries.find(user => user.id === 1)!.isChecked = true;
    component.workspaceUsers.updateHasChanged();

    component.saveUsers();
    fixture.detectChanges();

    expect(mockSnackBar.open).toHaveBeenCalledWith('access-rights.not-changed', 'error', { duration: 3000 });
    expect(fixture.nativeElement
      .querySelector('[data-cy="admin-workspace-groups-save-button"]').disabled).toBe(false);
  });

  // A check set before the admins of the selected group arrived was reset by them (#2056).
  describe('while the admins of the selected group load', () => {
    let adminsOf5: Subject<UserInListDto[] | null>;
    let adminsOf6: Subject<UserInListDto[] | null>;

    const checkboxes = (): HTMLInputElement[] => Array.from(
      fixture.nativeElement.querySelectorAll('mat-checkbox input[type="checkbox"]')
    );
    const saveButton = (): HTMLButtonElement => fixture.nativeElement
      .querySelector('[data-cy="admin-workspace-groups-save-button"]');
    // ngModel hands a changed disabled on to the checkbox in a promise of its own, which
    // fakeAsync does not reach
    const render = async (): Promise<void> => {
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
    };

    beforeEach(() => {
      adminsOf5 = new Subject<UserInListDto[] | null>();
      adminsOf6 = new Subject<UserInListDto[] | null>();
      (mockBackendService.getUsers as jest.Mock).mockReturnValue(of([anna, bert]));
      (mockBackendService.getWorkspaceGroupAdmins as jest.Mock)
        .mockImplementation((id: number) => (id === 5 ? adminsOf5 : adminsOf6));
      component.createUserList();
    });

    it('should lock the checks until the admins have arrived', async () => {
      await render();
      component.tableSelectionRow.select(group5);
      fixture.detectChanges();

      expect(checkboxes()).toHaveLength(2);
      expect(checkboxes().every(input => input.disabled)).toBe(true);

      adminsOf5.next([bert]);
      await render();

      expect(checkboxes().every(input => !input.disabled)).toBe(true);
    });

    it('should not save the checks of the group before onto the one still loading', () => {
      component.tableSelectionRow.select(group5);
      adminsOf5.next([]);
      component.workspaceUsers.entries.find(user => user.id === 1)!.isChecked = true;
      component.workspaceUsers.updateHasChanged();
      component.tableSelectionRow.select(group6);
      fixture.detectChanges();

      expect(saveButton().disabled).toBe(true);

      component.saveUsers();

      expect(mockBackendService.setWorkspaceGroupAdmins).not.toHaveBeenCalled();
    });

    it('should drop the late admins of the group selected before', () => {
      component.tableSelectionRow.select(group5);
      component.tableSelectionRow.select(group6);

      adminsOf5.next([bert]);

      expect(component.workspaceUsers.getChecks()).toEqual([]);

      adminsOf6.next([anna]);

      expect(component.workspaceUsers.getChecks()).toEqual([1]);
      expect(mockAppService.dataLoading).toBe(false);
    });

    it('should take the spinner down when the page is left before the admins arrive', () => {
      component.tableSelectionRow.select(group5);

      fixture.destroy();

      expect(mockAppService.dataLoading).toBe(false);
    });

    // Without them the group showed no admins, and saving one check replaced the stored ones (#2070).
    it('should keep the checks locked when the admins could not be loaded', async () => {
      const notLoadedHint = (): HTMLElement | null => fixture.nativeElement
        .querySelector('[data-cy="admin-workspace-groups-admins-not-loaded"]');
      await render();
      component.tableSelectionRow.select(group5);
      adminsOf5.next(null);
      await render();

      expect(notLoadedHint()).not.toBeNull();
      expect(checkboxes()).toHaveLength(0);
      expect(mockAppService.dataLoading).toBe(false);

      component.workspaceUsers.entries.find(user => user.id === 1)!.isChecked = true;
      component.workspaceUsers.updateHasChanged();
      fixture.detectChanges();

      expect(saveButton().disabled).toBe(true);

      component.saveUsers();

      expect(mockBackendService.setWorkspaceGroupAdmins).not.toHaveBeenCalled();

      component.tableSelectionRow.clear();
      fixture.detectChanges();

      expect(notLoadedHint()).toBeNull();

      component.tableSelectionRow.select(group6);
      adminsOf6.next([anna]);
      await render();

      expect(notLoadedHint()).toBeNull();
      expect(checkboxes().every(input => !input.disabled)).toBe(true);
    });
  });

  const groupForm = new UntypedFormGroup({ name: new FormControl('newGroup') });

  type GroupChange = 'addWorkspaceGroup' | 'changeWorkspaceGroup' | 'setWorkspaceGroupProfiles';
  it.each<[string, (groups: WorkspaceGroupsComponent) => void, GroupChange, string]>([
    ['adding a group', groups => groups.addGroup(groupForm), 'addWorkspaceGroup', 'admin.group-not-created'],
    [
      'renaming a group',
      groups => groups.editGroup({ selection: [group5], group: groupForm }),
      'changeWorkspaceGroup',
      'admin.group-not-edited'
    ],
    [
      'changing the profiles of a group',
      groups => groups.editGroupSettings({ profiles: [], selectedRow: 5 }),
      'setWorkspaceGroupProfiles',
      'admin.group-not-edited'
    ]
  ])('should say when %s fails and keep the list', (_, act, method, message) => {
    (mockBackendService[method] as jest.Mock).mockReturnValue(of(false));
    (mockBackendService.getWorkspaceGroupList as jest.Mock).mockClear();

    act(component);

    expect(mockSnackBar.open).toHaveBeenCalledWith(message, 'error', { duration: 3000 });
    expect(mockBackendService.getWorkspaceGroupList).not.toHaveBeenCalled();
  });

  it('should reload the groups after the profiles of one were changed', () => {
    (mockBackendService.getWorkspaceGroupList as jest.Mock).mockClear();

    component.editGroupSettings({ profiles: [], selectedRow: 5 });

    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.group-edited', '', { duration: 1000 });
    expect(mockBackendService.getWorkspaceGroupList).toHaveBeenCalled();
  });

  const closeConfirmationWith = (result: boolean | undefined) => jest
    .spyOn(fixture.debugElement.injector.get(MatDialog), 'open')
    .mockReturnValue({ afterClosed: () => of(result) } as MatDialogRef<unknown>);

  it('should delete a group once its deletion is confirmed', () => {
    closeConfirmationWith(true);

    component.openDeleteDialog(group5);

    expect(mockBackendService.deleteWorkspaceGroups).toHaveBeenCalledWith([5]);
  });

  // Esc, a click beside the dialog and navigation close it with undefined (#1844)
  it.each([false, undefined])('should not delete a group when its confirmation closes with %s', result => {
    closeConfirmationWith(result);

    component.openDeleteDialog(group5);

    expect(mockBackendService.deleteWorkspaceGroups).not.toHaveBeenCalled();
  });

  // The question named the group only, not the workspaces and units deleted with it (#2532)
  describe('the question before a group is deleted', () => {
    const workspace = (unitsCount: number): WorkspaceInListDto => ({
      id: 1, name: 'ws', groupId: 5, dropBoxId: 0, unitsCount
    });
    const irreversible = 'admin.delete-group-irreversible';

    // the parameters of a text shown beside its key, so that the counts can be read off the question
    const askWith = (workspaces: WorkspaceInListDto[] | null): string => {
      jest.spyOn(TestBed.inject(TranslateService), 'instant').mockImplementation(
        (key: string | string[], params?: object) => (params ? `${key}(${Object.values(params).join(',')})` : `${key}`)
      );
      (mockBackendService.getWorkspacesOfGroup as jest.Mock).mockReturnValue(of(workspaces));
      const open = closeConfirmationWith(false);
      component.openDeleteDialog(group5);
      return (open.mock.calls[0][1]?.data as ConfirmDialogData).content;
    };

    it.each<[string, WorkspaceInListDto[] | null, string]>([
      ['nothing more for a group without workspaces', [], 'admin.delete-group(group5)'],
      ['one workspace without units', [workspace(0)],
        `admin.delete-group(group5) admin.delete-group-one-workspace-no-units(1,0) ${irreversible}`],
      ['one workspace and one unit', [workspace(1)],
        `admin.delete-group(group5) admin.delete-group-one-workspace-one-unit(1,1) ${irreversible}`],
      ['one workspace and its units', [workspace(4)],
        `admin.delete-group(group5) admin.delete-group-one-workspace-units(1,4) ${irreversible}`],
      ['the workspaces without units', [workspace(0), workspace(0)],
        `admin.delete-group(group5) admin.delete-group-workspaces-no-units(2,0) ${irreversible}`],
      ['the workspaces and one unit', [workspace(0), workspace(1)],
        `admin.delete-group(group5) admin.delete-group-workspaces-one-unit(2,1) ${irreversible}`],
      ['the workspaces and the units of all of them', [workspace(2), workspace(3)],
        `admin.delete-group(group5) admin.delete-group-workspaces-units(2,5) ${irreversible}`],
      ['that all its workspaces and units go when they could not be loaded', null,
        `admin.delete-group(group5) admin.delete-group-contents-unknown ${irreversible}`]
    ])('should name %s', (_, workspaces, question) => {
      expect(askWith(workspaces)).toBe(question);
      expect(mockBackendService.getWorkspacesOfGroup).toHaveBeenCalledWith(5);
    });

    it('should open one question for a second click while the workspaces load', () => {
      const workspaces = new Subject<WorkspaceInListDto[] | null>();
      (mockBackendService.getWorkspacesOfGroup as jest.Mock).mockReturnValue(workspaces);
      const open = closeConfirmationWith(false);

      component.openDeleteDialog(group5);
      component.openDeleteDialog(group5);
      workspaces.next([]);

      expect(mockBackendService.getWorkspacesOfGroup).toHaveBeenCalledTimes(1);
      expect(open).toHaveBeenCalledTimes(1);
      expect(mockAppService.dataLoading).toBe(false);
      component.openDeleteDialog(group5);
      expect(mockBackendService.getWorkspacesOfGroup).toHaveBeenCalledTimes(2);
    });

    it('should take the spinner down when the page is left before the workspaces arrive', () => {
      (mockBackendService.getWorkspacesOfGroup as jest.Mock).mockReturnValue(new Subject());
      component.openDeleteDialog(group5);

      fixture.destroy();

      expect(mockAppService.dataLoading).toBe(false);
    });
  });

  it.each<[string, string, string[]]>([
    ['part of the name in any case', 'math', ['Mathematik']],
    ['the id', '12', ['Deutsch']]
  ])('should find groups by %s', (_, filter, names) => {
    (mockBackendService.getWorkspaceGroupList as jest.Mock).mockReturnValue(of([
      { id: 3, name: 'Mathematik' }, { id: 12, name: 'Deutsch' }
    ]));
    component.createUserList();

    component.objectsDatasource.filter = filter;

    expect(component.objectsDatasource.filteredData.map(group => group.name)).toEqual(names);
  });
});
