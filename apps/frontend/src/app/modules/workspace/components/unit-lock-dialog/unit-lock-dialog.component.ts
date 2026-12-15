import { Component, Inject } from '@angular/core';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitLockHolderPipe } from '../../../../pipes/unit-lock-holder.pipe';

/**
 * Why the dialog tells about the unit's edit lock (#87):
 * - `held`: asked to edit the unit, another session holds it.
 * - `other-tab`: asked to edit the unit, another tab of the browser edits it (#2408).
 * - `other-unit`: asked to edit the unit, another tab of the browser edits another one, named by its key if known: a
 *   browser edits one unit at a time (#2475).
 * - `expired`: the editing ended after 30 minutes without input, with nothing unsaved (#2386).
 * - `unsaved`: 30 minutes without input, with changes unsaved: go on with them, or discard them (#2505).
 * - `lost`: the server refused a change; this session holds the lock no longer, the one named holds it now (#2386).
 */
export type UnitLockDialogData =
  { reason: 'held'; lock: UnitLockDto } |
  { reason: 'other-tab' } |
  { reason: 'other-unit'; unitKey: string } |
  { reason: 'expired' } |
  { reason: 'unsaved'; unitKey: string } |
  { reason: 'lost'; lock?: UnitLockDto };

/** What the question about unsaved changes answers (#2505): go on with them, or discard them. */
export type UnitLockDialogChoice = 'continue' | 'discard';

/**
 * Tells about the edit lock of the unit (#87): that another session is editing it -- who, and since when --,
 * that another tab is, or edits another unit (#2475), that the editing ended after 30 minutes without input, or that
 * a change can no longer be saved. There is nothing to choose: the unit stays readable, and it can be edited again
 * with "Bearbeiten". Only after 30 minutes without input with changes unsaved, it asks whether to go on with them or
 * to discard them (#2505).
 */
@Component({
  selector: 'studio-lite-unit-lock-dialog',
  templateUrl: './unit-lock-dialog.component.html',
  styleUrls: ['./unit-lock-dialog.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, MatDialogClose, UnitLockHolderPipe, TranslateModule
  ]
})
export class UnitLockDialogComponent {
  readonly titleKey: string;
  /** The lock of the session that holds the unit, named in the dialog. */
  readonly holder: UnitLockDto | undefined;
  readonly textKeys: string[];
  /** What the texts name: the key of the unit another tab edits (#2475), or the one edited here (#2505). */
  readonly textParams: Record<string, string> = {};
  /** Whether the dialog asks to go on with unsaved changes or to discard them, rather than only telling (#2505). */
  readonly asksAboutUnsaved: boolean;

  constructor(
    @Inject(MAT_DIALOG_DATA) private readonly data: UnitLockDialogData
  ) {
    this.asksAboutUnsaved = this.data.reason === 'unsaved';
    switch (this.data.reason) {
      case 'held':
        this.titleKey = 'unit-lock.held-title';
        this.holder = this.data.lock;
        this.textKeys = ['unit-lock.held-hint'];
        break;
      case 'other-tab':
        this.titleKey = 'unit-lock.held-title';
        this.holder = undefined;
        this.textKeys = ['unit-lock.other-tab-hint', 'unit-lock.other-tab-end'];
        break;
      case 'other-unit':
        this.titleKey = 'unit-lock.held-title';
        this.holder = undefined;
        this.textKeys = [
          this.data.unitKey ? 'unit-lock.other-unit-hint' : 'unit-lock.other-unit-hint-unnamed',
          'unit-lock.other-unit-end'
        ];
        this.textParams = { unitKey: this.data.unitKey };
        break;
      case 'expired':
        this.titleKey = 'unit-lock.expired-title';
        this.holder = undefined;
        this.textKeys = ['unit-lock.expired'];
        break;
      case 'unsaved':
        this.titleKey = 'unit-lock.unsaved-title';
        this.holder = undefined;
        this.textKeys = ['unit-lock.unsaved'];
        this.textParams = { unitKey: this.data.unitKey };
        break;
      default:
        this.titleKey = 'unit-lock.lost-title';
        this.holder = this.data.lock;
        this.textKeys = this.data.lock ? ['unit-lock.lost-hint'] : ['unit-lock.lost-unheld', 'unit-lock.lost-hint'];
    }
  }
}
