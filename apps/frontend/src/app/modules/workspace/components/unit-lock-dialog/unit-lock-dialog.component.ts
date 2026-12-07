import { Component, Inject } from '@angular/core';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { DatePipe } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { I18nService } from '../../../../services/i18n.service';

/**
 * Why the dialog tells about the unit's edit lock (#87):
 * - `held`: asked to edit the unit, another session holds it.
 * - `expired`: the editing ended after 30 minutes without input; what was unsaved has been saved (#2386).
 * - `lost`: the server refused a change; this session holds the lock no longer, the one named holds it now (#2386).
 */
export type UnitLockDialogData =
  { reason: 'held'; lock: UnitLockDto } |
  { reason: 'expired'; saved: boolean } |
  { reason: 'lost'; lock?: UnitLockDto };

/**
 * Tells about the edit lock of the unit (#87): that another session is editing it -- who, and since when --,
 * that the editing ended after 30 minutes without input, or that a change can no longer be saved. There is
 * nothing to choose: the unit stays readable, and it can be edited again with "Bearbeiten".
 */
@Component({
  selector: 'studio-lite-unit-lock-dialog',
  templateUrl: './unit-lock-dialog.component.html',
  styleUrls: ['./unit-lock-dialog.component.scss'],
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, MatDialogClose, DatePipe, TranslateModule]
})
export class UnitLockDialogComponent {
  readonly titleKey: string;
  /** The lock of the session that holds the unit, named in the dialog. */
  readonly holder: UnitLockDto | undefined;
  readonly textKeys: string[];

  constructor(
    @Inject(MAT_DIALOG_DATA) private readonly data: UnitLockDialogData,
    public i18nService: I18nService
  ) {
    switch (this.data.reason) {
      case 'held':
        this.titleKey = 'unit-lock.held-title';
        this.holder = this.data.lock;
        this.textKeys = ['unit-lock.held-hint'];
        break;
      case 'expired':
        this.titleKey = 'unit-lock.expired-title';
        this.holder = undefined;
        this.textKeys = [this.data.saved ? 'unit-lock.expired-saved' : 'unit-lock.expired'];
        break;
      default:
        this.titleKey = 'unit-lock.lost-title';
        this.holder = this.data.lock;
        this.textKeys = this.data.lock ? ['unit-lock.lost-hint'] : ['unit-lock.lost-unheld', 'unit-lock.lost-hint'];
    }
  }
}
