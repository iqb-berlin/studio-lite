import {
  Component, computed, contentChild, input, output, TemplateRef
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { UnitTableCell, UnitTableColumn, UnitTableRow } from '../../models/unit-table.interface';

/**
 * The table of the module card: a row per unit group, a column per what the card counts, the number of
 * units in each cell. A number clicked asks the card to list its units. The head of each column the card
 * draws, as the template it puts inside.
 */
@Component({
  selector: 'studio-lite-workspace-unit-table',
  templateUrl: './workspace-unit-table.component.html',
  styleUrls: ['./workspace-unit-table.component.scss'],
  imports: [NgTemplateOutlet, TranslateModule]
})
export class WorkspaceUnitTableComponent {
  readonly columns = input.required<UnitTableColumn[]>();
  readonly rows = input.required<UnitTableRow[]>();
  /** what the head of a column says, given the column */
  readonly columnHead = contentChild.required(TemplateRef);
  /** the number clicked, with the units behind it */
  readonly showUnits = output<UnitTableCell>();

  /** the contexts the heads are drawn with, built once per columns rather than in the template */
  readonly headContexts = computed(() => this.columns().map(column => ({ $implicit: column })));

  showCell(row: UnitTableRow, column: number): void {
    this.showUnits.emit({ group: row.group, column, units: row.cells[column] });
  }
}
