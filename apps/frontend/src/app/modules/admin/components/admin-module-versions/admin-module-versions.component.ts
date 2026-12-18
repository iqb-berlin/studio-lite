import {
  Component, computed, effect, input, signal, untracked, viewChild
} from '@angular/core';
import {
  MatCell, MatCellDef, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef,
  MatTable
} from '@angular/material/table';
import { MatSort, MatSortHeader } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { TranslateModule } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { ModuleService } from '../../../../services/module.service';
import { ModuleKind } from '../../../workspace/utils/module-usage.utils';
import {
  namesModule, WorkspaceModuleCounts, workspaceModuleUsage
} from '../../utils/workspace-module-usage.utils';
import { TextSortTableDataSource } from '../../../../models/text-sort-table-data-source.class';

const KINDS: ModuleKind[] = ['editor', 'player', 'schemer'];
const FIXED_COLUMNS = ['id', 'name', 'groupId'];
/** a version's column is known by its key, not by its place: the column of no module stays when the kind changes */
const VERSION_COLUMN = 'v:';

/**
 * Which versions of the editor, the player or the schemer the units of each workspace use, and which of the
 * versions are older than one installed or not installed at all -- the module card of a workspace's overview, over
 * the whole studio, with the workspace's id and its group's beside its name. A workspace's name leads to its
 * overview. The schemer is offered only where a unit names one. Every head sorts, the paginator pages, and many
 * versions widen the table, which then scrolls sideways.
 */
@Component({
  selector: 'studio-lite-admin-module-versions',
  templateUrl: './admin-module-versions.component.html',
  styleUrls: ['./admin-module-versions.component.scss'],
  imports: [
    MatButtonToggleGroup, MatButtonToggle, MatTable, MatColumnDef, MatHeaderCell, MatHeaderCellDef, MatCell,
    MatCellDef, MatHeaderRow, MatHeaderRowDef, MatRow, MatRowDef, MatSort, MatSortHeader, MatPaginator, RouterLink,
    TranslateModule
  ]
})
export class AdminModuleVersionsComponent {
  /** the workspace report: per workspace, its units per module */
  readonly report = input.required<WorkspaceReportDto[]>();
  /** shows only the workspaces whose name contains it, case ignored; the summary still counts all units */
  readonly filter = input('');
  private readonly kindState = signal<ModuleKind>('player');

  readonly kinds = computed(() => KINDS.filter(kind => kind !== 'schemer' || namesModule(this.report(), kind)));

  readonly kind = computed(() => (this.kinds().includes(this.kindState()) ? this.kindState() : 'player'));

  readonly usage = computed(() => {
    // the lists of installed modules are plain fields; this tells when a load has replaced them
    this.moduleService.listVersion();
    if (!this.moduleService.listLoaded()) return null;
    const installed = {
      editor: this.moduleService.editors, player: this.moduleService.players, schemer: this.moduleService.schemers
    }[this.kind()];
    return workspaceModuleUsage(this.report(), this.kind(), installed);
  });

  readonly versionColumn = VERSION_COLUMN;

  readonly displayedColumns = computed(() => [
    ...FIXED_COLUMNS,
    ...(this.usage()?.columns ?? []).map(column => VERSION_COLUMN + column.key)
  ]);

  // workspace-overview.modules-outdated, workspace-overview.modules-outdated-one
  readonly summaryKey = computed(() => (
    `workspace-overview.modules-outdated${this.usage()?.outdated === 1 ? '-one' : ''}`
  ));

  readonly pageSizeOptions = [10, 25, 100];

  readonly dataSource = new TextSortTableDataSource<WorkspaceModuleCounts>([]);

  private readonly sort = viewChild(MatSort);
  private readonly paginator = viewChild(MatPaginator);

  constructor(private moduleService: ModuleService) {
    this.dataSource.filterPredicate = (workspace, filter) => workspace.name.toLowerCase().includes(filter);
    this.dataSource.sortingDataAccessor = (workspace, column) => {
      if (!column.startsWith(VERSION_COLUMN)) return workspace[column as 'id' | 'name' | 'groupId'];
      const key = column.slice(VERSION_COLUMN.length);
      const place = this.usage()?.columns.findIndex(version => version.key === key) ?? -1;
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
      this.dataSource.data = this.usage()?.workspaces ?? [];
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
}
