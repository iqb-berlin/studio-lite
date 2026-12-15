import {
  Component, OnInit, ViewChild
} from '@angular/core';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { MatSnackBar } from '@angular/material/snack-bar';
import { combineLatest } from 'rxjs';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import {

  MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow,
  MatRowDef, MatRow
} from '@angular/material/table';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { MatBadge } from '@angular/material/badge';

import {
  MatDialog, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose
} from '@angular/material/dialog';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { AppService } from '../../../../services/app.service';
import { Group } from '../../models/group.interface';
import { SaveChangesComponent } from '../save-changes/save-changes.component';
import { GroupMenuComponent } from '../group-menu/group-menu.component';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { RequestMessageComponent } from '../../../../components/request-message/request-message.component';
import { CheckForChangesDirective } from '../../directives/check-for-changes.directive';
import { LeavableDialog } from '../../guards/leave-dialog.guard';

/**
 * The dialog for the unit groups of a workspace: creating and renaming them, and moving units in and
 * out. A group is a name on the units, so what is edited here is which units carry it.
 */
@Component({
  selector: 'studio-lite-group-manage',
  templateUrl: './group-manage.component.html',
  styleUrls: ['./group-manage.component.scss'],

  imports: [
    MatDialogTitle, MatDialogContent, SearchFilterComponent, MatTable, MatSort, MatColumnDef, MatHeaderCellDef,
    MatHeaderCell, MatSortHeader, MatCellDef, MatCell, MatBadge, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow,
    GroupMenuComponent, SelectUnitListComponent, SaveChangesComponent, MatDialogActions, MatButton, MatDialogClose,
    TranslateModule
  ]
})

export class GroupManageComponent extends CheckForChangesDirective implements OnInit, LeavableDialog {
  @ViewChild('unitSelectionTable') unitSelectionTable: SelectUnitListComponent | undefined;
  @ViewChild(MatSort) sort = new MatSort();
  changed = false;
  selectedGroup = '';
  units: UnitInListDto[] = [];
  groups: Group[] = [];
  groupUnitsOriginal: number[] = [];
  groupUnitsToChange: number[] = [];

  objectsDatasource = new TextSortTableDataSource<Group>();
  displayedColumns = ['name'];

  constructor(
    public workspaceService: WorkspaceService,
    public appService: AppService,
    private backendService: WorkspaceBackendService,
    private snackBar: MatSnackBar,
    protected translateService: TranslateService,
    private dialog: MatDialog,
    protected confirmDiscardChangesDialog: MatDialog
  ) {
    super();
  }

  ngOnInit(): void {
    setTimeout(() => {
      this.loadGroups();
    });
  }

  /**
   * Asked before another group is shown, and on Esc, a click beside the dialog and the browser's back: the units
   * ticked for the group were dropped without a word (#2501).
   */
  canLeave(): Promise<boolean> {
    return this.checkForChangesAndContinue(this.changed, 'workspace.reject-group-continue');
  }

  /** The group clicked in the list. Clicked again, the group shown keeps what is ticked. */
  async chooseGroup(name: string): Promise<void> {
    if (name === this.selectedGroup) return;
    if (await this.canLeave()) this.selectGroup(name);
  }

  selectGroup(name: string) {
    this.selectedGroup = name;
    if (this.selectedGroup) {
      this.groupUnitsOriginal = this.units.filter(u => u.groupName === name).map(u => u.id);
      this.groupUnitsToChange = this.groupUnitsOriginal;
      this.changed = false;
      if (this.unitSelectionTable) this.unitSelectionTable.selectedUnitIds = this.groupUnitsToChange;
    } else {
      this.groupUnitsToChange = [];
      this.groupUnitsOriginal = [];
      this.changed = false;
      if (this.unitSelectionTable) this.unitSelectionTable.selectedUnitIds = [];
    }
  }

  private loadGroups(selectGroup = '') {
    this.appService.dataLoading = true;
    combineLatest([
      this.backendService.getUnitList(this.workspaceService.selectedWorkspaceId),
      this.backendService.getUnitGroups(this.workspaceService.selectedWorkspaceId)
    ]).subscribe(result => {
      const units = result[0];
      const settingGroups = result[1];
      this.units = units;
      const groups:{ [key: string]: number } = {};
      this.units.forEach(u => {
        if (u.groupName) {
          if (groups[u.groupName]) {
            groups[u.groupName] += 1;
          } else {
            groups[u.groupName] = 1;
          }
        }
      });
      settingGroups.forEach(g => {
        if (!groups[g]) groups[g] = 0;
      });
      this.groups = Object.keys(groups).map(key => ({ name: key, count: groups[key] }));
      this.groupUnitsOriginal = [];
      this.groupUnitsToChange = [];
      this.appService.dataLoading = false;
      this.changed = false;
      this.selectGroup(selectGroup);
      // be sure that mat sort is initialized
      setTimeout(() => this.setObjectsDatasource(this.groups));
    });
  }

