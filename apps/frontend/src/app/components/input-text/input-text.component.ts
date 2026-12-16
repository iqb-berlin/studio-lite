import {
  MAT_DIALOG_DATA, MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatDialogRef
} from '@angular/material/dialog';
import { Component, Inject } from '@angular/core';
import {
  UntypedFormGroup, UntypedFormBuilder, Validators, FormsModule, ReactiveFormsModule
} from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import { MatInput } from '@angular/material/input';
import { MatFormField, MatHint } from '@angular/material/form-field';

export interface InputTextData {
  title: string,
  prompt: string,
  default: string,
  okButtonLabel: string,
  isBackUpWorkspaceGroup: boolean,
  maxWorkspaceCount: number,
  workspacesCount: number,
  /** at most this many characters, as the column the text goes into holds (#2131) */
  maxLength?: number
}

@Component({
  selector: 'studio-lite-input-text',
  templateUrl: './input-text.component.html',
  styleUrls: ['./input-text.component.scss'],

  imports: [
    MatDialogTitle, MatDialogContent, FormsModule, ReactiveFormsModule, MatFormField, MatHint, MatInput,
    MatDialogActions, MatButton, MatDialogClose, TranslateModule
  ]
})
export class InputTextComponent {
  textInputForm: UntypedFormGroup;
  typedData: InputTextData;

  constructor(private fb: UntypedFormBuilder,
              private dialogRef: MatDialogRef<InputTextComponent>,
              @Inject(MAT_DIALOG_DATA) public data: unknown) {
    this.typedData = data as InputTextData;
    this.textInputForm = this.fb.group({
      text: this.fb.control(this.typedData.default, [Validators.required])
    });
  }

  /** Enter in the field: closes as the button does, and only when the button could be clicked (#2536). */
  submit(): void {
    if (this.textInputForm.invalid) return;
    this.dialogRef.close(this.textInputForm.get('text')?.value);
  }
}
