import {
  booleanAttribute, Component, EventEmitter, Input, OnChanges, OnDestroy, Output, signal, SimpleChanges, ViewChild
} from '@angular/core';
import {

  MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow,
  MatRowDef, MatRow
} from '@angular/material/table';
import { UnitInListDto, UnitLockDto } from '@studio-lite-lib/api-dto';
import { SelectionModel } from '@angular/cdk/collections';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { Subscription } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatTooltip } from '@angular/material/tooltip';

import { HttpParams } from '@angular/common/http';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { IsSelectedPipe } from '../../../../pipes/is-selected.pipe';
import { SelectionScopeStatePipe } from '../../../../pipes/selection-scope-state.pipe';
import {
  deselectHidden, Selectable, SelectionScope, toggleAllInScope
} from '../../../../utils/selection-scope.utils';
import { IncludePipe } from '../../../../pipes/include.pipe';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { ScrollIntoViewDirective } from '../../directives/scroll-into-view.directive';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { UnitHeldByOtherPipe } from '../../../../pipes/unit-held-by-other.pipe';
import { UnitLockHolderPipe } from '../../../../pipes/unit-lock-holder.pipe';
import { sameUnits } from '../../utils/unit-ids.utils';

const anyUnit: Selectable<UnitInListDto> = () => true;

/**
 * A tickable list of units, used wherever a selection has to be made outside the workspace itself --
 * putting units into a review, into a group, into an export. Given the locks, a unit another session
 * edits is marked and cannot be selected (#2387).
 */
@Component({
  selector: 'studio-lite-select-unit-list',
  templateUrl: './select-unit-list.component.html',
  styleUrls: ['select-unit-list.component.scss'],

  imports: [
    SearchFilterComponent, MatTable, MatSort, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCheckbox, MatCellDef,
    MatCell, MatSortHeader, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatSlideToggle, MatTooltip,
    IncludePipe, IsSelectedPipe, SelectionScopeStatePipe, TranslateModule, ScrollIntoViewDirective,
    UnitHeldByOtherPipe, UnitLockHolderPipe
  ]
})
export class SelectUnitListComponent implements OnChanges, OnDestroy {
  private static readonly allColumns = ['selectCheckbox', 'key', 'name', 'groupName'];
  objectsDatasource = new TextSortTableDataSource<UnitInListDto>();
  displayedColumns = SelectUnitListComponent.allColumns;
  tableSelectionCheckboxes = new SelectionModel <UnitInListDto>(true, []);
  // What the header checkbox acts on (#433). It keeps its setting while the list is shown, also when
  // the group management or the review admin swaps the selection.
  readonly selectionScope = signal<SelectionScope>('all');
  // Set again on every data source the list loads: the copy dialog loads another workspace's units
  // while the search field keeps its term (#2139).
  private readonly searchTerm = signal('');
  // Whether only the units chosen are shown, and which those are: the units chosen when it was switched on
  // or the selection set from outside. A unit unticked meanwhile stays, so that a slip can be undone.
  readonly selectedOnly = signal(false);
  private readonly shownUnits = signal<ReadonlySet<number>>(new Set());
  // The units chosen that the list does not hold yet, ticked once it does: a group or review chosen as the tab opens
  // may be there before the units, and so may a unit that joined the group. Told with those ticked, as the group or
  // review would lose them with the next one saved.
  private pendingUnitIds: number[] = [];
  disabledUnits: number[] = [];
  // The units that cannot be selected: those named in `disabled` and those another session edits.
  unselectableUnits: number[] = [];
  // A new function whenever `unselectableUnits` changes, so that the header checkbox is worked out anew.
  selectable: Selectable<UnitInListDto> = anyUnit;
  selectionChangedSubscription: Subscription | null = null;

