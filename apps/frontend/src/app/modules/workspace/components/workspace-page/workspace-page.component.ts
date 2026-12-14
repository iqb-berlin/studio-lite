import { Component, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';

/**
 * The frame of a page of the workspace that the workspace menu opens as a dialog and the workspace shows as a
 * tab: one page for both, framed as each needs it. The page fills the content; what it puts in `[pageTitle]`
 * stands beside the heading, its buttons go in `[pageActions]`.
 *
 * In a dialog the frame is the dialog's title, content and row of buttons, the page's beside "Schließen". Esc and
 * a click beside the dialog are left to whoever opens it: `closeWhenLeft` lets them ask the page first. As a tab
 * it is a heading over the page, on the ground all pages of the workspace share, with the page's buttons below.
 */
@Component({
  selector: 'studio-lite-workspace-page',
  templateUrl: './workspace-page.component.html',
  styleUrls: ['./workspace-page.component.scss'],
  host: { '[class.workspace-page-in-dialog]': 'inDialog' },
  imports: [NgTemplateOutlet, MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, TranslateModule]
})
export class WorkspacePageComponent {
  /** The name of the page: the dialog's title, the tab's heading. */
  readonly heading = input('');
  /** Whether the page may be left now, asked before the dialog closes: unsaved changes would be lost. */
  readonly leave = input<() => Promise<boolean>>(() => Promise.resolve(true));
  /**
   * Whether the page takes the whole height, in a dialog of fixed height as in the tab, and scrolls inside
   * itself, as a table under a form does. Otherwise the frame scrolls the page, and a dialog grows with it.
   */
  readonly fullHeight = input(false);

  private readonly dialogRef = inject(MatDialogRef, { optional: true });
  /** Whether the page is the content of a dialog. */
  readonly inDialog = !!this.dialogRef;

  close(): void {
    this.leave()().then(go => {
      if (go) this.dialogRef?.close();
    });
  }
}
