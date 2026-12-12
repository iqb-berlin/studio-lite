import { Component, input } from '@angular/core';

/**
 * The frame of a tab that edits named sets of units -- the unit groups and the reviews: their list on the
 * left with the button that adds one, and on the right the set chosen, its name and actions on top, its
 * units below. The tabs fill the places marked `unitSetAdd`, `unitSetList`, `unitSetActions` and `unitSetSave`;
 * what is left over is the body. Head and body are hidden, not removed, while nothing is chosen: the tabs
 * set the selection of the unit list in the body also then.
 *
 * Whether a set is chosen is an input of its own: the name shown is the one saved, and a review created
 * through the API may have none.
 */
@Component({
  selector: 'studio-lite-unit-set-page',
  templateUrl: './unit-set-page.component.html',
  styleUrls: ['./unit-set-page.component.scss']
})
export class UnitSetPageComponent {
  /** The name of the list, that of the tab. */
  readonly heading = input('');
  /** Whether a set is chosen. */
  readonly chosen = input(false);
  /** The name of the set chosen. */
  readonly name = input('');
  /** What to do while no set is chosen. */
  readonly hint = input('');
  /** Whether the set chosen has unsaved changes. */
  readonly changed = input(false);
}
