import {
  Component, computed, input, output
} from '@angular/core';
import { DiagramCell, DiagramGrid } from '../../utils/diagram-grid.utils';
import { countClasses } from '../../utils/diagram-colors.utils';
import { DiagramLegendComponent } from '../diagram-legend/diagram-legend.component';

const SMALLEST = 24;
const LARGEST = 56;

/**
 * A bubble where a value of one field meets one of the other: its area, its colour and the number in it say how many
 * stand there. A table, with the values of the X axis below it as in any diagram, so that a screen reader names both
 * values of a number.
 */
@Component({
  selector: 'studio-lite-diagram-bubbles',
  templateUrl: './diagram-bubbles.component.html',
  styleUrls: ['./diagram-bubbles.component.scss'],
  imports: [DiagramLegendComponent]
})
export class DiagramBubblesComponent {
  readonly grid = input.required<DiagramGrid>();
  readonly xName = input('');
  readonly yName = input('');
  /** what the numbers count, above the colours */
  readonly countName = input('');
  readonly cellChosen = output<DiagramCell>();

  /** the colours by the number in a bubble */
  readonly classes = computed(() => countClasses(Math.max(
    1, ...this.grid().rows.flatMap(row => row.cells.map(cell => cell.subjects.length))
  )));

  readonly rows = computed(() => this.grid().rows.map(row => ({
    category: row.category,
    // the smallest still holds its number
    cells: row.cells.map(cell => ({
      cell,
      size: Math.max(SMALLEST, Math.round(LARGEST * Math.sqrt(cell.share))),
      color: this.classes().find(({ upTo }) => cell.subjects.length <= upTo)
    }))
  })));
}
