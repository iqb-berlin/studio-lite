import {
  Component, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild
} from '@angular/core';
import {

  MatTable, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCellDef, MatCell, MatHeaderRowDef, MatHeaderRow,
  MatRowDef, MatRow
} from '@angular/material/table';
import { SelectionModel } from '@angular/cdk/collections';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import {
  filter, Subject, Subscription, switchMap, takeUntil
} from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { saveAs } from 'file-saver-es';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatAnchor, MatButton, MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { DatePipe } from '@angular/common';
import { BytesPipe } from '@studio-lite-lib/iqb-components';
import { BackendService } from '../../services/backend.service';
import { FlattenedVeronaModuleClass, VeronaModuleClass } from '../../../../models/verona-module.class';
import { IsAllSelectedPipe } from '../../../../pipes/is-all-selected.pipe';
import { HasSelectionValuePipe } from '../../../../pipes/has-selection-value.pipe';
import { IsSelectedPipe } from '../../../../pipes/is-selected.pipe';
import { I18nService } from '../../../../services/i18n.service';
import { ModuleSelectionChange } from '../../models/module-selection-change.interface';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import {
  ModuleHelpChange, ModuleHelpDialogComponent, ModuleHelpDialogData
} from '../module-help-dialog/module-help-dialog.component';

/**
 * The installed modules as a table: name, version, size and date, with a download link per module,
 * whether it has a help, which can be changed there, and a selection for deleting them. Used for both
 * the editors/players/schemers and the widgets.
 */
@Component({
  selector: 'studio-lite-verona-modules-table',
  templateUrl: './verona-modules-table.component.html',
  styleUrls: ['./verona-modules-table.component.scss'],

  imports: [
    MatButton, MatTable, MatSort, MatColumnDef, MatHeaderCellDef, MatHeaderCell, MatCheckbox, MatCellDef, MatCell,
    MatSortHeader, MatAnchor, MatTooltip, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, DatePipe, BytesPipe,
    TranslateModule, IsSelectedPipe, IsAllSelectedPipe, HasSelectionValuePipe, MatIcon, MatIconButton
  ]
})
export class VeronaModulesTableComponent implements OnInit, OnDestroy {
  @Input() type!: string;
  @Input()
  set modules(value: { [key: string]: VeronaModuleClass }) {
    this.objectsDatasource = new TextSortTableDataSource(
      VeronaModulesTableComponent.getFlattenedVeronaModuleClasses(Object.keys(value).map(m => value[m]))
    );
    setTimeout(() => {
      this.objectsDatasource.sort = this.sort;
      this.tableSelectionCheckboxes.clear();
    });
  }

  @Output() selectionChanged = new EventEmitter<ModuleSelectionChange>();
  // the address of a module's help was changed: the list of modules is to be loaded again (#2526)
  @Output() helpUrlChanged = new EventEmitter<void>();
  @ViewChild(MatSort) sort = new MatSort();

  objectsDatasource = new TextSortTableDataSource<FlattenedVeronaModuleClass>();
  tableSelectionCheckboxes = new SelectionModel<FlattenedVeronaModuleClass>(true, []);
  displayedColumns = ['selectCheckbox', 'name', 'id', 'model', 'version',
    'veronaVersion', 'fileDateTime', 'filesize', 'help'];

  private selectionChangedSubscription: Subscription | undefined;
  private ngUnsubscribe = new Subject<void>();

  constructor(
    private backendService: BackendService,
    private dialog: MatDialog,
    public i18nService: I18nService
  ) {}

  ngOnInit(): void {
    this.selectionChangedSubscription = this.tableSelectionCheckboxes.changed
      .subscribe(() => {
        this.selectionChanged.emit({
          type: this.type,
          selectedModules: VeronaModulesTableComponent.toVeronaModuleClasses(this.tableSelectionCheckboxes.selected)
        });
      });
  }

  private isAllSelected(): boolean {
    const numSelected = this.tableSelectionCheckboxes.selected.length;
    const numRows = this.objectsDatasource ? this.objectsDatasource.data.length : 0;
    return IsAllSelectedPipe.isAllSelected(numSelected, numRows);
  }

  masterToggleSelection(): void {
    this.isAllSelected() || !this.objectsDatasource ?
      this.tableSelectionCheckboxes.clear() :
      this.objectsDatasource.data.forEach(row => this.tableSelectionCheckboxes.select(row));
  }

  private static getFlattenedVeronaModuleClasses(
    veronaModuleClasses: VeronaModuleClass[]): FlattenedVeronaModuleClass[] {
    return veronaModuleClasses
      .map(({ metadata, ...rest }) => ({ ...rest, ...metadata }));
  }

  private static toVeronaModuleClasses(modules: FlattenedVeronaModuleClass[]): VeronaModuleClass[] {
    return modules.map(module => {
      const {
        key, sortKey, fileSize, fileDateTime, helpUrl, html, ...rest
      } = module;
      return new VeronaModuleClass({
        key, sortKey, fileSize, fileDateTime, helpUrl, metadata: { ...rest }
      });
    });
  }

  downloadModule(key: string, id: string, version: string) {
    this.backendService.downloadModule(key)
      .subscribe(b => {
        saveAs(b, `${id}-${version}.html`);
      });
  }

  /** Asks for the address of the module's help and stores it; an emptied field removes it (#2526). */
  editHelpUrl(module: FlattenedVeronaModuleClass): void {
    this.dialog
      .open<ModuleHelpDialogComponent, ModuleHelpDialogData, ModuleHelpChange[] | false>(ModuleHelpDialogComponent, {
        data: {
          modules: [{
            key: module.key, name: module.name, version: module.version, helpUrl: module.helpUrl
          }]
        }
      })
      .afterClosed()
      .pipe(
        filter((changes): changes is ModuleHelpChange[] => Array.isArray(changes) && changes.length > 0),
        switchMap(changes => this.backendService.setModuleHelpUrls(changes)),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(saved => {
        if (saved) this.helpUrlChanged.emit();
      });
  }

  ngOnDestroy(): void {
    if (this.selectionChangedSubscription) {
      this.selectionChangedSubscription.unsubscribe();
    }
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
