import {
  Component, computed, input, OnInit, signal, ViewChild, WritableSignal
} from '@angular/core';
import { saveAs } from 'file-saver-es';
import { DatePipe } from '@angular/common';
import { MatTabChangeEvent, MatTabGroup, MatTab } from '@angular/material/tabs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import {
  MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef,
  MatHeaderRow, MatRowDef, MatRow, MatTableDataSource
} from '@angular/material/table';
import { ItemsMetadataValues, MetadataValuesEntry, UnitMetadataReportDto } from '@studio-lite-lib/api-dto';
import {
  MDProfileEntry, ProfileEntryParametersBoolean, ProfileEntryParametersNumber, ProfileEntryParametersText
} from '@iqbspecs/metadata-profile';
import { isCurrentFromOrder } from '@studio-lite/shared-code';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MetadataService } from '../../services/metadata.service';
import { IncludePipe } from '../../../../pipes/include.pipe';
import { WorkspaceService } from '../../../workspace/services/workspace.service';
import { I18nService } from '../../../../services/i18n.service';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { buildXlsxFile } from '../../../../utils/xlsx-file.utils';
import { LanguageService } from '../../../../services/language.service';
import { textIn, valueTextsIn } from '../../../../utils/metadata-language.utils';
import {
  cellValues, distinctValues, filterKind, matchesFilters, MetadataFilter, MetadataFilterField, MetadataFilterKind,
  shownText
} from '../../../../utils/metadata-filter.utils';
import { MetadataFiltersComponent } from '../metadata-filters/metadata-filters.component';

type Tab = 'units' | 'items';
/** How a profile field is filtered, whether it holds HTML, and what its filter offers to choose. */
interface FieldType {
  kind: MetadataFilterKind;
  html: boolean;
  options: string[];
}

interface ColumnValues {
  key?: string;
  id?: string;
  variableId?: string | null,
  description?: string,
  [key: string]: string | null | undefined
}

/** A metadata report: the units asked for, and what is to be said above it. */
export interface MetadataReport {
  units: UnitMetadataReportDto[];
  /** The profiles whose columns the report lacks, as they could not be loaded (#2002); empty if none. */
  warning: string;
}

/**
 * The metadata of a workspace's units and items as a table, one column per profile field -- the view
 * that makes gaps visible across many units at once, and the shape the xlsx report is exported in.
 * The rows are built once, from the report it is shown with: another report is shown by another instance.
 */
@Component({
  selector: 'studio-lite-table-view',
  templateUrl: './table-view.component.html',
  styleUrls: ['./table-view.component.scss'],
  imports: [
    MatSortModule,
    MatTabGroup,
    MatTab,
    MatTable,
    MatColumnDef,
    MatHeaderCellDef,
    MatHeaderCell,
    MatCellDef,
    MatCell,
    MatHeaderRowDef,
    MatHeaderRow,
    MatRowDef,
    MatRow,
    MatButton,
    TranslateModule,
    IncludePipe,
    MatFormField,
    MatInput,
    MatLabel,
    MatSort,
    MetadataFiltersComponent
  ]
})
export class TableViewComponent implements OnInit {
  constructor(
    private metadataService: MetadataService,
    private workspaceService: WorkspaceService,
    private translateService: TranslateService,
    private i18nService: I18nService,
    private languageService: LanguageService
  ) {}

  private readonly language = this.languageService.active.code;
  readonly report = input.required<MetadataReport>();

  @ViewChild('tabGroup') tabGroup!: MatTabGroup;
  // Material builds the content of both tabs when the report is shown: each table has its sorter from the start.
  @ViewChild('unitSort', { static: true }) private unitSort!: MatSort;
  @ViewChild('itemSort', { static: true }) private itemSort!: MatSort;
  viewMode: Tab = 'units';
  workspaceId = this.workspaceService.selectedWorkspaceId;
  /**
   * The rows of each tab, built once when the report is shown, with the sorter and the filter field of their own
   * table. Built anew on every switch of tabs, they lost the filter, and the item rows answered the sorter of
   * the unit table, the first one `@ViewChild(MatSort)` found (#2184).
   */
  unitRows!: MatTableDataSource<ColumnValues>;
  itemRows!: MatTableDataSource<ColumnValues>;
  /** The columns by id: the fixed ones and the id of each profile field. */
  unitColumns: string[] = [];
  itemColumns: string[] = [];
  /** The name a profile field's column shows, by field id, in the language of the interface (#2207). */
  fieldNames: Record<string, string> = {};
  /**
   * How each profile field is filtered, by table and field id, and the names of yes and no for a yes/no
   * field. By table: the unit and the item profile may use the same id for different fields.
   */
  private readonly fieldTypes: Record<Tab, Record<string, FieldType>> = {
    units: {}, items: {}
  };

