import {
  Component, computed, input, output
} from '@angular/core';
import { DiagramCell } from '../../utils/diagram-grid.utils';
import { DiagramLegendEntry } from '../../utils/diagram-colors.utils';
import { slicePath } from '../../utils/diagram-pie.utils';

const RADIUS = 100;
/** A slice smaller than this has no room for its share. */
const SMALLEST_WITH_TEXT = 0.06;

/**
 * How the units or items are divided among the values of one field: a slice for each, and beside it a list of the
 * values with their numbers, which also reaches those who can neither see the circle nor tell its colours apart.
 */
@Component({
  selector: 'studio-lite-diagram-pie',
  templateUrl: './diagram-pie.component.html',
  styleUrls: ['./diagram-pie.component.scss']
})
export class DiagramPieComponent {
  readonly cells = input.required<DiagramCell[]>();
  /** the colours of the values, by the column of their cells */
  readonly colors = input.required<DiagramLegendEntry[]>();
  readonly name = input('');
  readonly language = input.required<string>();
  readonly cellChosen = output<DiagramCell>();

  readonly slices = computed(() => {
    const colors = new Map(this.colors().map(color => [color.id, color]));
    const cells = this.cells().filter(cell => cell.subjects.length > 0);
    const total = cells.reduce((sum, cell) => sum + cell.subjects.length, 0);
    const percentOf = (share: number) => share
      .toLocaleString(this.language(), { style: 'percent', maximumFractionDigits: 1 });
    let before = 0;
    return cells.map(cell => {
      const from = before / total;
      before += cell.subjects.length;
      const to = before / total;
      const middle = Math.PI * (from + to);
      const color = colors.get(cell.column.id);
      return {
        cell,
        fill: color?.fill,
        ink: color?.ink,
        path: slicePath(from, to, RADIUS),
        percent: percentOf(to - from),
        percentOnSlice: to - from >= SMALLEST_WITH_TEXT ? percentOf(to - from) : '',
        left: Math.sin(middle) * RADIUS * 0.68,
        top: -Math.cos(middle) * RADIUS * 0.68
      };
    });
  });
}
