import {
  MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose
} from '@angular/material/dialog';
import {
  Component, ElementRef, Inject, ViewChild
} from '@angular/core';
import {
  UntypedFormBuilder, UntypedFormGroup, Validators, FormsModule, ReactiveFormsModule
} from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton, MatButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { MatInput } from '@angular/material/input';
import { MatFormField, MatError } from '@angular/material/form-field';

import { NewUnitData } from '../../models/new-unit.interface';
import { WorkspaceService } from '../../services/workspace.service';
import { UNIT_KEY_MAX_LENGTH, UNIT_KEY_MIN_LENGTH } from '../../utils/unit-key.utils';

@Component({
  selector: 'studio-lite-new-unit',
  templateUrl: './new-unit.component.html',
  styleUrls: ['./new-unit.component.scss'],

  imports: [
    MatDialogTitle, MatDialogContent, FormsModule, ReactiveFormsModule, MatFormField, MatInput, MatError, MatSelect,
    MatOption, MatIconButton, MatTooltip, MatIcon, MatDialogActions, MatButton, MatDialogClose, TranslateModule
  ]
})
export class NewUnitComponent {
  newUnitForm: UntypedFormGroup;
  groupDirectMode = false;
  readonly groupNameMaxLength = WorkspaceService.unitGroupNameMaxLength;
  @ViewChild('newGroupInput') newGroupInput: ElementRef | undefined;

  constructor(private fb: UntypedFormBuilder,
              public ds: WorkspaceService,
              @Inject(MAT_DIALOG_DATA) public data: NewUnitData) {
    this.newUnitForm = this.fb.group({
      key: this.fb.control(data.key, [
        Validators.required,
        Validators.pattern(WorkspaceService.unitKeyPatternString()),
        Validators.minLength(UNIT_KEY_MIN_LENGTH),
        Validators.maxLength(UNIT_KEY_MAX_LENGTH),
        WorkspaceService.unitKeyUniquenessValidator(0, () => this.ds.unitList)
      ]),
      label: this.fb.control(data.label),
      groupSelect: this.fb.control(''),
      groupDirect: this.fb.control('')
    });
    // the field for a new group only for who may make one (#2566)
    this.groupDirectMode = this.data.groups.length === 0 && this.ds.mayManageUnitGroups();
  }

  setGroupDirectMode(groupDirectMode: boolean) {
    this.groupDirectMode = groupDirectMode;
    // The group of the view left is dropped: the caller takes a typed group before a selected one,
    // and a group typed before switching back to the selection won over the one selected (#2015).
    this.newUnitForm.get(groupDirectMode ? 'groupSelect' : 'groupDirect')?.setValue('');
    setTimeout(() => {
      if (groupDirectMode && this.newGroupInput) {
        this.newGroupInput.nativeElement.focus();
      }
    }, 100);
  }
}
