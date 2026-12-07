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
 * Tells that another session is editing the unit (#87): who, and since when. There is nothing to choose:
 * the unit stays readable, and it can be edited once the other session ends its editing.
 */
@Component({
  selector: 'studio-lite-unit-lock-dialog',
  templateUrl: './unit-lock-dialog.component.html',
  styleUrls: ['./unit-lock-dialog.component.scss'],
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, MatDialogClose, DatePipe, TranslateModule]
})
export class UnitLockDialogComponent {
  constructor(
    @Inject(MAT_DIALOG_DATA) public lock: UnitLockDto,
    public i18nService: I18nService
  ) {}
}
