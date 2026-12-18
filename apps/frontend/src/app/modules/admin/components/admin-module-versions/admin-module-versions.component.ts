import {
  Component, computed, effect, input, OnDestroy, signal, untracked, viewChild
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  finalize, forkJoin, Subject, takeUntil
} from 'rxjs';
import {
  MatCell, MatCellDef, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef,
  MatTable
} from '@angular/material/table';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { ModuleService } from '../../../../services/module.service';
import { ModuleKind } from '../../../workspace/utils/module-usage.utils';
import {
  namesModule, WorkspaceModuleCounts, workspaceModuleUsage
} from '../../utils/workspace-module-usage.utils';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';
import { AppService } from '../../../../services/app.service';
import { OrderedHiddenRoutesPipe } from '../../../../pipes/ordered-hidden-routes.pipe';
import {
  FAILED_UNIT_LIST, WorkspaceBackendService
} from '../../../workspace/services/workspace-backend.service';
import {
  WorkspaceUnitListComponent, WorkspaceUnitListData
} from '../../../workspace/components/workspace-unit-list/workspace-unit-list.component';
import { columnUnits } from '../../utils/workspace-column-units.utils';

const KINDS: ModuleKind[] = ['editor', 'player', 'schemer'];
const FIXED_COLUMNS = ['id', 'name', 'groupId', 'hiddenRoutes'];
/** a version's column is known by its key, not by its place: the column of no module stays when the kind changes */
const VERSION_COLUMN = 'v:';

/**
 * Which versions of the editor, the player or the schemer the units of each workspace use, and which of the
 * versions are older than one installed or not installed at all -- the module card of a workspace's overview, over
 * the whole studio, with the workspace's id and its group's beside its name. A workspace's id leads to its
 * overview, a number clicked lists its units, as the overview does, each a link to its properties. The schemer is
 * offered only where a unit names one. Every head sorts, the paginator pages, and many versions widen the table,
 * which then scrolls sideways.
 */
@Component({
  selector: 'studio-lite-admin-module-versions',
  templateUrl: './admin-module-versions.component.html',
  styleUrls: ['./admin-module-versions.component.scss'],
  imports: [
    MatButtonToggleGroup, MatButtonToggle, MatTable, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatCell,
    MatCellDef, MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef, MatSort, MatSortHeader, MatPaginator, RouterLink,
    TranslateModule, OrderedHiddenRoutesPipe
  ]
})
export class AdminModuleVersionsComponent implements OnDestroy {
  /** the workspace report: per workspace, its units per module */
  readonly report = input.required<WorkspaceReportDto[]>();
  /** shows only the workspaces whose name, id or group id contains it, case ignored; the summary counts all units */
  readonly filter = input('');
  private readonly kindState = signal<ModuleKind>('player');

  readonly kinds = computed(() => KINDS.filter(kind => kind !== 'schemer' || namesModule(this.report(), kind)));

  readonly kind = computed(() => (this.kinds().includes(this.kindState()) ? this.kindState() : 'player'));

  /** whether the installed modules are known: without them the workspaces are listed without the versions */
  readonly modulesKnown = computed(() => this.moduleService.listLoaded());

  readonly usage = computed(() => {
    // the lists of installed modules are plain fields; this tells when a load has replaced them
    this.moduleService.listVersion();
    const installed = this.modulesKnown() ? {
      editor: this.moduleService.editors, player: this.moduleService.players, schemer: this.moduleService.schemers
    }[this.kind()] : null;
    return workspaceModuleUsage(this.report(), this.kind(), installed);
  });

  readonly versionColumn = VERSION_COLUMN;

  readonly displayedColumns = computed(() => [
    ...FIXED_COLUMNS,
    ...this.usage().columns.map(column => VERSION_COLUMN + column.key)
  ]);

  // workspace-overview.modules-outdated, workspace-overview.modules-outdated-one
  readonly summaryKey = computed(() => (
    `workspace-overview.modules-outdated${this.usage().outdated === 1 ? '-one' : ''}`
  ));

  readonly pageSizeOptions = [10, 25, 100];

  readonly dataSource = new TextSortTableDataSource<WorkspaceModuleCounts>([]);

  private readonly sort = viewChild(MatSort);
  private readonly paginator = viewChild(MatPaginator);
  private ngUnsubscribe = new Subject<void>();

  constructor(
    private moduleService: ModuleService,
    private workspaceBackendService: WorkspaceBackendService,
    private appService: AppService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private translateService: TranslateService
  ) {
    // as the former table of the workspaces searched: by its name, its id or its group's id
    this.dataSource.filterPredicate = (workspace, filter) => [workspace.name, workspace.id, workspace.groupId]
      .some(value => String(value).toLowerCase().includes(filter));
    this.dataSource.sortingDataAccessor = (workspace, column) => {
      if (!column.startsWith(VERSION_COLUMN)) return workspace[column as 'id' | 'name' | 'groupId'];
      const key = column.slice(VERSION_COLUMN.length);
      const place = this.usage().columns.findIndex(version => version.key === key);
      return place < 0 ? 0 : workspace.counts[place];
    };
    // the table stands inside @if: its sort and paginator come with it
    effect(() => {
      this.dataSource.sort = this.sort() ?? null;
      this.dataSource.paginator = this.paginator() ?? null;
    });
    // other rows -- another kind of module, another filter -- start on the first page; the data source alone only
    // moves back to the last page left
    effect(() => {
      this.dataSource.data = this.usage().workspaces;
      untracked(() => this.toFirstPage());
    });
    effect(() => {
      this.dataSource.filter = this.filter().toLowerCase();
      untracked(() => this.toFirstPage());
    });
  }

  /** where the rows change or their order does */
  toFirstPage(): void {
    this.paginator()?.firstPage();
  }

  selectKind(kind: ModuleKind): void {
    this.kindState.set(kind);
  }

  /**
   * Lists the units behind a number in the dialog of the overview. The report counts modules, not units: the units
   * of the workspace and their modules are asked for now, as its overview asks for them.
   */
  showUnits(workspace: WorkspaceModuleCounts, place: number): void {
    const column = this.usage().columns[place];
    if (!column) return;
    const kind = this.kind();
    const installed = {
      editor: this.moduleService.editors, player: this.moduleService.players, schemer: this.moduleService.schemers
    }[kind];
    this.appService.dataLoading = true;
    forkJoin([
      this.workspaceBackendService.getUnitList(workspace.id),
      this.workspaceBackendService.getUnitOverview(workspace.id)
    ])
      .pipe(
        takeUntil(this.ngUnsubscribe),
        finalize(() => { this.appService.dataLoading = false; })
      )
      .subscribe(([units, overview]) => {
        if (units === FAILED_UNIT_LIST || !overview) {
          this.snackBar.open(
            this.translateService.instant('admin.workspace-units-failed'),
            this.translateService.instant('error'),
            { duration: 3000 }
          );
          return;
        }
        const found = columnUnits(units, overview, kind, installed, column.key);
        this.dialog.open<WorkspaceUnitListComponent, WorkspaceUnitListData>(WorkspaceUnitListComponent, {
          data: {
            title: this.translateService.instant('workspace-overview.module-units', {
              kind: this.translateService.instant(`workspace-overview.module-kind.${kind}`),
              module: column.label || this.translateService.instant('workspace-overview.no-module'),
              group: workspace.name,
              count: found.length
            }),
            units: found,
            workspaceId: workspace.id
          }
        });
      });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