  /** The columns of each table as its column filters offer them (#677). */
  readonly unitFilterFields = signal<MetadataFilterField[]>([]);
  readonly itemFilterFields = signal<MetadataFilterField[]>([]);
  /**
   * What each table is filtered by: the text searched in all its columns, and its column filters (#677).
   * Each table keeps its own, also when the tabs are switched.
   */
  readonly unitFilters = signal<MetadataFilter[]>([]);
  readonly itemFilters = signal<MetadataFilter[]>([]);
  private readonly searchTexts: Record<Tab, string> = { units: '', items: '' };
  /** How many rows each table shows of how many it has. */
  readonly counts = signal<Record<Tab, { shown: number; total: number }>>({
    units: { shown: 0, total: 0 },
    items: { shown: 0, total: 0 }
  });

  /** The keys of the texts with a count, by table: in the singular for one unit, item or result. */
  readonly countTexts = computed(() => {
    const texts = (tab: Tab) => {
      const { shown, total } = this.counts()[tab];
      return {
        count: `metadata.filter.count-${tab}${total === 1 ? '-one' : ''}`,
        download: `metadata.filter.download-filtered${shown === 1 ? '-one' : ''}`
      };
    };
    return { units: texts('units'), items: texts('items') };
  });

  /** The key of the unit a row belongs to; the row itself holds it as a link, which is no text to sort by. */
  private readonly unitKeys = new WeakMap<ColumnValues, string>();
  /** The text a field that holds HTML shows, by row and column, as it is read once. */
  private readonly shownTexts = new WeakMap<ColumnValues, Map<string, string>>();
  displayedColumns: string[] = [
    'key',
    'id',
    'variableId',
    'description'
  ];

  ngOnInit(): void {
    this.unitColumns = this.getTableUnitsColumnsDefinitions();
    this.itemColumns = this.getTableItemsColumnsDefinitions();
    const { units } = this.report();
    this.unitRows = this.createDataSource(this.getUnitRows(units), this.unitColumns, this.unitSort, 'units');
    this.itemRows = this.createDataSource(this.getItemRows(units), this.itemColumns, this.itemSort, 'items');
    this.unitFilterFields.set(this.filterFields('units', this.unitColumns, this.unitRows));
    this.itemFilterFields.set(this.filterFields('items', this.itemColumns, this.itemRows));
    this.countRows();
  }

  tabChanged(tabChangeEvent: MatTabChangeEvent): void {
    this.viewMode = tabChangeEvent.index === 1 ? 'items' : 'units';
  }

  applyFilter(tab: Tab, event: Event) {
    this.searchTexts[tab] = (event.target as HTMLInputElement).value.trim().toLowerCase();
    this.filterRows(tab);
  }

  setColumnFilters(tab: Tab, filters: MetadataFilter[]): void {
    this.filtersOf(tab).set(filters);
    this.filterRows(tab);
  }

  private rowsOf(tab: Tab): MatTableDataSource<ColumnValues> {
    return tab === 'units' ? this.unitRows : this.itemRows;
  }

  private filtersOf(tab: Tab): WritableSignal<MetadataFilter[]> {
    return tab === 'units' ? this.unitFilters : this.itemFilters;
  }

  /**
   * Has a table filter its rows anew. Its `filterPredicate` reads the text and the column filters of
   * the table itself; the `filter` of the data source only starts it. Material filters again on every
   * assignment, but skips the predicate while `filter` is empty -- so it is empty exactly when nothing
   * filters.
   */
  private filterRows(tab: Tab): void {
    this.rowsOf(tab).filter = this.searchTexts[tab] || this.filtersOf(tab)().length ? 'filtered' : '';
    this.countRows();
  }

  private countRows(): void {
    const count = (rows: MatTableDataSource<ColumnValues>) => ({
      shown: rows.filteredData.length, total: rows.data.length
    });
    this.counts.set({ units: count(this.unitRows), items: count(this.itemRows) });
  }

  private getItemRows(units: UnitMetadataReportDto[]): ColumnValues[] {
    const allUnits: ColumnValues[][] = [];
    units.forEach(unit => {
      const totalValues: ColumnValues[] = [];
      if (unit.metadata && unit.metadata.items) {
        unit.metadata.items.forEach((item, i: number) => {
          const activeProfile = item.profiles?.find(
            profile => isCurrentFromOrder(profile.order)
          );
          if (activeProfile && activeProfile.entries) {
            let values: ColumnValues = {};
            activeProfile.entries.forEach(entry => {
              values = this.setItemColumnValues(
                this.setColumnValues(values, entry),
                item,
                unit,
                i === 0
              );
            });
            totalValues.push(this.withUnitKey(values, unit));
          } else {
            totalValues.push(this.withUnitKey({
              id: item.id || TableViewComponent.noItemId,
              variableId: item.variableId,
              description: item.description
            }, unit));
          }
        });
      }
      allUnits.push(totalValues);
    });
    return allUnits.flat();
  }

