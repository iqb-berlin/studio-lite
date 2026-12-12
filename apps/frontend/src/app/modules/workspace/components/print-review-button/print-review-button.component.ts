import { Component, Input } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import {
  PrintOptionsDialogComponent
} from '../../../print/components/print-options-dialog/print-options-dialog.component';

@Component({
  selector: 'studio-lite-print-review-button',
  templateUrl: './print-review-button.component.html',
  styleUrls: ['./print-review-button.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class PrintReviewButtonComponent {
  @Input() workspaceId!: number;
  @Input() workspaceGroupId!: number;
  @Input() units!: number[];
  @Input() selectedReviewId!: number;

  constructor(private dialog: MatDialog,
              private router: Router) {}

  showPrintOptions(): void {
    // greyed out, the button still takes clicks: disabledInteractive keeps its tooltip
    if (!this.selectedReviewId || !this.units.length) return;
    const dialogRef = this.dialog
      .open(PrintOptionsDialogComponent);
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.openPrintView(result);
      }
    });
  }

  openPrintView(options: { key: string; value: boolean | number }[]): void {
    const printOptions = options
      .filter((option: { key: string; value: boolean | number }) => option.value === true)
      .map((option: { key: string; value: boolean | number }) => option.key);
    const printPreviewHeight = options
      .find(option => option.key === 'printPreviewHeight')?.value || 0;
    const url = this.router
      .serializeUrl(this.router
        .createUrlTree(['/print'], {
          queryParams: {
            printPreviewHeight: printPreviewHeight,
            printOptions: printOptions,
            unitIds: this.units,
            workspaceId: this.workspaceId,
            workspaceGroupId: this.workspaceGroupId
          }
        }));
    window.open(`#${url}`, '_blank');
  }
}
