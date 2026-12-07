import { AccessLevel } from '@studio-lite/shared-code';
import {
  MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef,
  MatHeaderRow, MatRowDef, MatRow
} from '@angular/material/table';
import {
  ViewChild, Component, OnInit, OnDestroy, inject, signal
} from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { SelectionModel } from '@angular/cdk/collections';
import {
  WorkspaceInListDto, WorkspaceUserInListDto
} from '@studio-lite-lib/api-dto';
import { DatePipe } from '@angular/common';
import { saveAs } from 'file-saver-es';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { FormsModule } from '@angular/forms';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton, MatFabButton } from '@angular/material/button';
import { MatRadioButton } from '@angular/material/radio';
import { MatIcon } from '@angular/material/icon';
import {
  catchError, finalize, of, Subject, Subscription, switchMap, takeUntil
} from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { RouterLink } from '@angular/router';
import { BackendService } from '../../services/backend.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { WorkspaceBackendService } from '../../../workspace/services/workspace-backend.service';
import { AppService } from '../../../../services/app.service';
import { WsgAdminService } from '../../services/wsg-admin.service';
import { WorkspaceSettings } from '../../models/workspace-settings.interface';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { IsSelectedIdPipe } from '../../../../pipes/is-selected-id.pipe';
import { WorkspaceMenuComponent } from '../workspace-menu/workspace-menu.component';
import { WorkspaceUserToCheckCollection } from '../../models/workspace-users-to-check-collection.class';
import { WorkspaceUserChecked } from '../../models/workspace-user-checked.class';
import { ACCESS_LEVELS, OfferedAccessLevel } from '../../models/access-levels';
import { RolesHeaderComponent } from '../roles-header/roles-header.component';
import { DropBoxNamePipe, dropBoxName } from '../../pipes/drop-box-name.pipe';
import { OrderedHiddenRoutesPipe } from '../../../../pipes/ordered-hidden-routes.pipe';
import { I18nService } from '../../../../services/i18n.service';
import { EntriesDividerComponent } from '../../../../components/entries-divider/entries-divider.component';
import { ChangeResultService } from '../../../../services/change-result.service';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { buildWorkspaceReportFile } from '../../../../utils/workspace-report.utils';

/**
 * The workspaces of a group as their admin sees them: creating, renaming, moving and deleting them,
 * setting a drop box, and saying who works in each and at which level.
 */
@Component({
  selector: 'studio-lite-workspaces',
  templateUrl: './workspaces.component.html',
  styleUrls: ['./workspaces.component.scss'],
  imports: [WorkspaceMenuComponent, SearchFilterComponent, MatTable, MatSort, MatColumnDef, MatHeaderCellDef,
    MatHeaderCell, MatRadioButton, MatCellDef, MatCell, MatSortHeader, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow,
    MatTooltip, FormsModule, EntriesDividerComponent,
    IsSelectedIdPipe, TranslateModule, MatIcon, RolesHeaderComponent, DropBoxNamePipe, OrderedHiddenRoutesPipe,
    MatIconButton, MatFabButton, RouterLink]
})
export class WorkspacesComponent implements OnInit, OnDestroy {
  objectsDatasource = new TextSortTableDataSource<WorkspaceInListDto>([]);
  workspaces: WorkspaceInListDto[] = [];
  displayedColumns = ['id', 'name', 'unitsCount', 'hiddenRoutes', 'dropBoxId', 'delete'];

  tableSelectionRow = new SelectionModel <WorkspaceInListDto>(false, []);
  selectedWorkspaceId = 0;
  workspaceUsers = new WorkspaceUserToCheckCollection([]);
  // True while the rights of the selected workspace are on their way: a role picked now
  // would be reset by their arrival, so the radio buttons stay disabled until then.
  isLoadingAccessRights = false;
  private readonly accessRightsNotLoadedState = signal(false);
  // Saving a role onto the empty list would remove everyone else from the workspace (#2074).
  readonly accessRightsNotLoaded = this.accessRightsNotLoadedState.asReadonly();
  readonly accessLevels = ACCESS_LEVELS;
  isWorkspaceGroupAdmin = false;
  isBackUpWorkspaceGroup = false;
  maxWorkspaceCount = 5;
  unitsCount = 0;

  private ngUnsubscribe = new Subject<void>();
  private accessRightsRequest?: Subscription;
  private backUpFolderName = 'backup';

  @ViewChild(MatSort) sort = new MatSort();

  private changeResult = inject(ChangeResultService);