  private setItemColumnValues(
    values: ColumnValues,
    item: ItemsMetadataValues,
    unit: UnitMetadataReportDto,
    addKey: boolean
  ): ColumnValues {
    this.displayedColumns.forEach(column => {
      if (column === 'key' && addKey) {
        this.withUnitKey(values, unit);
      } else {
        values[column] = item[column] ? item[column]?.toString() : '';
      }
    });
    return values;
  }

  // A cell belongs to the column of its field id: a name differs by language and need not be unique.
  private setColumnValues(
    values: ColumnValues,
    entry: MetadataValuesEntry
  ): ColumnValues {
    values[entry.id] = valueTextsIn(entry, this.language)
      .map(text => text.value || '')
      .join('<br>');
    return values;
  }

  private getUnitRows(units: UnitMetadataReportDto[]): ColumnValues[] {
    const totalValues: ColumnValues[] = [];
    units.forEach(unit => {
      const activeProfile =
        unit.metadata &&
        unit.metadata.profiles?.find(profile => isCurrentFromOrder(profile.order));
      if (activeProfile) {
        let values: ColumnValues = {};
        if (activeProfile.entries) {
          activeProfile.entries.forEach(entry => {
            values = this.setColumnValues(values, entry);
          });
        }
        totalValues.push(this.withUnitKey(values, unit));
      } else {
        totalValues.push(this.withUnitKey({}, unit));
      }
    });
    return totalValues;
  }

  /**
   * Gives a row the key of its unit: as the link its cell shows, and as plain text beside the row,
   * which is what the column is sorted by.
   */
  private withUnitKey(values: ColumnValues, unit: UnitMetadataReportDto): ColumnValues {
    values.key = `<a href=#/a/${this.workspaceId}/${unit.id}>${unit.key}</a>`;
    this.unitKeys.set(values, unit.key || '');
    return values;
  }

  /** What the item id column shows for an item without an id. */
  private static readonly noItemId = '–';

  /**
   * What a cell shows: the key of the unit rather than its link, a line per value rather than `<br>`,
   * and the text of a field that holds HTML rather than its markup. Only such a field is parsed, and
   * once per cell: the search reads every cell on every key typed. Any other text is no markup, even
   * where it holds a `<`.
   */
  private cellText(tab: Tab, row: ColumnValues, column: string): string {
    if (column === 'key') return this.unitKeys.get(row) ?? '';
    const value = row[column] ?? '';
    if (!this.fieldTypes[tab][column]?.html) return value.replace(/<br>/g, '\n');
    const shown = this.shownTexts.get(row) ?? new Map<string, string>();
    this.shownTexts.set(row, shown);
    if (!shown.has(column)) shown.set(column, shownText(value));
    return shown.get(column) ?? '';
  }

  /** The values a column filter sees in a cell: an item without an id has none, whatever its cell shows. */
  private filterValues(tab: Tab, row: ColumnValues, column: string): string[] {
    const values = cellValues(this.cellText(tab, row, column));
    return column === 'id' && values[0] === TableViewComponent.noItemId ? [] : values;
  }

  /**
   * The table's rows, filtered and sorted by what a cell shows rather than by what it holds:
   *
   * - The key is a link. Sorted by that, its address decided the order, and the rows moved away from
   *   the order by key they are loaded in (#1872). Filtered by that, every unit had "a" in `#/a/`, and
   *   any digit of its workspace or its own id (#2195).
   * - Only the columns of the table are searched: a row can hold values of fields its table does not show.
   * - A profile field can hold numbers, which arrive as text. Where a field holds nothing else, they
   *   are compared as numbers, so that 0.25 stays in front of 0.5. Decided for the column and not
   *   value by value: numbers and text mixed in one comparison give no order at all.
   */
  private static readonly plainNumber = /^\s*-?\d+(\.\d+)?\s*$/;

  private createDataSource(
    rows: ColumnValues[],
    columns: string[],
    sort: MatSort,
    tab: Tab
  ): MatTableDataSource<ColumnValues> {
    const dataSource = new TextSortTableDataSource(rows);
    dataSource.sort = sort;
    dataSource.filterPredicate = row => columns
      .map(column => this.cellText(tab, row, column))
      .join(' ')
      .toLowerCase()
      .includes(this.searchTexts[tab]) &&
      matchesFilters(column => this.filterValues(tab, row, column), this.filtersOf(tab)());
    const numberColumns = new Map<string, boolean>();
    const holdsNumbers = (column: string): boolean => {
      if (!numberColumns.has(column)) {
        numberColumns.set(column, !this.displayedColumns.includes(column) &&
          rows.every(row => !row[column] || TableViewComponent.plainNumber.test(row[column])));
      }
      return !!numberColumns.get(column);
    };
    dataSource.sortingDataAccessor = (row, column) => {
      const value = row[column] ?? '';
      if (column === 'key') return this.unitKeys.get(row) ?? '';
      // an empty field among numbers stays empty: as a number it would be 0
      return value && holdsNumbers(column) ? Number(value) : value;
    };
    return dataSource;
  }

