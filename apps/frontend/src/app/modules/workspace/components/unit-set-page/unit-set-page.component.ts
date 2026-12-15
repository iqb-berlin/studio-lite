import { Component, input } from '@angular/core';
import { WorkspacePageComponent } from '../workspace-page/workspace-page.component';
import { injectInDialog } from '../../utils/in-dialog';

/**
 * The page of a workspace that edits named sets of units -- the unit groups and the reviews: their list on the
 * left with the button that adds one, and on the right the set chosen, its name and actions on top, its units
 * below. The pages fill the places marked `unitSetAdd`, `unitSetList`, `unitSetActions` and `unitSetSave`; what
 * is left over is the body. Head and body are hidden, not removed, while nothing is chosen: the pages set the
 * selection of the unit list in the body also then.
 *
 * Whether a set is chosen is an input of its own: the name shown is the one saved, and a review created
 * through the API may have none.
 *
 * The frame of every page of the workspace holds it, as a dialog of the workspace menu or as a tab.
 */
@Component({
  selector: 'studio-lite-unit-set-page',
  templateUrl: './unit-set-page.component.html',
  styleUrls: ['./unit-set-page.component.scss'],
  imports: [WorkspacePageComponent]
})
export class UnitSetPageComponent {
  /** The name of the list, the dialog's title or the tab's heading. */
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

  /** Whether the page is the content of a dialog, which has no height of its own to fill. */
  readonly inDialog = injectInDialog();
}