  @Input() filter!: number[];
  @Input() initialSelection!: number[];
  /** Ticks all units once the list is loaded, instead of an initial selection. */
  @Input({ alias: 'initially-all', transform: booleanAttribute }) initiallyAll = false;
  /**
   * The units of the workspace open, for a list that stays while they change, by an import or a refresh: it takes
   * them over then, with what is chosen. Without them, the list keeps the units it was loaded with.
   */
  @Input({ alias: 'current-units' }) currentUnits: UnitInListDto[] | null = null;
  private loaded = false;
  // the units of the workspace come anew while the list still loads its own: they are the newer ones
  private newerUnits: UnitInListDto[] | null = null;
  @Input() selectedUnitId!: number;
  @Input() queryParams!: HttpParams;
  @Input() workspace!: number;
  // Disables every checkbox, for as long as the selection is about to be set from outside;
  // `disabled` instead names single units that can never be selected.
  @Input() locked = false;
  /** The locks of the workspace's units, where a unit another session edits must not be selected. */
  @Input() locks: UnitLockDto[] = [];

  /**
   * Offers to show only the units chosen, where a list holds what a review or a group contains: chosen
   * from outside, it starts that way as soon as there are some.
   */
  @Input({ alias: 'offer-selected-only', transform: booleanAttribute }) offerSelectedOnly = false;

  // Leaves out the group alone. A list of its own here lost the name when it got a column (#2014).
  @Input('show-groups')
  set showGroups(value: boolean) {
    this.displayedColumns = SelectUnitListComponent.allColumns.filter(column => value || column !== 'groupName');
  }

  updateUnitList(value: number) {
    this.tableSelectionCheckboxes.clear();
    this.loaded = false;
    this.newerUnits = null;
    this.backendService.getUnitList(value, this.queryParams)
      .subscribe(units => {
        this.loaded = true;
        this.setObjectsDatasource(this.newerUnits ?? units);
        this.objectsDatasource.data.forEach(row => {
          if (row.id === this.selectedUnitId && this.selectable(row)) this.tableSelectionCheckboxes.select(row);
        });
        if (this.pendingUnitIds.length) this.selectedUnitIds = this.pendingUnitIds;
        this.setInitialSelection();
      });
  }

  private setObjectsDatasource(units: UnitInListDto[]): void {
    if (this.filter && this.filter.length) {
      this.objectsDatasource = new TextSortTableDataSource(
        units
          .filter(unit => this.filter.indexOf(unit.id) > -1)
      );
    } else {
      this.objectsDatasource = new TextSortTableDataSource(units);
    }
    this.objectsDatasource
      .filterPredicate = (unitList: UnitInListDto, filter) => (
        !this.selectedOnly() || this.shownUnits().has(unitList.id)
      ) && ['key', 'name', 'groupName']
        .some(column => (unitList[column as keyof UnitInListDto] as string || '')
          .toLowerCase()
          .includes(filter.trim())
        );
    this.applyFilter();

    this.objectsDatasource.sort = this.sort;
  }

  /** Shows other units and keeps what is chosen; where all were, and were to be from the start, all are again. */
  private takeOver(units: UnitInListDto[]): void {
    const ticked = this.selectedUnitIds;
    const all = this.initiallyAll && ticked.length === this.objectsDatasource.data.length;
    const chosen = [...ticked, ...this.pendingUnitIds];
    this.setObjectsDatasource(units);
    this.tick(all ? units.map(unit => unit.id) : chosen);
    // what is still missing is gone
    this.pendingUnitIds = [];
    if (!sameUnits(ticked, this.selectedUnitIds)) this.selectionChanged.emit(this.selectedUnitIds);
  }

  private setInitialSelection(): void {
    if (this.initiallyAll) {
      this.selectedUnitIds = this.objectsDatasource.data.map(unit => unit.id);
      this.selectionChanged.emit(this.selectedUnitIds);
    } else if (this.initialSelection && this.initialSelection.length) {
      this.selectedUnitIds = this.initialSelection;
      // not awaited: the list offers no such unit
      this.pendingUnitIds = [];
      this.selectionChanged.emit(this.selectedUnitIds);
    }
  }

  multipleSelection = true;
  @Input('multiple')
  set multiple(value: boolean) {
    this.multipleSelection = value;
    this.tableSelectionCheckboxes = new SelectionModel <UnitInListDto>(value, []);
  }

  @Input('disabled')
  set disabled(value: number[]) {
    this.disabledUnits = value;
    this.setUnselectableUnits();
  }

