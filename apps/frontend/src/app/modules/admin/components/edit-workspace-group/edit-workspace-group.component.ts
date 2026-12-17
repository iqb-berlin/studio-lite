import { Component, Inject } from '@angular/core';
import {
  UntypedFormBuilder, UntypedFormGroup, Validators, FormsModule, ReactiveFormsModule
} from '@angular/forms';
import {
  MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatDialogRef
} from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { MatInput } from '@angular/material/input';
import { MatError, MatFormField } from '@angular/material/form-field';
import { ErrorStateMatcher } from '@angular/material/core';
import { FilledErrorStateMatcher } from '../../../../classes/filled-error-state-matcher.class';
import { EditWorkspaceGroupComponentData } from '../../models/edit-workspace-group-component-data.type';

@Component({
  selector: 'studio-lite-edit-workspace-group',
  templateUrl: './edit-workspace-group.component.html',
  styleUrls: ['./edit-workspace-group.component.scss'],

  imports: [MatDialogTitle, MatDialogContent, FormsModule, ReactiveFormsModule, MatFormField, MatInput,
    MatDialogActions, MatButton, MatDialogClose, TranslateModule, MatError],
  providers: [{ provide: ErrorStateMatcher, useClass: FilledErrorStateMatcher }]
})
export class EditWorkspaceGroupComponent {
  editWorkspaceGroupForm: UntypedFormGroup;
  name = this.data.wsg?.name || '';
  constructor(private fb: UntypedFormBuilder,
              private dialogRef: MatDialogRef<EditWorkspaceGroupComponent>,
              @Inject(MAT_DIALOG_DATA) public data: EditWorkspaceGroupComponentData) {
    this.editWorkspaceGroupForm = this.fb.group({
      name: this.fb.control(this.name, [Validators.required, Validators.minLength(3)])
    });
  }

  /** Enter in the field: closes as the button does, and only when the button could be clicked (#2536). */
  submit(): void {
    if (this.editWorkspaceGroupForm.invalid) return;
    this.dialogRef.close(this.editWorkspaceGroupForm);
  }
}
