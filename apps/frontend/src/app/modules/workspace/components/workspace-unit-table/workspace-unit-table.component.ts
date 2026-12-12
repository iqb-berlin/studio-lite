import {
  Component, computed, contentChild, input, linkedSignal, TemplateRef
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { UnitTableColumn, UnitTableRow } from '../../models/unit-table.interface';

/**
 * A table of the overview's cards: a row per unit group, a column per what the card counts, the number of
 * units in each cell. A number clicked lists its units below, each a link to its properties; clicked once
 * more, or once the columns change, the list is gone. The head of each column the card draws, as the
 * template it puts inside.
 */
@Component({
  selector: 'studio-lite-workspace-unit-table',
  templateUrl: './workspace-unit-table.component.html',
  styleUrls: ['./workspace-unit-table.component.scss'],
  imports: [NgTemplateOutlet, RouterLink, TranslateModule]
})
export class WorkspaceUnitTableComponent {
  readonly columns = input.required<UnitTableColumn[]>();
  readonly rows = input.required<UnitTableRow[]>();
  /** what the head of a column says, given the column */
  readonly columnHead = contentChild.required(TemplateRef);

  /** the contexts the heads are drawn with, built once per columns rather than in the template */
  readonly headContexts = computed(() => this.columns().map(column => ({ $implicit: column })));

  // the number clicked: a unit group and a column; gone when the card shows other columns
  private readonly selectedCellState = linkedSignal<UnitTableColumn[], { group: string; column: string } | null>({
    source: this.columns,
    computation: () => null
  });

  readonly selectedCell = this.selectedCellState.asReadonly();

  /** The units behind the number clicked. */
  readonly selectedUnits = computed(() => {
    const cell = this.selectedCell();
    const column = this.columns().findIndex(({ key }) => key === cell?.column);
    const row = this.rows().find(({ group }) => group === cell?.group);
    return row && column >= 0 ? row.cells[column] : [];
  });

  /** Lists the units behind a number, or hides them when it is clicked once more. */
  selectCell(group: string, column: string): void {
    const cell = this.selectedCell();
    this.selectedCellState.set(cell?.group === group && cell.column === column ? null : { group, column });
  }
}
