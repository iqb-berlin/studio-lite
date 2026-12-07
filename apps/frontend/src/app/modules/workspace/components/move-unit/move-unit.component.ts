import {
  MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose
} from '@angular/material/dialog';
import {
  Component, computed, inject, Inject, OnInit, ViewChild
} from '@angular/core';
import {
  UntypedFormBuilder, UntypedFormGroup, Validators, FormsModule, ReactiveFormsModule
} from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { MatFormField } from '@angular/material/form-field';
import { MatCheckbox } from '@angular/material/checkbox';
import { TargetWorkspace, targetWorkspaces } from '../../utils/target-workspaces.utils';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { AppService } from '../../../../services/app.service';
import { MoveUnitData } from '../../models/move-unit-data.interface';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';

@Component({
  selector: 'studio-lite-move-unit',
  templateUrl: './move-unit.component.html',
  styleUrls: ['./move-unit.component.scss'],

  imports: [
    MatDialogTitle, FormsModule, ReactiveFormsModule, MatFormField, MatSelect, MatOption, MatDialogContent,
    SelectUnitListComponent, MatDialogActions, MatButton, MatDialogClose, TranslateModule, MatCheckbox
  ]
})

export class MoveUnitComponent implements OnInit {
  @ViewChild('unitSelectionTable') unitSelectionTable: SelectUnitListComponent | undefined;
  workspaceList: TargetWorkspace[] = [];
  selectForm: UntypedFormGroup;
  copyComments: boolean = true;
  private readonly unitLock = inject(UnitLockService);
  /** The locks the list marks and keeps from being selected. */
  readonly locks = computed(() => (this.data.excludeLocked ? this.unitLock.locks() : []));
  get selectedUnits(): number[] {
    return this.unitSelectionTable ? this.unitSelectionTable.selectedUnitIds : [];
  }

  get targetWorkspace(): number {
    const selectorControl = this.selectForm.get('wsSelector');
    return selectorControl ? selectorControl.value : 0;
  }

  constructor(
    private fb: UntypedFormBuilder,
    private appService: AppService,
    public workspaceService: WorkspaceService,
    @Inject(MAT_DIALOG_DATA) public data: MoveUnitData
  ) {
    this.selectForm = this.fb.group({
      wsSelector: this.fb.control(0, [Validators.required, Validators.min(1)])
    });
  }

  ngOnInit(): void {
    if (this.data.excludeLocked) this.unitLock.refreshLocks();
    if (this.appService.authData.userId > 0) {
      this.workspaceList = targetWorkspaces(this.appService.authData.workspaces, this.data.currentWorkspaceId);
    }
  }
}
