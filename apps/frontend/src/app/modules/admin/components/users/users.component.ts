import {
  MatTable, MatColumnDef, MatHeaderCellDef,
  MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow
} from '@angular/material/table';
import {
  ViewChild, Component, OnInit, OnDestroy, LOCALE_ID, computed, inject, signal
} from '@angular/core';
import { formatDate } from '@angular/common';
import {
  fromEvent, Subject, Subscription, timer
} from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { UntypedFormGroup, FormsModule } from '@angular/forms';
import { SelectionModel } from '@angular/cdk/collections';
import {
  CreateUserDto, UserFullDto, WorkspaceGroupInListDto, UserSessionInfoDto
} from '@studio-lite-lib/api-dto';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { MatTooltip } from '@angular/material/tooltip';
import { MatButton, MatFabButton, MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';

import { MatIcon } from '@angular/material/icon';
import { startWith, takeUntil } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { ADMIN_USER_LIST_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { WorkspaceGroupToCheckCollection } from '../../models/workspace-group-to-check-collection.class';
import { IsSelectedIdPipe } from '../../../../pipes/is-selected-id.pipe';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { UsersMenuComponent } from '../users-menu/users-menu.component';
import { EntriesDividerComponent } from '../../../../components/entries-divider/entries-divider.component';
import {
  BackendService
} from '../../services/backend.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { AppService } from '../../../../services/app.service';
import { HeartbeatService } from '../../../../services/heartbeat.service';
import { DeleteDialogComponent } from '../../../../components/delete-dialog/delete-dialog.component';
import { CountSessionsWithStatusPipe } from '../../../../pipes/count-sessions-with-status.pipe';
import { SessionSummaryPipe } from '../../../../pipes/session-summary.pipe';
import { ChangeResultService } from '../../../../services/change-result.service';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { UserFullNamePipe } from '../../../../pipes/user-full-name.pipe';
import { sortNameColumnAsShown } from '../../../../utils/user-name-sort.utils';
import { UserWorkspacesComponent, UserWorkspacesData } from '../user-workspaces/user-workspaces.component';
import { UserSessionsComponent, UserSessionsData } from '../user-sessions/user-sessions.component';
import { I18nService } from '../../../../services/i18n.service';
import { ACTIVE_THRESHOLD_MS } from '../../../../app.constants';

/**
 * The user administration: every account with its sessions and what it may administer, and the acts
 * on a selected user -- create, change, delete, end a session, and clear those nobody can return to.
 *
 * The list reloads itself on a timer so the session states do not go stale while it is open. That
 * poll is marked as a background request, so an open list does not keep its own session alive.
 */
@Component({
  selector: 'studio-lite-users',
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.scss'],

  imports: [
    UsersMenuComponent, SearchFilterComponent, MatTable, MatSort, MatColumnDef, MatHeaderCellDef, MatHeaderCell,
    MatCheckbox, MatCellDef, MatCell, MatSortHeader, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatTooltip,
    FormsModule, TranslateModule, IsSelectedIdPipe, MatButton, MatFabButton, MatIconButton, MatIcon,
    EntriesDividerComponent, CountSessionsWithStatusPipe, SessionSummaryPipe, UserFullNamePipe
  ]
})
export class UsersComponent implements OnInit, OnDestroy {
  objectsDatasource = new TextSortTableDataSource<UserFullDto>();
  displayedColumns = [
    'active', 'name', 'displayName', 'isAdmin', 'email', 'id', 'workspaces', 'description', 'actions'
  ];

  tableSelectionRow = new SelectionModel <UserFullDto>(false, []);
  selectedUser = 0;
  userWorkspaceGroups = new WorkspaceGroupToCheckCollection([]);
  loggedInUserCount = 0;
  activeSessionCount = 0;
  passiveSessionCount = 0;
  orphanedSessionCount = 0;
  // Its row offers no delete button, its dialog no way to give up the administrator right: the
  // API refuses both (#1949, #1950).
  readonly ownUserId: number;
  private readonly loadingGroupsState = signal(false);
  // A check set before the groups of the selected user arrive would be reset by them (#2056).
  readonly loadingGroups = this.loadingGroupsState.asReadonly();
  private readonly groupsNotLoadedState = signal(false);
  // Saving a check onto the empty list would replace the stored groups (#2070).
  readonly groupsNotLoaded = this.groupsNotLoadedState.asReadonly();
  readonly groupsLocked = computed(() => this.loadingGroups() || this.groupsNotLoaded());
  // The users as the last load brought them, for the sessions dialog to follow (#2508).
  private readonly usersState = signal<UserFullDto[]>([]);
  private readonly users = this.usersState.asReadonly();
  private groupsRequest?: Subscription;
  private pollingSubscription: Subscription | null = null;
  private readonly ngUnsubscribe = new Subject<void>();

  @ViewChild(MatSort) sort = new MatSort();

  private changeResult = inject(ChangeResultService);
  private i18nService = inject(I18nService);
  private locale = inject(LOCALE_ID);

  constructor(
    private appService: AppService,
    private backendService: BackendService,
    private heartbeatService: HeartbeatService,
    private snackBar: MatSnackBar,
    private translateService: TranslateService,
    private dialog: MatDialog,
    private appBackendService: AppBackendService,
    private router: Router
  ) {
    this.ownUserId = this.appService.authData.userId;
    this.tableSelectionRow.changed.pipe(takeUntil(this.ngUnsubscribe)).subscribe(
      r => {
        const selectedUser = r.added.length > 0 ? r.added[0].id : 0;
        // A poll selects the fresh row of the user already selected; loading the user's groups
        // again would reset the checks not saved yet (#2056).
        if (selectedUser && selectedUser === this.selectedUser) return;
        this.selectedUser = selectedUser;
        this.updateWorkspaceGroupList();
      }
    );
  }

  ngOnInit(): void {
    setTimeout(() => {
      this.createWorkspaceList();
    });

    if (typeof document !== 'undefined') {
      fromEvent(document, 'visibilitychange')
        .pipe(
          startWith(null),
          takeUntil(this.ngUnsubscribe)
        )
        .subscribe(() => {
          if (UsersComponent.isTabVisible()) {
            this.startPolling();
          } else {
            this.stopPolling();
          }
        });
    } else {
      this.startPolling();
    }
  }

  ngOnDestroy(): void {
    this.stopPolling();
    // The requests cancelled below cannot take the spinner down any more (#2105)
    this.appService.dataLoading = false;
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  addUser(userData: UntypedFormGroup): void {
    this.appService.dataLoading = true;
    const user: CreateUserDto = {
      name: userData.get('name')?.value,
      password: userData.get('password')?.value,
      isAdmin: userData.get('isAdmin')?.value,
      description: userData.get('description')?.value,
      firstName: userData.get('firstName')?.value,
      lastName: userData.get('lastName')?.value,
      email: userData.get('email')?.value
    };
    this.backendService.addUser(user).pipe(takeUntil(this.ngUnsubscribe)).subscribe(
      respOk => {
        this.updateUserList();
        this.changeResult.show(respOk, 'admin.user-created', 'admin.user-not-created');
      }
    );
  }

  editUser(value: { selection: UserFullDto[], user: UntypedFormGroup }): void {
    this.appService.dataLoading = true;
    const id = value.selection[0].id;
    const newPassword: string = value.user.get('password')?.value;
    const newName: string = value.user.get('name')?.value;
    const newFirstName: string = value.user.get('firstName')?.value;
    const newLastName: string = value.user.get('lastName')?.value;
    const newEmail: string = value.user.get('email')?.value;
    const newDescription: string = value.user.get('description')?.value;
    const newIsAdmin: boolean = value.user.get('isAdmin')?.value;
    const changedData: UserFullDto = { id: id };
    if (newName !== value.selection[0].name) changedData.name = newName;
    if (newDescription !== value.selection[0].description) changedData.description = newDescription;
    if (newFirstName !== value.selection[0].firstName) changedData.firstName = newFirstName;
    if (newLastName !== value.selection[0].lastName) changedData.lastName = newLastName;
    if (newEmail !== value.selection[0].email) changedData.email = newEmail;
    if (newPassword) changedData.password = newPassword;
    if (newIsAdmin !== value.selection[0].isAdmin) changedData.isAdmin = newIsAdmin;
    this.backendService.changeUserData(id, changedData).pipe(takeUntil(this.ngUnsubscribe)).subscribe(
      respOk => {
        if (respOk && changedData.password && id === this.ownUserId) {
          this.logOutAfterOwnPasswordChange();
          return;
        }
        this.updateUserList();
        this.changeResult.show(respOk, 'admin.user-edited', 'admin.user-not-edited');
      }
    );
  }

  // The server has ended every session of the account, the administrator's own included (#1901).
  // Leaving first, as LogoutDirective does, keeps the open list from firing requests without a token.
  private logOutAfterOwnPasswordChange(): void {
    this.appService.dataLoading = false;
    this.router.navigate(['/']).then(done => {
      if (done) this.appBackendService.logout();
    });
    this.snackBar.open(
      this.translateService.instant('user-profile.new-password'),
      this.translateService.instant('user-profile.ok'),
      { duration: 3000 }
    );
  }

  deleteUsers(users: UserFullDto[]): void {
    const content = (users.length === 1) ?
      this.translateService.instant('admin.delete-user', { name: users[0].name }) :
      this.translateService.instant('admin.delete-users', { count: users.length });
    const dialogRef = this.dialog.open(DeleteDialogComponent, {
      width: '400px',
      data: {
        title: this.translateService.instant('admin.delete-users-title'),
        content: content
      }
    });
    dialogRef.afterClosed().pipe(takeUntil(this.ngUnsubscribe)).subscribe(result => {
      if (result) {
        this.appService.dataLoading = true;
        const usersToDelete: number[] = [];
        users.forEach((r: UserFullDto) => usersToDelete.push(r.id));
        this.backendService.deleteUsers(usersToDelete).pipe(takeUntil(this.ngUnsubscribe)).subscribe(
          respOk => {
            this.changeResult.show(respOk, 'admin.users-deleted', 'admin.users-not-deleted');
            if (respOk) {
              this.updateUserList();
            } else {
              this.appService.dataLoading = false;
            }
          }
        );
      }
    });
  }

  // Which workspaces the account is assigned to, as looked up before deleting it (#942)
  showWorkspaces(user: UserFullDto): void {
    this.dialog.open<UserWorkspacesComponent, UserWorkspacesData>(UserWorkspacesComponent, {
      width: '600px',
      data: { id: user.id, name: user.name ?? '' }
    });
  }

  // Every session of the account, each to be ended on its own (#2508). The dialog reads them from the
  // polled list, so it shows a session gone and a state changed as the list does.
  showSessions(user: UserFullDto): void {
    this.dialog.open<UserSessionsComponent, UserSessionsData>(UserSessionsComponent, {
      width: '600px',
      data: {
        name: user.name ?? '',
        sessions: computed(() => this.users().find(u => u.id === user.id)?.sessions ?? []),
        end: session => this.endSession(user, session)
      }
    });
  }

  // The user comes from the clicked row, not from the table selection: the dot stops the
  // click from reaching the row, so requiring a selection made the only way to remove an
  // orphaned session depend on having selected that row beforehand.
  // Someone may be working in an active session; the question says what they lose (#2508).
  endSession(user: UserFullDto, session: UserSessionInfoDto): void {
    const dialogRef = session.activityStatus === 'orphaned' ?
      this.dialog.open(DeleteDialogComponent, {
        width: '400px',
        data: {
          title: this.translateService.instant('delete'),
          content: this.translateService.instant('admin.delete-orphaned-session', {
            session: session.sessionId,
            name: user.name
          })
        }
      }) :
      this.dialog.open(ConfirmDialogComponent, {
        width: '400px',
        data: <ConfirmDialogData>{
          title: this.translateService.instant('admin.end-session-title'),
          content: session.activityStatus === 'active' ?
            this.translateService.instant('admin.end-active-session', {
              minutes: ACTIVE_THRESHOLD_MS / 60000,
              time: session.lastActivity ?
                formatDate(session.lastActivity, this.i18nService.shortDateTimeFormat, this.locale) : '',
              name: user.name
            }) :
            this.translateService.instant('admin.end-passive-session', { name: user.name }),
          confirmButtonLabel: this.translateService.instant('user.end-session'),
          showCancel: true
        }
      });

    dialogRef.afterClosed().pipe(takeUntil(this.ngUnsubscribe)).subscribe(result => {
      // Only the confirming button confirms; Esc or a click beside the dialog give undefined (#1844).
      if (result === true) {
        this.appService.dataLoading = true;
        this.backendService.deleteUserSession(user.id, session.sessionId)
          .pipe(takeUntil(this.ngUnsubscribe)).subscribe(respOk => {
            this.appService.dataLoading = false;
            if (respOk) {
              this.updateUserList(false, true);
            }
          });
      }
    });
  }

  deleteOrphanedSessions(): void {
    const selectedUser = this.tableSelectionRow.selected[0];
    if (!selectedUser) {
      return;
    }

    const dialogRef = this.dialog.open(DeleteDialogComponent, {
      width: '400px',
      data: {
        title: this.translateService.instant('delete'),
        content: this.translateService.instant('admin.delete-orphaned-sessions', {
          name: selectedUser.name
        })
      }
    });

    dialogRef.afterClosed().pipe(takeUntil(this.ngUnsubscribe)).subscribe(result => {
      if (result) {
        this.appService.dataLoading = true;
        this.backendService.deleteUserOrphanedSessions(selectedUser.id)
          .pipe(takeUntil(this.ngUnsubscribe)).subscribe(respOk => {
            this.appService.dataLoading = false;
            if (respOk) {
              this.updateUserList(false, true);
            }
          });
      }
    });
  }

  updateWorkspaceGroupList(): void {
    if (this.userWorkspaceGroups.hasChanged) {
      this.snackBar.open(
        this.translateService.instant('access-rights.not-saved'),
        this.translateService.instant('warning'),
        { duration: 3000 }
      );
    }
    // A late answer for the user selected before would overwrite the groups of this one.
    if (this.loadingGroups()) {
      this.groupsRequest?.unsubscribe();
      this.loadingGroupsState.set(false);
      this.appService.dataLoading = false;
    }
    this.groupsNotLoadedState.set(false);
    if (this.selectedUser > 0) {
      this.appService.dataLoading = true;
      this.loadingGroupsState.set(true);
      this.groupsRequest = this.backendService.getWorkspaceGroupsByAdmin(this.selectedUser)
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe(
          (workspaceGroups: WorkspaceGroupInListDto[] | null) => {
            this.userWorkspaceGroups.setChecks(workspaceGroups ?? undefined);
            this.groupsNotLoadedState.set(!workspaceGroups);
            this.loadingGroupsState.set(false);
            this.appService.dataLoading = false;
          }
        );
    } else {
      this.userWorkspaceGroups.setChecks();
    }
  }

  saveWorkspaces(): void {
    // The entries hold the checks of the user selected before, or of no group.
    if (this.groupsLocked()) return;
    if (this.selectedUser > 0) {
      if (this.userWorkspaceGroups.hasChanged) {
        this.appService.dataLoading = true;
        this.backendService.setWorkspaceGroupsByAdmin(
          this.selectedUser, this.userWorkspaceGroups.getChecks()
        ).pipe(takeUntil(this.ngUnsubscribe)).subscribe(
          respOk => {
            this.changeResult.show(respOk, 'access-rights.changed', 'access-rights.not-changed');
            if (respOk) {
              this.userWorkspaceGroups.setHasChangedFalse();
              this.userWorkspaceGroups.sortEntries();
            }
            this.appService.dataLoading = false;
          }
        );
      }
    }
  }

  updateUserList(showLoading = true, countAsActivity = showLoading): void {
    if (showLoading) {
      this.selectedUser = 0;
      this.appService.dataLoading = true;
    }
    if (countAsActivity && UsersComponent.isTabVisible()) {
      this.heartbeatService.refreshActivityPulse();
    }
    // Keep the admin route alive during periodic list polling by explicitly flagging user intent.
    const usersRequest = countAsActivity ? this.backendService.getUsersFullWithActivity() :
      this.backendService.getUsersFull();

    usersRequest.pipe(takeUntil(this.ngUnsubscribe)).subscribe(
      (users: UserFullDto[]) => {
        this.setObjectsDatasource(users, showLoading);
        if (showLoading) {
          this.tableSelectionRow.clear();
          this.appService.dataLoading = false;
        } else if (this.selectedUser) {
          const selected = users.find(u => u.id === this.selectedUser);
          if (selected) {
            this.tableSelectionRow.select(selected);
          } else {
            this.selectedUser = 0;
            this.tableSelectionRow.clear();
          }
        }
      }
    );
  }

  private startPolling(): void {
    if (this.pollingSubscription || !UsersComponent.isTabVisible()) {
      return;
    }

    this.pollingSubscription = timer(ADMIN_USER_LIST_POLL_INTERVAL_MS, ADMIN_USER_LIST_POLL_INTERVAL_MS)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => {
        this.updateUserList(false, true);
      });
  }

  private stopPolling(): void {
    if (this.pollingSubscription) {
      this.pollingSubscription.unsubscribe();
      this.pollingSubscription = null;
    }
  }

  private static isTabVisible(): boolean {
    return typeof document !== 'undefined' && document.visibilityState === 'visible';
  }

  private isSortedBy(column: string): boolean {
    const sort = this.objectsDatasource.sort;
    return sort?.active === column && sort.direction !== '';
  }

  private setObjectsDatasource(users: UserFullDto[], forceRecreate = false): void {
    this.usersState.set(users);
    this.loggedInUserCount = users.filter(u => u.isLoggedIn).length;
    const allSessions = users.flatMap(user => user.sessions || []);
    this.activeSessionCount = allSessions.filter(session => session.activityStatus === 'active').length;
    this.passiveSessionCount = allSessions.filter(session => session.activityStatus === 'passive').length;
    this.orphanedSessionCount = allSessions.filter(session => session.activityStatus === 'orphaned').length;

    const canUpdateInPlace = !forceRecreate &&
      this.objectsDatasource?.data?.length === users.length;

    if (canUpdateInPlace) {
      let dataStructureChanged = false;
      let workspaceCountChanged = false;
      users.some(updatedUser => {
        const existing = this.objectsDatasource.data.find(u => u.id === updatedUser.id);
        if (existing) {
          workspaceCountChanged ||= existing.workspaceCount !== updatedUser.workspaceCount;
          Object.assign(existing, updatedUser);
          return false;
        }
        dataStructureChanged = true;
        return true;
      });
      if (dataStructureChanged) {
        this.objectsDatasource.data = users;
      } else if (workspaceCountChanged && this.isSortedBy('workspaceCount')) {
        // Rows changed in place are not sorted again: a count changed elsewhere would stay where its
        // old one stood (#2441). Handing the rows over again sorts them.
        this.objectsDatasource.data = [...this.objectsDatasource.data];
      }
      return;
    }

    this.objectsDatasource = new TextSortTableDataSource(users);
    this.objectsDatasource
      .filterPredicate = (userList: UserFullDto, filter) => [
        'name', 'firstName', 'lastName', 'email', 'id', 'description'
      ].some(column => (userList[column as keyof UserFullDto] || '')
        .toString()
        .toLowerCase()
        .includes(filter));

    sortNameColumnAsShown(this.objectsDatasource);
    const defaultSortData = this.objectsDatasource.sortData;
    this.objectsDatasource.sortData = (data: UserFullDto[], sort: MatSort) => {
      const { active, direction } = sort;
      if (active !== 'lastActivity' || !direction) {
        return defaultSortData(data, sort);
      }

      const isAsc = direction === 'asc';
      return data.sort((a, b) => {
        const weight = (u: UserFullDto) => {
          const status = u.activityStatus || 'inactive';
          return {
            active: 3, passive: 2, orphaned: 1, inactive: 0
          }[status] || 0;
        };

        const diffWeight = weight(a) - weight(b);
        if (diffWeight !== 0) {
          return diffWeight * (isAsc ? 1 : -1);
        }

        if (weight(a) > 0) {
          const timeA = a.lastActivity ? new Date(a.lastActivity).getTime() : 0;
          const timeB = b.lastActivity ? new Date(b.lastActivity).getTime() : 0;
          if (timeA !== timeB) {
            return (timeA - timeB) * (isAsc ? 1 : -1);
          }
        }

        return 0;
      });
    };

    this.objectsDatasource.sort = this.sort;
  }

  createWorkspaceList(): void {
    this.userWorkspaceGroups = new WorkspaceGroupToCheckCollection([]);
    this.backendService.getWorkspaceGroupList().pipe(takeUntil(this.ngUnsubscribe)).subscribe(worksGroups => {
      this.userWorkspaceGroups = new WorkspaceGroupToCheckCollection(worksGroups);
      this.updateUserList();
    });
  }

  // After a poll the selection holds the fresh row of the user and the table the one it updated in
  // place: told apart by identity, a click on the selected row would select it again (#2056).
  toggleRowSelection(row: UserFullDto): void {
    if (this.tableSelectionRow.selected[0]?.id === row.id) {
      this.tableSelectionRow.clear();
    } else {
      this.tableSelectionRow.select(row);
    }
  }
}