  /** Notes which units cannot be selected now, and deselects them. */
  private setUnselectableUnits(): void {
    const unselectable = [
      ...this.disabledUnits,
      ...this.locks.filter(lock => !lock.ownSession).map(lock => lock.unitId)
    ];
    this.unselectableUnits = unselectable;
    this.selectable = row => !unselectable.includes(row.id);
    this.tableSelectionCheckboxes.deselect(
      ...this.tableSelectionCheckboxes.selected.filter(row => unselectable.includes(row.id))
    );
  }

  @Output() selectionChanged = new EventEmitter<number[]>();

  get selectionCount(): number {
    return this.tableSelectionCheckboxes.selected.length;
  }

  get selectedUnitIds(): number[] {
    return this.tableSelectionCheckboxes.selected.map(ud => ud.id);
  }

  // TODO move to ngChanges
  @Input('selectedUnitIds')
  set selectedUnitIds(newUnits: number[]) {
    // A review hands every tick back as its selection: only another selection starts the list anew.
    if (this.offerSelectedOnly && !sameUnits(newUnits, [...this.selectedUnitIds, ...this.pendingUnitIds])) {
      this.showSelectedOnly(newUnits.length > 0, newUnits);
    }
    this.tick(newUnits);
  }

  /** Chooses the units given without starting the list anew: what it shows stays, with these among it. */
  tick(newUnits: number[]): void {
    if (this.selectionChangedSubscription) this.selectionChangedSubscription.unsubscribe();
    this.tableSelectionCheckboxes.clear();
    this.objectsDatasource.data.forEach(row => {
      if (newUnits.includes(row.id) && this.selectable(row)) this.tableSelectionCheckboxes.select(row);
    });
    this.selectionChangedSubscription = this.tableSelectionCheckboxes.changed.subscribe(() => {
      this.selectionChanged.emit([...this.selectedUnitIds, ...this.pendingUnitIds]);
    });
    const listed = new Set(this.objectsDatasource.data.map(row => row.id));
    this.pendingUnitIds = newUnits.filter(id => !listed.has(id));
    if (this.selectedOnly() && newUnits.some(id => !this.shownUnits().has(id))) {
      this.showSelectedOnly(true, [...this.shownUnits(), ...newUnits]);
    }
  }

  get selectedUnitKey(): string {
    const selectedUnits = this.tableSelectionCheckboxes.selected;
    if (selectedUnits.length > 0) return selectedUnits[0].key;
    return '';
  }

  get selectedUnitName(): string {
    const selectedUnits = this.tableSelectionCheckboxes.selected;
    if (selectedUnits.length > 0 && selectedUnits[0].name) return selectedUnits[0].name;
    return '';
  }

  @ViewChild(MatSort) sort = new MatSort();

  constructor(private backendService: WorkspaceBackendService) {
    this.selectionChangedSubscription = this.tableSelectionCheckboxes.changed
      .subscribe(() => this.selectionChanged.emit(this.selectedUnitIds));
  }

  filterUnits(term: string): void {
    this.searchTerm.set(term.trim().toLowerCase());
    this.applyFilter();
  }

  /** Shows only the units given, or all again. */
  showSelectedOnly(on: boolean, units = this.selectedUnitIds): void {
    this.selectedOnly.set(on);
    this.shownUnits.set(new Set(units));
    this.applyFilter();
  }

  private applyFilter(): void {
    // Material asks no predicate while the filter is empty: a blank one keeps asking it while only the units
    // chosen are shown.
    this.objectsDatasource.filter = this.searchTerm() || (this.selectedOnly() ? ' ' : '');
  }

  masterToggle(): void {
    toggleAllInScope(this.tableSelectionCheckboxes, this.objectsDatasource, this.selectionScope(), this.selectable);
  }

  deselectHidden(): void {
    deselectHidden(this.tableSelectionCheckboxes, this.objectsDatasource);
  }

  ngOnDestroy(): void {
    if (this.selectionChangedSubscription) this.selectionChangedSubscription.unsubscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const { workspace, locks, currentUnits } = changes;
    if (locks) this.setUnselectableUnits();
    if (workspace && workspace.currentValue) this.updateUnitList(workspace.currentValue);
    if (!currentUnits || !this.currentUnits) return;
    if (this.loaded) {
      this.takeOver(this.currentUnits);
    } else if (!currentUnits.firstChange) {
      this.newerUnits = this.currentUnits;
    }
  }
}
