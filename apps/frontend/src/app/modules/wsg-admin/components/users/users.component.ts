import { AccessLevel } from '@studio-lite/shared-code';
import {
  MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell,
  MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow
} from '@angular/material/table';
import {
  ViewChild, Component, OnInit, OnDestroy, inject, signal
} from '@angular/core';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { SelectionModel } from '@angular/cdk/collections';
import {
  UserFullDto, UserInListDto, UsersWorkspaceInListDto
} from '@studio-lite-lib/api-dto';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { FormsModule } from '@angular/forms';
import { MatRadioButton } from '@angular/material/radio';
import { MatTooltip } from '@angular/material/tooltip';
import { MatFabButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { BackendService } from '../../services/backend.service';
import { AppService } from '../../../../services/app.service';
import { WorkspaceToCheckCollection } from '../../models/workspace-to-check-collection.class';
import { WsgAdminService } from '../../services/wsg-admin.service';
import { IsSelectedIdPipe } from '../../../../pipes/is-selected-id.pipe';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { WorkspaceChecked } from '../../models/workspace-checked.class';
import { ACCESS_LEVELS, OfferedAccessLevel } from '../../models/access-levels';
import { RolesHeaderComponent } from '../roles-header/roles-header.component';
import { EntriesDividerComponent } from '../../../../components/entries-divider/entries-divider.component';
import { ChangeResultService } from '../../../../services/change-result.service';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { UserFullNamePipe } from '../../../../pipes/user-full-name.pipe';
import { sortNameColumnAsShown } from '../../../../utils/user-name-sort.utils';

@Component({
  selector: 'studio-lite-users',
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.scss'],

  imports: [
    SearchFilterComponent, MatTable, MatSort, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatSortHeader,
    MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatTooltip, EntriesDividerComponent,
    MatRadioButton, FormsModule, IsSelectedIdPipe, TranslateModule,
    RolesHeaderComponent, MatFabButton, MatIcon, UserFullNamePipe
  ]
})
export class UsersComponent implements OnInit, OnDestroy {
  private ngUnsubscribe = new Subject<void>();
  private accessRightsRequest?: Subscription;
  objectsDatasource = new TextSortTableDataSource<UserFullDto>([]);
  displayedColumns = ['name', 'displayName', 'isAdmin', 'email', 'description'];
  tableSelectionCheckbox = new SelectionModel <UserFullDto>(true, []);
  tableSelectionRow = new SelectionModel <UserFullDto>(false, []);
  selectedUser = 0;
  userWorkspaces = new WorkspaceToCheckCollection([]);
  // True while the rights of the selected user are on their way: a role picked now
  // would be reset by their arrival, so the radio buttons stay disabled until then.
  isLoadingAccessRights = false;
  private readonly accessRightsNotLoadedState = signal(false);
  // Saving a role onto the empty list would remove the user from every other workspace (#2074).
  readonly accessRightsNotLoaded = this.accessRightsNotLoadedState.asReadonly();
  readonly accessLevels = ACCESS_LEVELS;

  @ViewChild(MatSort) sort = new MatSort();

  private changeResult = inject(ChangeResultService);

  constructor(
    private appService: AppService,
    private backendService: BackendService,
    private wsgAdminService: WsgAdminService,
    private snackBar: MatSnackBar,
    private translateService: TranslateService
  ) {
    this.tableSelectionRow.changed
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        r => {
          if (r.added.length) {
            this.selectedUser = r.added[0].id;
          } else {
            this.selectedUser = 0;
          }
          this.updateWorkspaceList();
        }
      );
  }

  ngOnInit(): void {
    this.createWorkspaceList();
  }

  onRoleChange(workspace: WorkspaceChecked, level: OfferedAccessLevel): void {
    if (!this.selectedUser || this.isLoadingAccessRights || this.accessRightsNotLoaded()) return;
    workspace.accessLevel = level;
    workspace.isChecked = true;
    this.userWorkspaces.updateHasChanged();
  }

  onRoleClick(workspace: WorkspaceChecked, level: OfferedAccessLevel): void {
    if (!this.selectedUser || this.isLoadingAccessRights || this.accessRightsNotLoaded()) return;
    if (workspace.isChecked && workspace.accessLevel === level) {
      workspace.accessLevel = AccessLevel.Guest;
      workspace.isChecked = false;
      this.userWorkspaces.updateHasChanged();
    }
  }

  updateWorkspaceList(): void {
    if (this.userWorkspaces.hasChanged) {
      this.snackBar.open(
        this.translateService.instant('access-rights.not-saved'),
        this.translateService.instant('warning'),
        { duration: 3000 });
    }
    // A late answer for the previous user would overwrite the rights of this one.
    if (this.isLoadingAccessRights) {
      this.accessRightsRequest?.unsubscribe();
      this.isLoadingAccessRights = false;
      this.appService.dataLoading = false;
    }
    this.accessRightsNotLoadedState.set(false);
    if (this.selectedUser) {
      this.appService.dataLoading = true;
      this.isLoadingAccessRights = true;
      this.accessRightsRequest = this.backendService
        .getWorkspacesByUser(this.wsgAdminService.selectedWorkspaceGroupId.value, this.selectedUser)
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe(
          (workspaces: UsersWorkspaceInListDto[] | null) => {
            this.userWorkspaces.setChecks(workspaces ?? undefined);
            this.accessRightsNotLoadedState.set(!workspaces);
            this.isLoadingAccessRights = false;
            this.appService.dataLoading = false;
          }
        );
    } else {
      this.userWorkspaces.setChecks();
    }
  }

  private setObjectsDatasource(users: UserFullDto[]): void {
    this.objectsDatasource = new TextSortTableDataSource(users);
    this.objectsDatasource
      .filterPredicate = (userList: UserFullDto, filter) => [
        'name', 'firstName', 'lastName', 'email', 'description'
      ].some(column => (userList[column as keyof UserFullDto] as string || '')
        .toLowerCase()
        .includes(filter));
    sortNameColumnAsShown(this.objectsDatasource);
    this.objectsDatasource.sort = this.sort;
  }

  saveWorkspaces(): void {
    // The entries hold the edits of the user selected before, or no rights at all.
    if (this.isLoadingAccessRights || this.accessRightsNotLoaded()) return;
    if (this.selectedUser > 0) {
      if (this.userWorkspaces.hasChanged) {
        this.appService.dataLoading = true;
        this.backendService.setWorkspacesByUser(
          this.wsgAdminService.selectedWorkspaceGroupId.value,
          this.selectedUser,
          this.userWorkspaces.getChecks()
        )
          .pipe(takeUntil(this.ngUnsubscribe))
          .subscribe(
            respOk => {
              this.changeResult.show(respOk, 'access-rights.changed', 'access-rights.not-changed');
              if (respOk) {
                this.userWorkspaces.sortEntries();
                this.userWorkspaces.setHasChangedFalse();
              }
              this.appService.dataLoading = false;
            }
          );
      }
    }
  }

  updateUserList(): void {
    this.selectedUser = 0;
    this.appService.dataLoading = true;
    this.backendService.getUsersFull()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        (dataResponse: UserFullDto[]) => {
          if (dataResponse.length > 0) {
            this.setObjectsDatasource(dataResponse);
            this.tableSelectionCheckbox.clear();
            this.tableSelectionRow.clear();
            this.appService.dataLoading = false;
          } else {
            this.tableSelectionCheckbox.clear();
            this.tableSelectionRow.clear();
            this.appService.dataLoading = false;
          }
        }
      );
  }

  createWorkspaceList(): void {
    this.userWorkspaces = new WorkspaceToCheckCollection([]);
    this.backendService.getWorkspaces(this.wsgAdminService.selectedWorkspaceGroupId.value)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(workspaces => {
        this.userWorkspaces = new WorkspaceToCheckCollection(workspaces);
        this.updateUserList();
      });
  }

  toggleRowSelection(row: UserInListDto): void {
    this.tableSelectionRow.toggle(row);
  }

  ngOnDestroy(): void {
    // The requests cancelled below cannot take the spinner down any more (#2105)
    this.appService.dataLoading = false;
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
