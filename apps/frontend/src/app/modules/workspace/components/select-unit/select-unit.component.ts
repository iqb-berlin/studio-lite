import {
  MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose
} from '@angular/material/dialog';
import {
  Component, computed, inject, OnInit, Inject, ViewChild
} from '@angular/core';
import {
  UntypedFormBuilder, UntypedFormGroup, FormsModule, ReactiveFormsModule
} from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { MatFormField } from '@angular/material/form-field';

import { HttpParams } from '@angular/common/http';
import { WorkspaceDataFlat } from '../../../../models/workspace-data-flat.interface';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { AppService } from '../../../../services/app.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';

export interface SelectUnitData {
  title: string;
  buttonLabel: string;
  fromOtherWorkspacesToo: boolean;
  multiple: boolean;
  selectedUnitId: number;
  queryParams: HttpParams;
  /** Whether a unit another session edits cannot be selected: the server leaves it out (#2387). */
  excludeLocked?: boolean;
}

@Component({
  selector: 'studio-lite-select-unit',
  templateUrl: './select-unit.component.html',
  styleUrls: ['./select-unit.component.scss'],

  imports: [
    MatDialogTitle, FormsModule, ReactiveFormsModule, MatFormField, MatSelect, MatOption, MatDialogContent,
    SelectUnitListComponent, MatDialogActions, MatButton, MatDialogClose, TranslateModule
  ]
})
export class SelectUnitComponent implements OnInit {
  @ViewChild('unitSelectionTable') unitSelectionTable: SelectUnitListComponent | undefined;
  workspaceList: WorkspaceDataFlat[] = [];
  selectForm: UntypedFormGroup | null = null;
  private readonly unitLock = inject(UnitLockService);
  /** The locks the list marks and keeps from being selected. */
  readonly locks = computed(() => (this.data.excludeLocked ? this.unitLock.locks() : []));
  get selectedUnitIds(): number[] {
    return this.unitSelectionTable ? this.unitSelectionTable.selectedUnitIds : [];
  }

  get selectedUnitKey(): string {
    return this.unitSelectionTable ? this.unitSelectionTable.selectedUnitKey : '';
  }

  get selectedUnitName(): string {
    return this.unitSelectionTable ? this.unitSelectionTable.selectedUnitName : '';
  }

  constructor(
    private fb: UntypedFormBuilder,
    private appService: AppService,
    public ds: WorkspaceService,
    @Inject(MAT_DIALOG_DATA) public data: SelectUnitData
  ) {
    if (this.data.fromOtherWorkspacesToo) {
      this.selectForm = this.fb.group({ wsSelector: this.fb.control(this.ds.selectedWorkspaceId) });
    }
  }

  ngOnInit(): void {
    if (this.data.excludeLocked) this.unitLock.refreshLocks();
    if (this.data.fromOtherWorkspacesToo && this.appService.authData.userId > 0) {
      this.appService.authData.workspaces.forEach(wsg => {
        wsg.workspaces.forEach(ws => {
          this.workspaceList.push(<WorkspaceDataFlat>{
            id: ws.id,
            name: ws.name,
            groupId: wsg.id,
            groupName: wsg.name
          });
        });
      });
    }
  }

  updateWorkspace(newWorkspaceId: number) {
    if (this.unitSelectionTable) this.unitSelectionTable.updateUnitList(newWorkspaceId);
  }
}