  constructor(
    private appService: AppService,
    private backendService: BackendService,
    private appBackendService: AppBackendService,
    private workspaceBackendService: WorkspaceBackendService,
    private wsgAdminService: WsgAdminService,
    private snackBar: MatSnackBar,
    private translateService: TranslateService,
    private i18nService: I18nService,
    private deleteConfirmDialog: MatDialog
  ) {
    this.tableSelectionRow.changed
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        r => {
          if (r.added.length > 0) {
            this.selectedWorkspaceId = r.added[0].id;
          } else {
            this.selectedWorkspaceId = 0;
          }
          this.updateUserList();
          this.isWorkspaceGroupAdmin = this.appService.isWorkspaceGroupAdmin(this.selectedWorkspaceId);
        }
      );
  }

  ngOnInit(): void {
    this.createUserList();
    this.wsgAdminService.selectedWorkspaceGroupName
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        name => {
          this.isBackUpWorkspaceGroup = name ? name
            .toLowerCase()
            .includes(this.backUpFolderName) : false;
        });
  }

  onRoleChange(user: WorkspaceUserChecked, level: OfferedAccessLevel): void {
    if (!this.selectedWorkspaceId || this.isLoadingAccessRights || this.accessRightsNotLoaded()) return;
    user.accessLevel = level;
    user.isChecked = true;
    this.workspaceUsers.updateHasChanged();
  }

  onRoleClick(user: WorkspaceUserChecked, level: OfferedAccessLevel): void {
    if (!this.selectedWorkspaceId || this.isLoadingAccessRights || this.accessRightsNotLoaded()) return;
    if (user.isChecked && user.accessLevel === level) {
      user.accessLevel = AccessLevel.Guest;
      user.isChecked = false;
      this.workspaceUsers.updateHasChanged();
    }
  }

  updateUserList(): void {
    if (this.workspaceUsers.hasChanged) {
      this.snackBar.open(
        this.translateService.instant('access-rights.not-saved'),
        this.translateService.instant('warning'),
        { duration: 3000 }
      );
    }
    // A late answer for the previous workspace would overwrite the rights of this one.
    if (this.isLoadingAccessRights) {
      this.accessRightsRequest?.unsubscribe();
      this.isLoadingAccessRights = false;
      this.appService.dataLoading = false;
    }
    this.accessRightsNotLoadedState.set(false);
    if (this.selectedWorkspaceId > 0) {
      this.appService.dataLoading = true;
      this.isLoadingAccessRights = true;
      this.accessRightsRequest = this.backendService.getUsersByWorkspace(this.selectedWorkspaceId)
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe(
          (users: WorkspaceUserInListDto[] | null) => {
            this.workspaceUsers.setChecks(users ?? undefined);
            this.accessRightsNotLoadedState.set(!users);
            this.isLoadingAccessRights = false;
            this.appService.dataLoading = false;
          }
        );
    } else {
      this.workspaceUsers.setChecks();
    }
  }

  saveUsers(): void {
    // The entries hold the edits of the workspace selected before, or no rights at all.
    if (this.isLoadingAccessRights || this.accessRightsNotLoaded()) return;
    if (this.selectedWorkspaceId) {
      if (this.workspaceUsers.hasChanged) {
        this.appService.dataLoading = true;
        this.backendService.setUsersByWorkspace(
          this.selectedWorkspaceId,
          this.workspaceUsers.getChecks()
        )
          .pipe(takeUntil(this.ngUnsubscribe))
          .subscribe(
            respOk => {
              this.changeResult.show(respOk, 'access-rights.changed', 'access-rights.not-changed');
              if (respOk) {
                this.workspaceUsers.sortEntries();
                this.workspaceUsers.setHasChangedFalse();
              }
              this.appService.dataLoading = false;
            }
          );
      }
    }
  }

  updateWorkspaceList(): void {
    this.selectedWorkspaceId = 0;
    this.updateUserList();
    this.appService.dataLoading = true;
    this.backendService.getWorkspaces(this.wsgAdminService.selectedWorkspaceGroupId.value)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        (workspaces: WorkspaceInListDto[]) => {
          this.workspaces = workspaces;
          this.unitsCount = this.getUnitsCount();
          this.setObjectsDatasource(workspaces);
          this.tableSelectionRow.clear();
          this.appService.dataLoading = false;
        }
      );
  }

  private setObjectsDatasource(workspaces: WorkspaceInListDto[]): void {
    this.objectsDatasource = new TextSortTableDataSource(workspaces);
    this.objectsDatasource
      .filterPredicate = (workspaceList: WorkspaceInListDto, filter) => ['name', 'id', 'unitsCount']
        .some(column => (workspaceList[column as keyof WorkspaceInListDto] || '')
          .toString()
          .toLowerCase()
          .includes(filter));
    // The column shows the name of the drop box, not its id
    const sortingDataAccessor = this.objectsDatasource.sortingDataAccessor;
    this.objectsDatasource.sortingDataAccessor = (workspace, column) => (column === 'dropBoxId' ?
      dropBoxName(workspace.dropBoxId, workspace.id, workspaces) :
      sortingDataAccessor(workspace, column));
    this.objectsDatasource.sort = this.sort;
  }

  createUserList(): void {
    this.workspaceUsers = new WorkspaceUserToCheckCollection([]);
    this.backendService.getUsers()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(users => {
        this.workspaceUsers = new WorkspaceUserToCheckCollection(users);
        this.updateWorkspaceList();
      });
  }

  toggleRowSelection(row: WorkspaceInListDto): void {
    this.tableSelectionRow.toggle(row);
  }

  // The API sends the figures; the file is built here, in the language of the interface (#2181).
  xlsxDownloadWorkspaceReport() {
    this.appService.dataLoading = true;
    this.backendService.getWorkspaceReport(this.wsgAdminService.selectedWorkspaceGroupId.value)
      .pipe(
        switchMap(report => (report ? buildWorkspaceReportFile(
          report,
          key => this.translateService.instant(key),
          this.i18nService.dateFormat
        ) : of(null))),
        catchError(() => of(null)),
        takeUntil(this.ngUnsubscribe),
        // also when the page is left before the file is built: takeUntil ends without one
        finalize(() => { this.appService.dataLoading = false; })
      )
      .subscribe(file => {
        if (file) {
          const datePipe = new DatePipe(this.i18nService.fullLocale);
          const thisDate = datePipe.transform(new Date(), this.i18nService.fileDateFormat);
          saveAs(
            file,
            this.translateService.instant('wsg-admin.workspaces-excel-name', { date: thisDate })
          );
        }
      });
  }

  deleteWorkspace(workspace: WorkspaceInListDto) {
    const prompt = (workspace.unitsCount) ?
      this.translateService.instant('wsg-admin.delete-workspace-with-units', {
        name: workspace.name,
        count: workspace.unitsCount
      }) :
      this.translateService.instant('wsg-admin.delete-workspace', { name: workspace.name });

    const dialogRef = this.deleteConfirmDialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: <ConfirmDialogData>{
        title: this.translateService.instant('wsg-admin.deleting-of-workspaces'),
        content: prompt,
        confirmButtonLabel: this.translateService.instant('delete'),
        showCancel: true
      }
    });

    dialogRef.afterClosed()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(result => {
        if (result) {
          this.appService.dataLoading = true;
          this.backendService.deleteWorkspaces([workspace.id])
            .pipe(takeUntil(this.ngUnsubscribe))
            .subscribe(
              respOk => {
                this.changeResult.show(respOk, 'wsg-admin.workspaces-deleted', 'wsg-admin.workspaces-not-deleted');
                if (respOk) {
                  this.updateWorkspaceList();
                } else {
                  this.appService.dataLoading = false;
                }
              });
        }
      });
  }

  moveWorkspace(value: { selection: WorkspaceInListDto[], workspaceGroupId: number }) {
    this.appService.dataLoading = true;
    const workspacesToMove: number[] = value.selection.map(workspace => workspace.id);
    this.backendService.moveWorkspaces(value.workspaceGroupId, workspacesToMove)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        respOk => {
          this.changeResult.show(respOk, 'wsg-admin.workspaces-moved', 'wsg-admin.workspaces-not-moved');
          if (respOk) {
            this.updateWorkspaceList();
          } else {
            this.appService.dataLoading = false;
          }
        }
      );
  }

  addWorkspace(result: string) {
    this.appService.dataLoading = true;
    this.backendService.addWorkspace(this.wsgAdminService.selectedWorkspaceGroupId.value, result)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        respOk => {
          this.changeResult.show(respOk, 'wsg-admin.workspace-added', 'wsg-admin.workspace-not-added');
          if (respOk) {
            this.updateWorkspaceList();
          }
          this.appService.dataLoading = false;
        }
      );
  }

  selectDropBox(value: { selection: WorkspaceInListDto[], dropBoxId: number }) {
    this.appService.dataLoading = true;
    this.backendService.selectWorkspaceDropBox(value.selection[0].id, value.dropBoxId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        respOk => {
          this.changeResult.show(respOk, 'wsg-admin.drop-box-selected', 'wsg-admin.drop-box-not-selected');
          if (respOk) {
            this.updateWorkspaceList();
          }
          this.appService.dataLoading = false;
        }
      );
  }

  renameWorkspace(value: { selection: WorkspaceInListDto[], name: string }) {
    this.appService.dataLoading = true;
    this.backendService.renameWorkspace(value.selection[0].id, value.name)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        respOk => {
          this.changeResult.show(respOk, 'wsg-admin.workspace-renamed', 'wsg-admin.workspace-not-renamed');
          if (respOk) {
            this.updateWorkspaceList();
          }
          this.appService.dataLoading = false;
        }
      );
  }

  changeWorkspace(value: { selection: WorkspaceInListDto[], settings: WorkspaceSettings }) {
    this.appService.dataLoading = true;
    this.appBackendService.setWorkspaceSettings(value.selection[0].id, value.settings)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(isOK => {
        this.appService.dataLoading = false;
        if (isOK) value.selection[0].settings = value.settings;
        this.changeResult.show(
          isOK,
          'wsg-admin.workspace-settings-changed',
          'wsg-admin.workspace-settings-not-changed'
        );
      });
  }

  onWorkspaceNotLoaded(): void {
    this.snackBar.open(
      this.translateService.instant('wsg-admin.workspace-not-loaded'),
      this.translateService.instant('error'),
      { duration: 3000 }
    );
  }

  ngOnDestroy(): void {
    // The requests cancelled below cannot take the spinner down any more (#2105)
    this.appService.dataLoading = false;
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  private getUnitsCount(): number {
    return this.workspaces.reduce((acc, workspace) => acc + (workspace.unitsCount || 0), 0);
  }
}