  private getTableItemsColumnsDefinitions(): string[] {
    if (!this.metadataService.itemProfileColumns) return [];
    return [
      ...this.displayedColumns,
      ...this.fieldColumns('items', this.metadataService.itemProfileColumns.entries ?? [])
    ];
  }

  private getTableUnitsColumnsDefinitions(): string[] {
    if (!this.metadataService.unitProfileColumns) return [];
    const entries = this.metadataService.unitProfileColumns.flatMap(group => group.entries);
    return ['key', ...this.fieldColumns('units', entries)];
  }

  // The ids of the profile fields as columns, each with its name in the language of the interface.
  private fieldColumns(tab: Tab, entries: MDProfileEntry[]): string[] {
    return entries.map(entry => {
      this.fieldNames[entry.id] = textIn(entry.label, this.language);
      const kind = filterKind(entry.type, !!(entry.parameters as ProfileEntryParametersNumber | null)?.isPeriodSeconds);
      const answers = kind === 'boolean' ? entry.parameters as ProfileEntryParametersBoolean : null;
      this.fieldTypes[tab][entry.id] = {
        kind,
        html: kind === 'text' &&
          (entry.parameters as ProfileEntryParametersText | null)?.format?.toUpperCase() === 'HTML',
        // a profile without the names of yes and no offers nothing to choose rather than empty boxes
        options: answers ?
          [textIn(answers.trueLabel, this.language), textIn(answers.falseLabel, this.language)].filter(Boolean) :
          []
      };
      return entry.id;
    });
  }

  /**
   * The columns of a table for its column filters (#677): the fixed ones as text, a profile field by its
   * type. A vocabulary field offers the terms its column holds, a yes/no field the names of yes and no
   * and whatever else its cells show.
   */
  private filterFields(
    tab: Tab,
    columns: string[],
    rows: MatTableDataSource<ColumnValues>
  ): MetadataFilterField[] {
    return columns.map(column => {
      if (this.displayedColumns.includes(column)) {
        return {
          id: column, name: this.translateService.instant(`metadata.${column}`), kind: 'text', options: []
        };
      }
      const fieldType = this.fieldTypes[tab][column];
      const kind = fieldType?.kind ?? 'text';
      const inCells = distinctValues(rows.data.map(row => this.filterValues(tab, row, column)));
      let options: string[] = [];
      if (kind === 'vocabulary') options = inCells;
      // Where the profile does not name yes or no, or did not when a unit was saved, its cell shows
      // true or false. Those are offered after the names.
      if (kind === 'boolean') {
        const named = fieldType?.options ?? [];
        options = [...named, ...inCells.filter(value => !named.includes(value))];
      }
      return {
        id: column, name: this.fieldNames[column], kind, options
      };
    });
  }

  /**
   * The table as an Excel file: the rows it shows, filtered and sorted as they are, under the headers it
   * shows, in the language of the interface (#2181). The unit is its key rather than the link, and a
   * field with several values gets a line per value. With `all`, every row of the selected units,
   * whatever the table is filtered by (#677).
   */
  async downloadMetadata(all = false): Promise<void> {
    const forUnits = this.viewMode === 'units';
    const table = this.rowsOf(this.viewMode);
    const columns = forUnits ? this.unitColumns : this.itemColumns;
    const shown = all ? table.data : table.filteredData;
    const rows = table.sort ?
      table.sortData([...shown], table.sort) :
      shown;
    const file = await buildXlsxFile(
      this.translateService.instant(forUnits ? 'metadata.units' : 'metadata.items'),
      columns.map(column => ({
        header: this.displayedColumns.includes(column) ?
          this.translateService.instant(`metadata.${column}`) :
          this.fieldNames[column],
        key: column,
        width: 30
      })),
      rows.map(row => Object.fromEntries(columns.map(column => [column, this.cellText(this.viewMode, row, column)])))
    );
    const datePipe = new DatePipe(this.i18nService.fullLocale);
    const thisDate = datePipe.transform(new Date(), this.i18nService.fileDateFormat);
    const fileName = this.translateService.instant(
      forUnits ? 'metadata.unitMetadataReportFileName' : 'metadata.itemsMetadataReportFileName',
      { date: thisDate }
    );
    saveAs(file, `${fileName}.xlsx`);
  }
}
