import {
  Component, inject, input, OnDestroy
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  MatDialogActions, MatDialogContent, MatDialogRef, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';
import {
  filter, merge, Subject, takeUntil
} from 'rxjs';

/**
 * The frame of a tab that edits named sets of units -- the unit groups and the reviews: their list on the
 * left with the button that adds one, and on the right the set chosen, its name and actions on top, its
 * units below. The tabs fill the places marked `unitSetAdd`, `unitSetList`, `unitSetActions` and `unitSetSave`;
 * what is left over is the body. Head and body are hidden, not removed, while nothing is chosen: the tabs
 * set the selection of the unit list in the body also then.
 *
 * Whether a set is chosen is an input of its own: the name shown is the one saved, and a review created
 * through the API may have none.
 *
 * Opened in a dialog, as the workspace menu did before the workspace had tabs of its own, the frame is that
 * dialog's title, content and row of buttons, and asks before it closes as the tab asks before it is left.
 */
@Component({
  selector: 'studio-lite-unit-set-page',
  templateUrl: './unit-set-page.component.html',
  styleUrls: ['./unit-set-page.component.scss'],
  host: { '[class.unit-set-in-dialog]': 'inDialog' },
  imports: [NgTemplateOutlet, MatDialogTitle, MatDialogContent, MatDialogActions, MatButton, TranslateModule]
})
export class UnitSetPageComponent implements OnDestroy {
  /** The name of the list, that of the tab; in a dialog its title. */
  readonly heading = input('');
  /** Whether a set is chosen. */
  readonly chosen = input(false);
  /** The name of the set chosen. */
  readonly name = input('');
  /** What to do while no set is chosen. */
  readonly hint = input('');
  /** Whether the set chosen has unsaved changes. */
  readonly changed = input(false);
  /** Whether the set chosen may be left now, asked in a dialog before it closes: unsaved changes would be lost. */
  readonly leave = input<() => Promise<boolean>>(() => Promise.resolve(true));

  private readonly dialogRef = inject(MatDialogRef, { optional: true });
  /** Whether the frame is the content of a dialog. */
  readonly inDialog = !!this.dialogRef;
  private ngUnsubscribe = new Subject<void>();

  constructor() {
    if (!this.dialogRef) return;
    // Esc and a click beside the dialog would close it, unsaved changes and all: they ask as "Schließen" does
    this.dialogRef.disableClose = true;
    merge(
      this.dialogRef.backdropClick(),
      this.dialogRef.keydownEvents().pipe(filter(event => event.key === 'Escape'))
    )
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => this.close());
  }

  close(): void {
    this.leave()().then(go => {
      if (go) this.dialogRef?.close();
    });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
