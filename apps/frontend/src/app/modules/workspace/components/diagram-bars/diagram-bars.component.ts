import {
  Component, computed, input, output
} from '@angular/core';
import { DiagramCell, DiagramGrid } from '../../utils/diagram-grid.utils';
import { DiagramLegendEntry } from '../../utils/diagram-colors.utils';
import { DiagramLegendComponent } from '../diagram-legend/diagram-legend.component';

const HEIGHT = 280;
/** A part lower than this can be neither seen nor clicked. */
const LOWEST = 4;
const LOWEST_WITH_NUMBER = 16;
const ONE_COLOR = { fill: '#006064', ink: '#ffffff' };

/**
 * A bar for each value of the X axis, as high as the number that has it, made up of the values of the other field.
 * Without another field, the bars are whole and all of one colour.
 */
@Component({
  selector: 'studio-lite-diagram-bars',
  templateUrl: './diagram-bars.component.html',
  styleUrls: ['./diagram-bars.component.scss'],
  imports: [DiagramLegendComponent]
})
export class DiagramBarsComponent {
  readonly grid = input.required<DiagramGrid>();
  /** the colours of the values the bars are made up of; empty where they are whole */
  readonly colors = input<DiagramLegendEntry[]>([]);
  readonly xName = input('');
  readonly yName = input('');
  readonly cellChosen = output<DiagramCell>();

  readonly bars = computed(() => {
    const { columns, rows } = this.grid();
    const colors = new Map(this.colors().map(color => [color.id, color]));
    const bars = columns.map((column, index) => {
      const cells = rows.map(row => row.cells[index]).filter(cell => cell.subjects.length > 0);
      return { column, cells, total: cells.reduce((sum, cell) => sum + cell.subjects.length, 0) };
    });
    const highest = Math.max(1, ...bars.map(bar => bar.total));
    return bars.map(({ column, cells, total }) => ({
      column,
      total,
      parts: cells.map(cell => {
        const height = Math.max(LOWEST, Math.round((HEIGHT * cell.subjects.length) / highest));
        return {
          cell,
          height,
          // the number of a whole bar stands above it
          text: cells.length > 1 && height >= LOWEST_WITH_NUMBER ? cell.subjects.length : '',
          color: colors.get(cell.row.id) ?? ONE_COLOR
        };
      })
    }));
  });
}
