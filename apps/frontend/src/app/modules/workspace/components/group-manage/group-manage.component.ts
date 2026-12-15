import {
  Component, OnDestroy, OnInit, signal, ViewChild
} from '@angular/core';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { compareText } from '@studio-lite/shared-code';
import { MatSnackBar } from '@angular/material/snack-bar';
import { combineLatest, Subject, takeUntil } from 'rxjs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { MatDialog } from '@angular/material/dialog';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { AppService } from '../../../../services/app.service';
import { Group } from '../../models/group.interface';
import { SaveChangesComponent } from '../save-changes/save-changes.component';
import { GroupMenuComponent } from '../group-menu/group-menu.component';
import { AddGroupButtonComponent } from '../add-group-button/add-group-button.component';
import { UnitSetPageComponent } from '../unit-set-page/unit-set-page.component';
import { UnitSetListComponent, UnitSetListItem } from '../unit-set-list/unit-set-list.component';
import { RequestMessageComponent } from '../../../../components/request-message/request-message.component';
import { CheckForChangesDirective } from '../../directives/check-for-changes.directive';
import { LeavableDialog } from '../../guards/leave-dialog.guard';

/**
 * The unit groups of a workspace, a tab of its own: creating and renaming them, and moving units in and
 * out. A group is a name on the units, so what is edited here is which units carry it. Every change saved
 * shows in the unit list beside it at once; the units chosen for a group and not saved are asked about before
 * they would be lost: the page left, another group chosen, one added or renamed.
 */
@Component({
  selector: 'studio-lite-group-manage',
  templateUrl: './group-manage.component.html',
  styleUrls: ['./group-manage.component.scss'],

  imports: [
    GroupMenuComponent, AddGroupButtonComponent, UnitSetPageComponent, UnitSetListComponent, SelectUnitListComponent,
    SaveChangesComponent, TranslateModule
  ]
})

export class GroupManageComponent extends CheckForChangesDirective implements OnInit, OnDestroy, LeavableDialog {
  @ViewChild('unitSelectionTable') unitSelectionTable: SelectUnitListComponent | undefined;
  changed = false;
  selectedGroup = '';
  units: UnitInListDto[] = [];
  groups: Group[] = [];
  // the groups as the list shows them, a group named by its name
  readonly groupItems = signal<UnitSetListItem<string>[]>([]);
  groupUnitsOriginal: number[] = [];
  groupUnitsToChange: number[] = [];
  // Until the groups have arrived, none can be chosen yet: the hint to choose one would only flash up.
  readonly groupsLoaded = signal(false);
  private readonly ngUnsubscribe = new Subject<void>();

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

  // A tab is left more often than a dialog: what it loads is dropped then, what it saves goes through and still
  // tells the unit list.
  ngOnDestroy(): void {
    this.appService.dataLoading = false;
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  /**
   * Asked before another group is shown, and on every way out of the page: another tab, a unit, the browser's
   * back, and in a dialog Esc and a click beside it. The units ticked for the group were dropped without a word
   * (#2501). A new or a renamed group is asked about by its button, before the name is typed.
   */
  canLeave(): Promise<boolean> {
    return this.checkForChangesAndContinue(this.changed, 'workspace.reject-group-continue');
  }

  /** The same question for the frame, asked in a dialog before "Schließen" closes it. */
  readonly leave = () => this.canLeave();

  /** Loads the groups anew after a change saved, and has the unit list show it. */
  private reloadAfterChange(selectGroup = ''): void {
    this.loadGroups(selectGroup);
    this.workspaceService.notifyUnitGroupsChanged();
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
    ]).pipe(takeUntil(this.ngUnsubscribe)).subscribe(result => {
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
      this.groupItems.set(this.groups.map(group => ({ id: group.name, ...group })));
      this.groupUnitsOriginal = [];
      this.groupUnitsToChange = [];
      this.appService.dataLoading = false;
      this.changed = false;
      this.groupsLoaded.set(true);
      // Without one named, the first group of the list is chosen: one is open as soon as the tab is.
      this.selectGroup(selectGroup || (this.groups.map(group => group.name).sort(compareText)[0] ?? ''));
    });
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
          this.reloadAfterChange(this.selectedGroup);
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

  addGroup(group: string): void {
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
        this.reloadAfterChange(group);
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

  renameGroup(group: string): void {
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
        this.reloadAfterChange(group);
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
        this.reloadAfterChange();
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
