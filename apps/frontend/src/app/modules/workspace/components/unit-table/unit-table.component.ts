import {
  AfterViewInit, Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, ViewChild
} from '@angular/core';
import { MatSort, MatSortHeader, Sort } from '@angular/material/sort';
import {
  MatTableDataSource, MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef,
  MatHeaderRow, MatRowDef, MatRow
} from '@angular/material/table';
import { State, UnitInListDto, UnitLockDto } from '@studio-lite-lib/api-dto';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIcon } from '@angular/material/icon';
import { StatePipe } from '../../pipes/state.pipe';
import { HasNewCommentsPipe } from '../../pipes/has-new-comments.pipe';
import { UnitDropBoxTooltipPipe } from '../../pipes/unit-dropbox-tooltip.pipe';
import { UnitHeldByOtherPipe } from '../../pipes/unit-held-by-other.pipe';
import { UnitLockHolderPipe } from '../../pipes/unit-lock-holder.pipe';
import { ScrollIntoViewDirective } from '../../directives/scroll-into-view.directive';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';

/**
 * The unit list of a workspace as a sortable table, with what a row has to say at a glance: its
 * state, whether it carries unseen comments, where it went or came from in a drop box, and whether
 * someone else edits it (#2387).
 */
@Component({
  selector: 'studio-lite-unit-table',
  templateUrl: './unit-table.component.html',
  styleUrls: ['./unit-table.component.scss'],
  imports: [MatTable, MatSort, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatSortHeader,
    MatCellDef, MatCell, MatTooltip, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow,
    MatIcon, TranslateModule, HasNewCommentsPipe, StatePipe, UnitDropBoxTooltipPipe, UnitHeldByOtherPipe,
    UnitLockHolderPipe, ScrollIntoViewDirective]
})
export class UnitTableComponent implements AfterViewInit, OnChanges {
  @ViewChild(MatSort) sortTable!: MatSort;
  @ViewChild(MatSortHeader) sortHeader!: MatSortHeader;
  @Input() states!: State[];
  @Input() selectedUnitId!: number;
  @Input() unitList!: UnitInListDto[];
  @Input() filter!: string;
  @Input() hasSortHeader!: boolean;
  /** The locks of the workspace's units: a unit another session holds is marked. */
  @Input() locks: UnitLockDto[] = [];
  @Output() selectUnit: EventEmitter<number> = new EventEmitter<number>();
  @Output() sortChange: EventEmitter<{
    sortState: Sort,
    table: UnitTableComponent
  }> = new EventEmitter<{
    sortState: Sort,
    table: UnitTableComponent
  }>();

  dataSource!: MatTableDataSource<UnitInListDto>;
  displayedColumns: string[] = ['key', 'name'];
  private selectUnitSubject: Subject<number> = new Subject<number>();

  constructor() {
    this.selectUnitSubject.pipe(
      debounceTime(300)
    ).subscribe((id: number) => {
      this.selectUnit.emit(id);
    });
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.sortTable;
  }

  sort(sortHeader: MatSortHeader): void {
    this.sortTable.sort(sortHeader);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.dataSource) {
      this.initDataSource();
    }
    const inputKey = 'filter';
    if (changes[inputKey]) {
      this.dataSource.filter = this.filter.trim().toLowerCase();
    }
  }

  private initDataSource(): void {
    this.dataSource = new TextSortTableDataSource(this.unitList);
    this.dataSource
      .filterPredicate = (unitList, filter) => this.displayedColumns
        .some(column => (unitList[column as keyof UnitInListDto] as string)
          .toLowerCase()
          .includes(filter));
  }

  onUnitClick(id: number): void {
    this.selectUnitSubject.next(id);
  }

  onSortChange($event: Sort): void {
    if (this.hasSortHeader) {
      this.sortChange.emit({ sortState: $event, table: this });
    }
  }
}
