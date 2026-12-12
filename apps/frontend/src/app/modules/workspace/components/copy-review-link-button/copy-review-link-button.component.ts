import { Component, Input } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

@Component({
  selector: 'studio-lite-copy-review-link-button',
  templateUrl: './copy-review-link-button.component.html',
  styleUrls: ['./copy-review-link-button.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule]
})
export class CopyReviewLinkButtonComponent {
  @Input() link!: string;
  @Input() unitCount!: number;
  @Input() passwordLength!: number;
  constructor(
    private translateService: TranslateService,
    private clipboard: Clipboard,
    private snackBar: MatSnackBar
  ) {}

  copyLinkToClipboard() {
    // greyed out, the button still takes clicks: disabledInteractive keeps its tooltip
    if (this.unitCount < 1 || this.passwordLength < 4) return;
    this.clipboard.copy(`${window.location.origin}/#/${this.link}`);
    this.snackBar.open(
      this.translateService.instant('workspace.link-copied'),
      '',
      { duration: 1000 }
    );
  }
}
