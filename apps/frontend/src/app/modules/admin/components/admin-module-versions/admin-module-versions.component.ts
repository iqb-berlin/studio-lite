import {
  Component, computed, input, linkedSignal, signal
} from '@angular/core';
import { MatSort, MatSortHeader, Sort } from '@angular/material/sort';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { TranslateModule } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { ModuleService } from '../../../../services/module.service';
import { ModuleKind } from '../../../workspace/utils/module-usage.utils';
import { namesModule, workspaceModuleUsage } from '../../utils/workspace-module-usage.utils';
import { workspaceModulePage, WorkspaceModuleSort } from '../../utils/workspace-module-page.utils';

const KINDS: ModuleKind[] = ['editor', 'player', 'schemer'];

/**
 * Which versions of the editor, the player or the schemer the units of each workspace use, the workspaces under
 * their workspace group, and which of the versions are older than one installed or not installed at all -- the
 * module card of a workspace's overview, over the whole studio, with the workspace's id and its group's beside its
 * name. A workspace's name leads to its overview. The schemer is offered only where a unit names one. Every head
 * sorts the workspaces within their groups, and the paginator pages them (see `workspaceModulePage`).
 */
@Component({
  selector: 'studio-lite-admin-module-versions',
  templateUrl: './admin-module-versions.component.html',
  styleUrls: ['./admin-module-versions.component.scss'],
  imports: [MatButtonToggleGroup, MatButtonToggle, MatSort, MatSortHeader, MatPaginator, RouterLink, TranslateModule]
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

  readonly pageSizeOptions = [10, 25, 100];
  readonly pageSize = signal(10);
  /** by name until a head is clicked; another kind of module has other columns, and starts by name again */
  readonly sort = linkedSignal<ModuleKind, WorkspaceModuleSort>({
    source: this.kind,
    computation: () => ({ active: '', direction: '' })
  });

  /** back to the first page whenever what is shown or its order changes */
  readonly pageIndex = linkedSignal({
    source: () => [this.filter(), this.kind(), this.sort(), this.pageSize()],
    computation: () => 0
  });

  /** the groups and workspaces on the page, and how many workspaces there are on all pages */
  readonly page = computed(() => {
    const usage = this.usage();
    // a version's head is known to the sort by its key: by its place, the head of no module, kept from the kind
    // before, shared its id with the version that took its place
    const { active, direction } = this.sort();
    const sort = active.startsWith('v:') ? {
      active: `v:${usage?.columns.findIndex(column => column.key === active.slice(2)) ?? -1}`,
      direction
    } : { active, direction };
    return workspaceModulePage(usage?.groups ?? [], {
      filter: this.filter(), sort, pageIndex: this.pageIndex(), pageSize: this.pageSize()
    });
  });

  // workspace-overview.modules-outdated, workspace-overview.modules-outdated-one
  readonly summaryKey = computed(() => (
    `workspace-overview.modules-outdated${this.usage()?.outdated === 1 ? '-one' : ''}`
  ));

  constructor(private moduleService: ModuleService) {}

  selectKind(kind: ModuleKind): void {
    this.kindState.set(kind);
  }

  sortBy({ active, direction }: Sort): void {
    this.sort.set({ active, direction });
  }

  showPage({ pageIndex, pageSize }: PageEvent): void {
    this.pageSize.set(pageSize);
    this.pageIndex.set(pageIndex);
  }
}