  private setObjectsDatasource(groups: Group[]): void {
    this.objectsDatasource = new TextSortTableDataSource(groups);
    this.objectsDatasource
      .filterPredicate = (group: Group, filter) => ['name']
        .some(column => (group[column as keyof Group] as string || '')
          .toLowerCase()
          .includes(filter));
    this.objectsDatasource.sort = this.sort;
  }

  unitSelectionChanged(): void {
    if (this.groupUnitsToChange && this.unitSelectionTable) {
      this.groupUnitsToChange = this.unitSelectionTable.selectedUnitIds;
      this.changed = this.detectChanges();
    }
  }

  discardChanges() {
    this.changed = false;
    this.groupUnitsToChange = this.groupUnitsOriginal ? this.groupUnitsOriginal : [];
    if (this.groupUnitsToChange && this.unitSelectionTable) {
      this.unitSelectionTable.selectedUnitIds = this.groupUnitsToChange ? this.groupUnitsToChange : [];
    }
  }

  saveChanged() {
    if (this.groupUnitsToChange) {
      this.backendService.setGroupUnits(
        this.workspaceService.selectedWorkspaceId,
        this.selectedGroup,
        this.groupUnitsToChange
      ).subscribe(report => {
        if (report) {
          this.loadGroups(this.selectedGroup);
          if (report.messages.length) {
            // units another session is editing keep their group, and are named (#2384)
            this.dialog.open(RequestMessageComponent, { width: '500px', data: report });
          } else {
            this.snackBar.open(
              this.translateService.instant('workspace.group-saved'),
              '',
              { duration: 1000 });
          }
        } else {
          this.snackBar.open(
            this.translateService.instant('workspace.group-not-saved'),
            this.translateService.instant('error'),
            { duration: 3000 });
        }
      });
    }
  }

  detectChanges(): boolean {
    // Compared by the sums of their ids, [1, 4] and [2, 3] passed for the same selection (#1963).
    const original = new Set(this.groupUnitsOriginal);
    const toChange = new Set(this.groupUnitsToChange);
    return original.size !== toChange.size || [...toChange].some(id => !original.has(id));
  }

  addGroup(group: string) {
    if (!group || group.length < 2) {
      this.snackBar.open(
        this.translateService.instant('workspace.new-group-not-saved'),
        this.translateService.instant('error'),
        { duration: 3000 });
      return;
    }
    this.appService.dataLoading = true;
    this.backendService.addUnitGroup(
      this.workspaceService.selectedWorkspaceId,
      group
    ).subscribe(isOK => {
      this.appService.dataLoading = false;
      if (isOK) {
        this.loadGroups(group);
        this.snackBar.open(
          this.translateService.instant('workspace.new-group-saved'),
          '',
          { duration: 1000 });
      } else {
        this.snackBar.open(
          this.translateService.instant('workspace.new-group-not-saved'),
          this.translateService.instant('error'),
          { duration: 3000 });
      }
    });
  }

  renameGroup(group: string) {
    if (!group || group.length < 2) {
      this.snackBar.open(
        this.translateService.instant('workspace.group-not-renamed'),
        this.translateService.instant('error'),
        { duration: 3000 });
      return;
    }
    this.appService.dataLoading = true;
    this.backendService.renameUnitGroup(
      this.workspaceService.selectedWorkspaceId,
      this.selectedGroup,
      group
    ).subscribe(isOK => {
      this.appService.dataLoading = false;
      if (isOK) {
        this.loadGroups(group);
        this.snackBar.open(
          this.translateService.instant('workspace.group-renamed'),
          '',
          { duration: 1000 });
      } else {
        this.snackBar.open(
          this.translateService.instant('workspace.group-not-renamed'),
          this.translateService.instant('error'),
          { duration: 3000 });
      }
    });
  }

  deleteGroup() {
    this.appService.dataLoading = true;
    this.backendService.deleteUnitGroup(
      this.workspaceService.selectedWorkspaceId,
      this.selectedGroup
    ).subscribe(ok => {
      this.selectedGroup = '';
      this.appService.dataLoading = false;
      if (ok) {
        this.loadGroups();
        this.snackBar.open(
          this.translateService.instant('workspace.group-deleted'),
          '',
          { duration: 1000 });
      } else {
        this.snackBar.open(
          this.translateService.instant('workspace.group-not-deleted'),
          this.translateService.instant('error'),
          { duration: 3000 });
      }
    });
  }
}
