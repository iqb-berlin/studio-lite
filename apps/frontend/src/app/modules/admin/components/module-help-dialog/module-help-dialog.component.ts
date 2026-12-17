import { Component, Inject } from '@angular/core';
import {
  AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors
} from '@angular/forms';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogRef, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import {
  MatError, MatFormField, MatHint, MatLabel
} from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { TranslateModule } from '@ngx-translate/core';
import { isModuleHelpAddress, MODULE_HELP_ADDRESS_MAX_LENGTH } from '@studio-lite/shared-code';

export interface ModuleHelpDialogData {
  name: string;
  version: string;
  helpUrl: string | null;
}

function helpAddress(control: AbstractControl<string>): ValidationErrors | null {
  const address = control.value.trim();
  return !address || isModuleHelpAddress(address) ? null : { helpAddress: true };
}

/**
 * Asks for the address of a module's help (#2526). Closes with the address, trimmed, or with an empty text when the
 * field was emptied; dismissed, it closes with `false` or `undefined`.
 */
@Component({
  selector: 'studio-lite-module-help-dialog',
  templateUrl: './module-help-dialog.component.html',
  styleUrls: ['./module-help-dialog.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, ReactiveFormsModule, MatFormField, MatLabel,
    MatHint, MatError, MatInput, MatButton, TranslateModule
  ]
})
export class ModuleHelpDialogComponent {
  readonly maxLength = MODULE_HELP_ADDRESS_MAX_LENGTH;
  readonly form = new FormGroup({
    helpUrl: new FormControl(this.data.helpUrl ?? '', { nonNullable: true, validators: [helpAddress] })
  });

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: ModuleHelpDialogData,
    private dialogRef: MatDialogRef<ModuleHelpDialogComponent, string | false>
  ) {}

  save(): void {
    if (this.form.invalid) return;
    this.dialogRef.close(this.form.controls.helpUrl.value.trim());
  }
}
