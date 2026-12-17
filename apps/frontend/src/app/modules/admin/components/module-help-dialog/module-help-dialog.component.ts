import {
  Component, computed, Inject, inject
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors
} from '@angular/forms';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogRef, MatDialogTitle
} from '@angular/material/dialog';
import { MatAnchor, MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { TranslateModule } from '@ngx-translate/core';
import {
  isModuleHelpAddress, MODULE_HELP_ADDRESS_MAX_LENGTH, moduleHelpAddress
} from '@studio-lite/shared-code';
import { LanguageService } from '../../../../services/language.service';

/** A module whose address of help the dialog asks for. */
export interface ModuleHelpEntry {
  key: string;
  name: string;
  version: string;
  /** The address stored, `null` for none. */
  helpUrl: string | null;
  /** What the field shows at first, where it is not the address stored: one suggested after an upload. */
  suggested?: string;
}

export interface ModuleHelpDialogData {
  modules: ModuleHelpEntry[];
  /** Whether the modules were just uploaded, which the dialog says above them. */
  afterUpload?: boolean;
}

/** An address the dialog changed: set, or removed with `null`. */
export interface ModuleHelpChange {
  key: string;
  helpUrl: string | null;
}

function helpAddress(control: AbstractControl<string>): ValidationErrors | null {
  const address = control.value.trim();
  return !address || isModuleHelpAddress(address) ? null : { helpAddress: true };
}

/**
 * Asks for the address of the help of one module or more (#2526): of the module whose pencil was clicked, or of those
 * an upload brought, with a field for each. Closes with the addresses that differ from the ones stored, trimmed, an
 * emptied field as `null`; dismissed, it closes with `false` or `undefined`.
 */
@Component({
  selector: 'studio-lite-module-help-dialog',
  templateUrl: './module-help-dialog.component.html',
  styleUrls: ['./module-help-dialog.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, ReactiveFormsModule, MatFormField, MatLabel,
    MatError, MatInput, MatButton, MatAnchor, TranslateModule
  ]
})
export class ModuleHelpDialogComponent {
  readonly maxLength = MODULE_HELP_ADDRESS_MAX_LENGTH;
  readonly addresses = new FormArray(this.data.modules.map(module => new FormControl(
    module.suggested ?? module.helpUrl ?? '',
    { nonNullable: true, validators: [helpAddress] }
  )));

  readonly form = new FormGroup({ addresses: this.addresses });

  private readonly language = inject(LanguageService).active.code;
  private readonly values = toSignal(this.addresses.valueChanges, { initialValue: this.addresses.getRawValue() });

  /** Where each address leads for the module's version and the language of the interface; `null` for an invalid one. */
  readonly checkAddresses = computed(() => this.values().map((address, index) => (
    moduleHelpAddress(address.trim(), this.data.modules[index].version, this.language)
  )));

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: ModuleHelpDialogData,
    private dialogRef: MatDialogRef<ModuleHelpDialogComponent, ModuleHelpChange[] | false>
  ) {}

  save(): void {
    if (this.form.invalid) return;
    const changes = this.data.modules
      .map((module, index) => ({
        key: module.key,
        helpUrl: this.addresses.controls[index].value.trim() || null,
        stored: module.helpUrl || null
      }))
      .filter(change => change.helpUrl !== change.stored)
      .map(({ key, helpUrl }) => ({ key, helpUrl }));
    this.dialogRef.close(changes);
  }
}
