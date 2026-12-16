// eslint-disable-next-line max-classes-per-file
import {
  ComponentFixture, TestBed, fakeAsync, flushMicrotasks
} from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  Component, EventEmitter, Input, LOCALE_ID, Output
} from '@angular/core';
import { formatDate } from '@angular/common';
import { ConfirmDialogComponent } from '@studio-lite-lib/iqb-components';
import { MatTableModule } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { UserFullDto, UserSessionInfoDto, WorkspaceGroupInListDto } from '@studio-lite-lib/api-dto';
import { FormControl, FormGroup, UntypedFormGroup } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { ADMIN_USER_LIST_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { AppConfig } from '../../../../classes/app-config.class';
import { WorkspaceGroupToCheckCollection } from '../../models/workspace-group-to-check-collection.class';
import { UserWorkspacesComponent } from '../user-workspaces/user-workspaces.component';
import { UserSessionsComponent, UserSessionsData } from '../user-sessions/user-sessions.component';
import { DeleteDialogComponent } from '../../../../components/delete-dialog/delete-dialog.component';
import { I18nService } from '../../../../services/i18n.service';
import { environment } from '../../../../../environments/environment';
import { UsersComponent } from './users.component';
import { AppService } from '../../../../services/app.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { BackendService } from '../../services/backend.service';
import { HeartbeatService } from '../../../../services/heartbeat.service';
import { UsersMenuComponent } from '../users-menu/users-menu.component';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';

describe('UsersComponent', () => {
  let component: UsersComponent;
  let fixture: ComponentFixture<UsersComponent>;
  let mockBackendService: Partial<BackendService>;
  let mockAppService: Partial<AppService>;
  let mockSnackBar: Partial<MatSnackBar>;
  let mockDialog: Partial<MatDialog>;
  let mockHeartbeatService: Partial<HeartbeatService>;
  let mockAppBackendService: Partial<AppBackendService>;
  let mockRouter: Partial<Router>;

  const setDocumentVisibility = (visibilityState: 'visible' | 'hidden'): void => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: visibilityState
    });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  @Component({ selector: 'studio-lite-search-filter', template: '', standalone: true })
  class MockSearchFilterComponent {
    @Input() title!: string;
  }

  @Component({ selector: 'studio-lite-users-menu', template: '', standalone: true })
  class MockUsersMenuComponent {
    @Input() selectedUser!: number;
    @Input() selectedRows!: UserFullDto[];

    @Output() userAdded: EventEmitter<UntypedFormGroup> = new EventEmitter<UntypedFormGroup>();
    @Output() userEdited: EventEmitter<{ selection: UserFullDto[], user: UntypedFormGroup }> =
      new EventEmitter<{ selection: UserFullDto[], user: UntypedFormGroup }>();
  }

  beforeEach(async () => {
    mockBackendService = {
      getUsersFull: jest.fn().mockReturnValue(of([])),
      getUsersFullWithActivity: jest.fn().mockReturnValue(of([])),
      getWorkspaceGroupList: jest.fn().mockReturnValue(of([])),
      addUser: jest.fn().mockReturnValue(of(true)),
      changeUserData: jest.fn().mockReturnValue(of(true)),
      deleteUsers: jest.fn().mockReturnValue(of(true)),
      deleteUserSession: jest.fn().mockReturnValue(of(true)),
      deleteUserOrphanedSessions: jest.fn().mockReturnValue(of(true)),
      getWorkspaceGroupsByAdmin: jest.fn().mockReturnValue(of([])),
      setWorkspaceGroupsByAdmin: jest.fn().mockReturnValue(of(true))
    };

    mockAppService = {
      dataLoading: false,
      authData: { ...AppService.defaultAuthData, userId: 7 },
      appConfig: {
        setPageTitle: jest.fn()
      } as unknown as AppConfig,
      getServerTime: jest.fn().mockReturnValue(Date.now())
    };

    mockSnackBar = {
      open: jest.fn()
    };

    mockDialog = {
      open: jest.fn().mockReturnValue({
        afterClosed: jest.fn().mockReturnValue(of(true))
      })
    };

    mockHeartbeatService = {
      refreshActivityPulse: jest.fn()
    };

    mockAppBackendService = {
      logout: jest.fn()
    };

    mockRouter = {
      navigate: jest.fn().mockResolvedValue(true)
    };

    await TestBed.configureTestingModule({
      imports: [
        MatSnackBarModule,
        MatCheckboxModule,
        MatTooltipModule,
        MatIconModule,
        MatTableModule,
        TranslateModule.forRoot(),
        UsersComponent, // Imported here
        MockUsersMenuComponent, // Mocks imported here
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
        { provide: HeartbeatService, useValue: mockHeartbeatService },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: MatDialog, useValue: mockDialog },
        { provide: AppBackendService, useValue: mockAppBackendService },
        { provide: Router, useValue: mockRouter }
      ]
    })
      .overrideComponent(UsersComponent, {
        remove: { imports: [UsersMenuComponent, SearchFilterComponent] },
        add: { imports: [MockUsersMenuComponent, MockSearchFilterComponent] }
      })
      .compileComponents();

    const translateService = TestBed.inject(TranslateService);
    jest.spyOn(translateService, 'instant').mockImplementation((key: string | string[]) => key as string);

    fixture = TestBed.createComponent(UsersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should refresh without activity when explicitly requested', () => {
    component.updateUserList(false);

    expect(mockBackendService.getUsersFull).toHaveBeenCalled();
    expect(mockBackendService.getUsersFullWithActivity).not.toHaveBeenCalled();
    expect(mockHeartbeatService.refreshActivityPulse).not.toHaveBeenCalled();
  });

  it('should refresh with activity intent on periodic polling', () => {
    jest.useFakeTimers();
    setDocumentVisibility('visible');
    component.ngOnInit();

    jest.advanceTimersByTime(ADMIN_USER_LIST_POLL_INTERVAL_MS);

    expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
    expect(mockHeartbeatService.refreshActivityPulse).toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('should refresh heartbeat pulse for visible activity-counting refreshes', () => {
    setDocumentVisibility('visible');

    component.updateUserList(false, true);

    expect(mockHeartbeatService.refreshActivityPulse).toHaveBeenCalled();
    expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
  });

  it('should not refresh heartbeat pulse while hidden', () => {
    setDocumentVisibility('hidden');

    component.updateUserList(false, true);

    expect(mockHeartbeatService.refreshActivityPulse).not.toHaveBeenCalled();
    expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
  });

  it('should not poll when the tab is hidden', () => {
    jest.useFakeTimers();
    setDocumentVisibility('hidden');
    component.ngOnInit();

    jest.runOnlyPendingTimers();

    jest.clearAllMocks();
    jest.advanceTimersByTime(ADMIN_USER_LIST_POLL_INTERVAL_MS * 2);

    expect(mockBackendService.getUsersFullWithActivity).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('should resume polling when the tab becomes visible again', () => {
    jest.useFakeTimers();
    setDocumentVisibility('hidden');
    component.ngOnInit();

    jest.runOnlyPendingTimers();

    jest.clearAllMocks();
    jest.advanceTimersByTime(ADMIN_USER_LIST_POLL_INTERVAL_MS);
    expect(mockBackendService.getUsersFullWithActivity).not.toHaveBeenCalled();

    setDocumentVisibility('visible');
    jest.advanceTimersByTime(ADMIN_USER_LIST_POLL_INTERVAL_MS);

    expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('should handle add user failure', () => {
    (mockBackendService.addUser as jest.Mock).mockReturnValue(of(false));
    const userData = new FormGroup({
      name: new FormControl('test')
    });
    component.addUser(userData);
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.user-not-created', 'error', { duration: 3000 });
  });

  it('should edit user successfully', () => {
    const user = {
      id: 1,
      name: 'oldName',
      description: 'oldDesc',
      firstName: 'oldFirst',
      lastName: 'oldLast',
      email: 'old@test.com',
      isAdmin: false
    } as UserFullDto;
    const userData = new FormGroup({
      password: new FormControl('newPass'),
      name: new FormControl('newName'),
      firstName: new FormControl('newFirst'),
      lastName: new FormControl('newLast'),
      email: new FormControl('new@test.com'),
      description: new FormControl('newDesc'),
      isAdmin: new FormControl(true)
    });
    component.editUser({ selection: [user], user: userData });
    expect(mockBackendService.changeUserData).toHaveBeenCalledWith(1, expect.objectContaining({
      name: 'newName',
      description: 'newDesc',
      firstName: 'newFirst',
      lastName: 'newLast',
      email: 'new@test.com',
      isAdmin: true,
      password: 'newPass'
    }));
    expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.user-edited', '', { duration: 1000 });
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    expect(mockAppBackendService.logout).not.toHaveBeenCalled();
  });

  // The server has ended every session of the account, the administrator's own included (#1901)
  it('should log out when an administrator sets their own password', fakeAsync(() => {
    const user = { id: 7, name: 'admin' } as UserFullDto;
    const userData = new FormGroup({
      name: new FormControl('admin'),
      password: new FormControl('newPass')
    });

    component.editUser({ selection: [user], user: userData });
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/']);
    flushMicrotasks();

    expect(mockAppBackendService.logout).toHaveBeenCalled();
    expect(mockSnackBar.open).toHaveBeenCalledWith('user-profile.new-password', 'user-profile.ok', { duration: 3000 });
    expect(mockBackendService.getUsersFullWithActivity).not.toHaveBeenCalled();
    expect(mockAppService.dataLoading).toBe(false);
  }));

  it('should stay logged in when an administrator changes their own data without a password', fakeAsync(() => {
    const user = { id: 7, name: 'admin' } as UserFullDto;
    const userData = new FormGroup({
      name: new FormControl('newAdmin'),
      password: new FormControl('')
    });

    component.editUser({ selection: [user], user: userData });
    flushMicrotasks();

    expect(mockRouter.navigate).not.toHaveBeenCalled();
    expect(mockAppBackendService.logout).not.toHaveBeenCalled();
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.user-edited', '', { duration: 1000 });
  }));

  it('should stay logged in when setting their own password fails', fakeAsync(() => {
    (mockBackendService.changeUserData as jest.Mock).mockReturnValue(of(false));
    const user = { id: 7, name: 'admin' } as UserFullDto;
    const userData = new FormGroup({
      name: new FormControl('admin'),
      password: new FormControl('newPass')
    });

    component.editUser({ selection: [user], user: userData });
    flushMicrotasks();

    expect(mockRouter.navigate).not.toHaveBeenCalled();
    expect(mockAppBackendService.logout).not.toHaveBeenCalled();
  }));

  it('should handle edit user failure', () => {
    (mockBackendService.changeUserData as jest.Mock).mockReturnValue(of(false));
    const user = { id: 1, name: 'oldName' } as UserFullDto;
    const userData = new FormGroup({ name: new FormControl('newName') });
    component.editUser({ selection: [user], user: userData });
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.user-not-edited', 'error', { duration: 3000 });
  });

  it('should delete users successfully', () => {
    const users = [{ id: 1, isLoggedIn: true }, { id: 2, isLoggedIn: false }] as UserFullDto[];
    component.deleteUsers(users);
    expect(mockBackendService.deleteUsers).toHaveBeenCalledWith([1, 2]);
    expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.users-deleted', '', { duration: 1000 });
  });

  it('should delete a specific session and refresh the user list', () => {
    const user = {
      id: 1,
      name: 'user1',
      sessions: [{ sessionId: 's1', activityStatus: 'orphaned' }]
    } as UserFullDto;

    component.endSession(user, { sessionId: 's1', activityStatus: 'orphaned' });

    expect(mockBackendService.deleteUserSession).toHaveBeenCalledWith(1, 's1');
    expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
  });

  // The dot swallows the click, so the row never becomes selected -- deletion must work
  // from the row it was clicked in.
  it('should delete a session of an unselected row', () => {
    const user = {
      id: 4,
      name: 'user4',
      sessions: [{ sessionId: 's4', activityStatus: 'orphaned' }]
    } as UserFullDto;

    component.endSession(user, { sessionId: 's4', activityStatus: 'orphaned' });

    expect(component.tableSelectionRow.isEmpty()).toBe(true);
    expect(mockBackendService.deleteUserSession).toHaveBeenCalledWith(4, 's4');
  });

  // Any session can be ended, not only an orphaned one; someone may be working in an active one (#2508)
  describe('ending a session', () => {
    const lastActivity = new Date('2026-12-15T14:32:00');
    const user: UserFullDto = { id: 5, name: 'erna' };

    // The outer setup has instant() answer with the key.
    const shownTime = (): string => formatDate(
      lastActivity, TestBed.inject(I18nService).shortDateTimeFormat, TestBed.inject(LOCALE_ID)
    );

    it.each<[UserSessionInfoDto['activityStatus'], unknown, string, () => Record<string, string | number>]>([
      [
        'active',
        ConfirmDialogComponent,
        'admin.end-active-session',
        () => ({ minutes: 30, time: shownTime(), name: 'erna' })
      ],
      ['passive', ConfirmDialogComponent, 'admin.end-passive-session', () => ({ name: 'erna' })],
      ['orphaned', DeleteDialogComponent, 'admin.delete-orphaned-session', () => ({ session: 's5', name: 'erna' })]
    ])('should ask before ending a %s session, and end it once confirmed', (activityStatus, dialog, text, params) => {
      component.endSession(user, { sessionId: 's5', activityStatus, lastActivity });

      expect(TestBed.inject(TranslateService).instant).toHaveBeenCalledWith(text, params());
      expect(mockDialog.open).toHaveBeenCalledWith(
        dialog,
        expect.objectContaining({ data: expect.objectContaining({ content: text }) })
      );
      expect(mockBackendService.deleteUserSession).toHaveBeenCalledWith(5, 's5');
    });
  });

  describe('the sessions of an account', () => {
    const sessionsOf = (id: number, ...statuses: UserSessionInfoDto['activityStatus'][]): UserFullDto => ({
      id,
      name: `user${id}`,
      sessions: statuses.map((activityStatus, index) => ({ sessionId: `s${id}-${index}`, activityStatus }))
    });

    // A poll keeps the rows and the dialog open; a full load starts the list afresh.
    const loadUsers = (users: UserFullDto[], poll = false): void => {
      (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
      component.updateUserList(!poll, true);
      fixture.detectChanges();
    };

    const buttonOf = (name: string): HTMLElement | null => {
      const row = Array.from(fixture.nativeElement.querySelectorAll('mat-row') as NodeListOf<HTMLElement>)
        .find(element => element.textContent?.includes(name));
      return row?.querySelector('[data-cy="admin-users-sessions"]') ?? null;
    };

    const openedData = (): UserSessionsData => {
      const call = (mockDialog.open as jest.Mock).mock.calls
        .find(([dialog]) => dialog === UserSessionsComponent);
      return call?.[1].data;
    };

    it('should open them from the dots of the row, without selecting the row', () => {
      loadUsers([sessionsOf(3, 'active', 'passive')]);

      buttonOf('user3')?.click();

      expect(openedData().name).toBe('user3');
      expect(openedData().sessions().map(session => session.sessionId)).toEqual(['s3-0', 's3-1']);
      expect(component.tableSelectionRow.selected).toEqual([]);
    });

    it('should offer no sessions to open for an account with neither an active nor a passive one', () => {
      loadUsers([sessionsOf(3), sessionsOf(4, 'orphaned')]);

      expect(buttonOf('user3')).toBeNull();
      expect(buttonOf('user4')).toBeNull();
    });

    // A state that changed or a session that went shows in the open dialog as in the list.
    it('should hand the dialog the sessions of the last poll', () => {
      loadUsers([sessionsOf(3, 'active', 'passive')]);
      buttonOf('user3')?.click();

      loadUsers([sessionsOf(3, 'passive')], true);

      expect(openedData().sessions().map(session => session.activityStatus)).toEqual(['passive']);
    });

    it('should ask before ending the session the dialog hands back', () => {
      loadUsers([sessionsOf(3, 'active')]);
      buttonOf('user3')?.click();

      openedData().end({ sessionId: 's3-0', activityStatus: 'active' });

      expect(mockDialog.open).toHaveBeenCalledWith(ConfirmDialogComponent, expect.anything());
      expect(mockBackendService.deleteUserSession).toHaveBeenCalledWith(3, 's3-0');
    });
  });

  // What an administrator looks up before deleting an account (#942)
  describe('the workspaces of an account', () => {
    beforeEach(() => {
      (mockBackendService.getUsersFullWithActivity as jest.Mock)
        .mockReturnValue(of([{ id: 7, name: 'own' }, { id: 3, name: 'hugo' }] as UserFullDto[]));
      component.updateUserList();
      fixture.detectChanges();
    });

    const buttonOf = (name: string): HTMLElement => {
      const row = Array.from(fixture.nativeElement.querySelectorAll('mat-row') as NodeListOf<HTMLElement>)
        .find(element => element.textContent?.includes(name));
      return row?.querySelector('[data-cy="admin-users-workspaces"]') as HTMLElement;
    };

    it('should open them for the account of the row, without selecting the row', () => {
      buttonOf('hugo').click();

      expect(mockDialog.open).toHaveBeenCalledWith(
        UserWorkspacesComponent,
        expect.objectContaining({ data: { id: 3, name: 'hugo' } })
      );
      expect(component.tableSelectionRow.selected).toEqual([]);
    });

    // The button says how many there are (#2441)
    it('should show the number of workspaces on the button', () => {
      (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of([
        { id: 7, name: 'own', workspaceCount: 0 },
        { id: 3, name: 'hugo', workspaceCount: 1 },
        { id: 4, name: 'erna', workspaceCount: 12 }
      ] as UserFullDto[]));

      component.updateUserList();
      fixture.detectChanges();

      expect(['own', 'hugo', 'erna'].map(name => buttonOf(name).textContent?.trim()))
        .toEqual(['0', '1', '12']);
    });

    // A bare number tells a screen reader nothing; the label says what it counts (#2441)
    it('should name the number in the label of the button', () => {
      const translateService = TestBed.inject(TranslateService);
      translateService.setTranslation('de', {
        user: { 'show-workspaces-count': 'Arbeitsbereiche anzeigen ({{count}})' }
      });
      translateService.use('de');
      (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of([
        { id: 4, name: 'erna', workspaceCount: 12 }
      ] as UserFullDto[]));

      component.updateUserList();
      fixture.detectChanges();

      expect(buttonOf('erna').getAttribute('aria-label')).toBe('Arbeitsbereiche anzeigen (12)');
    });

    // The poll changes rows in place; sorted by the count, a changed one must move (#2441)
    it('should sort again by the count when the poll brings a changed one', () => {
      const users = (hugo: number) => [
        { id: 7, name: 'own', workspaceCount: 1 },
        { id: 3, name: 'hugo', workspaceCount: hugo },
        { id: 4, name: 'erna', workspaceCount: 2 }
      ] as UserFullDto[];
      const shownOrder = () => Array.from(fixture.nativeElement.querySelectorAll('mat-row') as NodeListOf<HTMLElement>)
        .map(row => ['own', 'hugo', 'erna'].find(name => row.textContent?.includes(name)));
      (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users(0)));
      component.updateUserList();
      component.sort.sort({ id: 'workspaceCount', start: 'asc', disableClear: true });
      fixture.detectChanges();
      expect(shownOrder()).toEqual(['hugo', 'own', 'erna']);

      (mockBackendService.getUsersFull as jest.Mock).mockReturnValue(of(users(3)));
      component.updateUserList(false);
      fixture.detectChanges();

      expect(shownOrder()).toEqual(['own', 'erna', 'hugo']);
    });
  });

  describe('deleteOrphanedSessions', () => {
    it('should clear the orphaned sessions of the selected user and refresh the list', () => {
      component.tableSelectionRow.select({
        id: 1,
        name: 'user1',
        sessions: [
          { sessionId: 's1', activityStatus: 'orphaned' },
          { sessionId: 's2', activityStatus: 'active' }
        ]
      } as UserFullDto);

      component.deleteOrphanedSessions();

      expect(mockBackendService.deleteUserOrphanedSessions).toHaveBeenCalledWith(1);
      expect(mockBackendService.getUsersFullWithActivity).toHaveBeenCalled();
    });

    it('should do nothing without a selected user', () => {
      component.deleteOrphanedSessions();

      expect(mockBackendService.deleteUserOrphanedSessions).not.toHaveBeenCalled();
    });
  });

  // The menu decides whether to offer the clear action from the selected row's sessions.
  // CDK's SelectionModel caches its selected array, so that only reaches the menu if the
  // poll really replaces the selection -- which it does by re-selecting the fresh DTO.
  it('should hand on a fresh selection when a poll changes the selected sessions', () => {
    const initial = [{
      id: 1, name: 'u', isLoggedIn: true, sessions: [{ sessionId: 's1', activityStatus: 'active' }]
    }] as UserFullDto[];
    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(initial));
    component.updateUserList();
    component.tableSelectionRow.select(component.objectsDatasource.data[0]);
    const selectionBefore = component.tableSelectionRow.selected;
    expect(selectionBefore[0].sessions?.map(s => s.activityStatus)).toEqual(['active']);

    const polled = [{
      id: 1,
      name: 'u',
      isLoggedIn: true,
      sessions: [
        { sessionId: 's1', activityStatus: 'active' },
        { sessionId: 's2', activityStatus: 'orphaned' }
      ]
    }] as UserFullDto[];
    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(polled));
    component.updateUserList(false, true);

    expect(component.tableSelectionRow.selected).not.toBe(selectionBefore);
    expect(component.tableSelectionRow.selected[0].sessions?.map(s => s.activityStatus))
      .toEqual(['active', 'orphaned']);
  });

  // Switching to another tab cancelled the list, whose answer alone took the spinner down (#2105)
  it('should take the spinner down when the page is left while the list loads', () => {
    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(new Subject<UserFullDto[]>());
    component.updateUserList();
    expect(mockAppService.dataLoading).toBe(true);

    fixture.destroy();

    expect(mockAppService.dataLoading).toBe(false);
  });

  // A check set before the groups of the selected user arrived was reset by them, and so was one
  // set before a poll selected the fresh row of the same user again (#2056).
  describe('while the groups of the selected user load', () => {
    const groups = [{ id: 1, name: 'g1' }, { id: 2, name: 'g2' }] as WorkspaceGroupInListDto[];
    const users = [{ id: 1, name: 'u1' }, { id: 2, name: 'u2' }] as UserFullDto[];
    let groupsOf1: Subject<WorkspaceGroupInListDto[] | null>;
    let groupsOf2: Subject<WorkspaceGroupInListDto[] | null>;

    const checkboxes = (): HTMLInputElement[] => Array.from(
      fixture.nativeElement.querySelectorAll('mat-checkbox input[type="checkbox"]')
    );
    const saveButton = (): HTMLButtonElement => fixture.nativeElement
      .querySelector('[data-cy="admin-users-save-button"]');
    // ngModel hands a changed disabled on to the checkbox in a promise of its own, which
    // fakeAsync does not reach
    const render = async (): Promise<void> => {
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
    };
    const selectUser = (index: number): void => {
      component.tableSelectionRow.select(component.objectsDatasource.data[index]);
    };
    const checkGroup = (id: number): void => {
      component.userWorkspaceGroups.entries.find(group => group.id === id)!.isChecked = true;
      component.userWorkspaceGroups.updateHasChanged();
    };

    beforeEach(() => {
      groupsOf1 = new Subject<WorkspaceGroupInListDto[] | null>();
      groupsOf2 = new Subject<WorkspaceGroupInListDto[] | null>();
      (mockBackendService.getWorkspaceGroupList as jest.Mock).mockReturnValue(of(groups));
      (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
      (mockBackendService.getWorkspaceGroupsByAdmin as jest.Mock)
        .mockImplementation((id: number) => (id === 1 ? groupsOf1 : groupsOf2));
      component.createWorkspaceList();
    });

    it('should lock the checks until the groups have arrived', async () => {
      await render();
      selectUser(0);
      fixture.detectChanges();

      expect(checkboxes()).toHaveLength(2);
      expect(checkboxes().every(input => input.disabled)).toBe(true);

      groupsOf1.next([]);
      await render();

      expect(checkboxes().every(input => !input.disabled)).toBe(true);
    });

    it('should not save the checks of the user before onto the one still loading', () => {
      selectUser(0);
      groupsOf1.next([]);
      checkGroup(1);
      selectUser(1);
      fixture.detectChanges();

      expect(saveButton().disabled).toBe(true);

      component.saveWorkspaces();

      expect(mockBackendService.setWorkspaceGroupsByAdmin).not.toHaveBeenCalled();
    });

    it('should drop the late groups of the user selected before', () => {
      selectUser(0);
      selectUser(1);

      groupsOf1.next([groups[0]]);

      expect(component.userWorkspaceGroups.getChecks()).toEqual([]);

      groupsOf2.next([groups[1]]);

      expect(component.userWorkspaceGroups.getChecks()).toEqual([2]);
      expect(mockAppService.dataLoading).toBe(false);
    });

    it('should take the spinner down when the page is left before the groups arrive', () => {
      selectUser(0);

      fixture.destroy();

      expect(mockAppService.dataLoading).toBe(false);
    });

    // Without them the user administered no group, and saving one check replaced the stored ones
    // (#2070).
    it('should keep the checks locked when the groups could not be loaded', async () => {
      const notLoadedHint = (): HTMLElement | null => fixture.nativeElement
        .querySelector('[data-cy="admin-users-groups-not-loaded"]');
      await render();
      selectUser(0);
      groupsOf1.next(null);
      await render();

      expect(notLoadedHint()).not.toBeNull();
      expect(checkboxes()).toHaveLength(0);
      expect(mockAppService.dataLoading).toBe(false);

      checkGroup(1);
      fixture.detectChanges();

      expect(saveButton().disabled).toBe(true);

      component.saveWorkspaces();

      expect(mockBackendService.setWorkspaceGroupsByAdmin).not.toHaveBeenCalled();

      component.tableSelectionRow.clear();
      fixture.detectChanges();

      expect(notLoadedHint()).toBeNull();

      selectUser(1);
      groupsOf2.next([groups[1]]);
      await render();

      expect(notLoadedHint()).toBeNull();
      expect(checkboxes().every(input => !input.disabled)).toBe(true);
    });

    it('should keep an unsaved check when a poll selects the same user again', () => {
      selectUser(0);
      groupsOf1.next([]);
      checkGroup(1);
      (mockBackendService.getUsersFullWithActivity as jest.Mock)
        .mockReturnValue(of(users.map(user => ({ ...user }))));

      component.updateUserList(false, true);

      expect(mockBackendService.getWorkspaceGroupsByAdmin).toHaveBeenCalledTimes(1);
      expect(component.userWorkspaceGroups.getChecks()).toEqual([1]);
      expect(component.userWorkspaceGroups.hasChanged).toBe(true);
      expect(mockSnackBar.open).not.toHaveBeenCalledWith('access-rights.not-saved', 'warning', { duration: 3000 });
    });

    it('should deselect the selected user with one click after a poll', () => {
      selectUser(0);
      groupsOf1.next([]);
      (mockBackendService.getUsersFullWithActivity as jest.Mock)
        .mockReturnValue(of(users.map(user => ({ ...user }))));
      component.updateUserList(false, true);

      component.toggleRowSelection(component.objectsDatasource.data[0]);

      expect(component.tableSelectionRow.selected).toEqual([]);
      expect(component.selectedUser).toBe(0);
    });
  });

  it('should handle delete users failure', () => {
    (mockBackendService.deleteUsers as jest.Mock).mockReturnValue(of(false));
    const users = [{ id: 1 }] as UserFullDto[];
    component.deleteUsers(users);
    expect(mockSnackBar.open).toHaveBeenCalledWith('admin.users-not-deleted', 'error', { duration: 3000 });
  });

  it('should update workspace group list when user is selected', () => {
    const mockGroups = [{ id: 1, name: 'group1' }];
    (mockBackendService.getWorkspaceGroupsByAdmin as jest.Mock).mockReturnValue(of(mockGroups));
    component.selectedUser = 123;
    component.updateWorkspaceGroupList();
    expect(mockBackendService.getWorkspaceGroupsByAdmin).toHaveBeenCalledWith(123);
  });

  it('should warn if workspace group list has changed before update', () => {
    component.userWorkspaceGroups = {
      hasChanged: true,
      setChecks: jest.fn()
    } as unknown as WorkspaceGroupToCheckCollection;
    component.selectedUser = 0;
    component.updateWorkspaceGroupList();
    expect(mockSnackBar.open).toHaveBeenCalledWith('access-rights.not-saved', 'warning', { duration: 3000 });
  });

  it('should save workspaces successfully', () => {
    component.selectedUser = 123;
    component.userWorkspaceGroups = {
      hasChanged: true,
      getChecks: jest.fn().mockReturnValue([]),
      setHasChangedFalse: jest.fn(),
      sortEntries: jest.fn()
    } as unknown as WorkspaceGroupToCheckCollection;
    component.saveWorkspaces();
    expect(mockBackendService.setWorkspaceGroupsByAdmin).toHaveBeenCalled();
    expect(mockSnackBar.open).toHaveBeenCalledWith('access-rights.changed', '', { duration: 1000 });
  });

  it('should handle save workspaces failure', () => {
    (mockBackendService.setWorkspaceGroupsByAdmin as jest.Mock).mockReturnValue(of(false));
    component.selectedUser = 123;
    component.userWorkspaceGroups = {
      hasChanged: true,
      getChecks: jest.fn().mockReturnValue([])
    } as unknown as WorkspaceGroupToCheckCollection;
    component.saveWorkspaces();
    expect(mockSnackBar.open).toHaveBeenCalledWith('access-rights.not-changed', 'error', { duration: 3000 });
  });

  it('should calculate session and logged-in counts from activityStatus', () => {
    const users = [
      {
        id: 1,
        name: 'a',
        activityStatus: 'active',
        isLoggedIn: true,
        sessions: [
          { sessionId: 's1', activityStatus: 'active' },
          { sessionId: 's5', activityStatus: 'orphaned' }
        ]
      },
      {
        id: 2,
        name: 'p',
        activityStatus: 'passive',
        isLoggedIn: true,
        sessions: [
          { sessionId: 's2', activityStatus: 'passive' },
          { sessionId: 's3', activityStatus: 'active' }
        ]
      },
      {
        id: 3,
        name: 'i',
        activityStatus: 'inactive',
        isLoggedIn: false,
        sessions: []
      }
    ] as UserFullDto[];

    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
    component.updateUserList();

    expect(component.loggedInUserCount).toBe(2);
    expect(component.activeSessionCount).toBe(2);
    expect(component.passiveSessionCount).toBe(1);
    expect(component.orphanedSessionCount).toBe(1);
  });

  it('should draw the passive sessions of an account as one dot with their count, after the active one (#2150)', () => {
    const users = [
      {
        id: 1,
        name: 'a',
        activityStatus: 'active',
        isLoggedIn: true,
        sessions: [
          { sessionId: 'p1', activityStatus: 'passive', lastActivity: new Date(2026, 10, 9, 9, 30) },
          { sessionId: 'a1', activityStatus: 'active', lastActivity: new Date() },
          { sessionId: 'p2', activityStatus: 'passive', lastActivity: new Date(2026, 10, 10, 9, 30) },
          { sessionId: 'p3', activityStatus: 'passive', lastActivity: new Date(2026, 10, 11, 9, 30) }
        ]
      }
    ] as UserFullDto[];

    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
    component.updateUserList();
    fixture.detectChanges();

    const cell: HTMLElement = fixture.nativeElement.querySelector('mat-cell.mat-column-active');
    const marks = ['active-dot', 'passive-dot', 'passive-count', 'orphaned-dot'];
    expect(Array.from(cell.querySelectorAll('span')).map(child => marks.find(mark => child.classList.contains(mark))))
      .toEqual(['active-dot', 'passive-dot', 'passive-count']);
    expect(cell.querySelector('.passive-count')?.textContent?.trim()).toBe('3');
  });

  it('should draw the active sessions of an account as one dot with their count, like the passive ones (#2282)', () => {
    const users = [
      {
        id: 1,
        name: 'r',
        activityStatus: 'active',
        isLoggedIn: true,
        sessions: [
          { sessionId: 'a1', activityStatus: 'active', lastActivity: new Date() },
          { sessionId: 'p1', activityStatus: 'passive', lastActivity: new Date(2026, 10, 9, 9, 30) },
          { sessionId: 'a2', activityStatus: 'active', lastActivity: new Date() },
          { sessionId: 'p2', activityStatus: 'passive', lastActivity: new Date(2026, 10, 10, 9, 30) }
        ]
      }
    ] as UserFullDto[];

    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
    component.updateUserList();
    fixture.detectChanges();

    const cell: HTMLElement = fixture.nativeElement.querySelector('mat-cell.mat-column-active');
    const marks = ['active-dot', 'active-count', 'passive-dot', 'passive-count', 'orphaned-dot'];
    expect(Array.from(cell.querySelectorAll('span')).map(child => marks.find(mark => child.classList.contains(mark))))
      .toEqual(['active-dot', 'active-count', 'passive-dot', 'passive-count']);
    expect(cell.querySelector('.active-count')?.textContent?.trim()).toBe('2');
  });

  it('should not treat logged-in users as logged-out when activityStatus is missing', () => {
    const users = [
      {
        id: 1,
        name: 'u',
        isLoggedIn: true
      },
      {
        id: 2,
        name: 'v',
        isLoggedIn: false
      }
    ] as UserFullDto[];

    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
    component.updateUserList();

    expect(component.loggedInUserCount).toBe(1);
    expect(component.activeSessionCount).toBe(0);
  });
  describe('custom sorting logic', () => {
    it('should sort users by lastActivity (activityStatus category weight, then date, then name)', () => {
      const users = [
        {
          id: 1, name: 'Inactive B', activityStatus: 'inactive', lastActivity: undefined
        },
        {
          id: 2, name: 'Active User', activityStatus: 'active', lastActivity: new Date('2026-06-17T12:00:00Z')
        },
        {
          id: 3, name: 'Passive User', activityStatus: 'passive', lastActivity: new Date('2026-06-17T11:00:00Z')
        },
        {
          id: 4, name: 'Inactive A', activityStatus: 'inactive', lastActivity: undefined
        },
        {
          id: 5, name: 'Newer Active', activityStatus: 'active', lastActivity: new Date('2026-06-17T13:00:00Z')
        }
      ] as UserFullDto[];

      (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
      component.updateUserList(true); // force recreate datasource

      // Sort by lastActivity asc
      const sortedAsc = component.objectsDatasource
        .sortData(users.slice(), { active: 'lastActivity', direction: 'asc' } as MatSort);
      expect(sortedAsc.map(u => u.name)).toEqual([
        'Inactive B',
        'Inactive A',
        'Passive User',
        'Active User',
        'Newer Active'
      ]);

      // Sort by lastActivity desc
      const sortedDesc = component.objectsDatasource
        .sortData(users.slice(), { active: 'lastActivity', direction: 'desc' } as MatSort);
      expect(sortedDesc.map(u => u.name)).toEqual([
        'Newer Active',
        'Active User',
        'Passive User',
        'Inactive B',
        'Inactive A'
      ]);
    });

    it('should sort the name column by the name shown (#2145)', () => {
      const users = [
        { id: 1, name: 'bert' },
        {
          id: 2, name: 'zoe', lastName: 'Abel', firstName: 'Zoe'
        },
        { id: 3, name: 'anna', lastName: 'Zimmer' }
      ] as UserFullDto[];
      (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of(users));
      component.updateUserList(true);

      const sorted = component.objectsDatasource
        .sortData(users.slice(), { active: 'lastName', direction: 'asc' } as MatSort);

      expect(sorted.map(user => user.name)).toEqual(['zoe', 'bert', 'anna']);
    });
  });

  // Esc, a click beside the dialog and navigation close it with undefined (#1844)
  describe.each([false, undefined])('when the confirmation closes with %s', result => {
    const user: UserFullDto = {
      id: 4, name: 'user4', sessions: [{ sessionId: 's4', activityStatus: 'orphaned' }]
    };

    it.each<[string, (users: UsersComponent) => void, keyof BackendService]>([
      ['the user', users => users.deleteUsers([user]), 'deleteUsers'],
      ['an orphaned session', users => users.endSession(user, user.sessions![0]), 'deleteUserSession'],
      ['an active session', users => users.endSession(user, { sessionId: 's5', activityStatus: 'active' }),
        'deleteUserSession'],
      ['all orphaned sessions', users => {
        users.tableSelectionRow.select(user);
        users.deleteOrphanedSessions();
      }, 'deleteUserOrphanedSessions']
    ])('should not delete %s', (_, act, method) => {
      (mockDialog.open as jest.Mock).mockReturnValue({ afterClosed: () => of(result) });

      act(component);

      expect(mockDialog.open).toHaveBeenCalled();
      expect(mockBackendService[method]).not.toHaveBeenCalled();
    });
  });

  it('should show a user who replaced another between two polls', () => {
    (mockBackendService.getUsersFullWithActivity as jest.Mock)
      .mockReturnValue(of([{ id: 1, name: 'anna' }, { id: 2, name: 'bert' }]));
    component.updateUserList();

    (mockBackendService.getUsersFullWithActivity as jest.Mock)
      .mockReturnValue(of([{ id: 1, name: 'anna' }, { id: 3, name: 'carl' }]));
    component.updateUserList(false, true);

    expect(component.objectsDatasource.data.map(user => user.name)).toEqual(['anna', 'carl']);
  });

  it.each<[string, string, string[]]>([
    ['part of the login name in any case', 'ann', ['Anna']],
    ['the last name', 'müll', ['Anna']],
    ['the email, also beside a user without one', 'example.org', ['bert']]
  ])('should find users by %s', (_, filter, names) => {
    (mockBackendService.getUsersFullWithActivity as jest.Mock).mockReturnValue(of([
      { id: 1, name: 'Anna', lastName: 'Müller' },
      { id: 2, name: 'bert', email: 'bert@example.org' }
    ]));
    component.updateUserList();

    component.objectsDatasource.filter = filter;

    expect(component.objectsDatasource.filteredData.map(user => user.name)).toEqual(names);
  });
});
