import {
  Component, computed, input, signal
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { RouterLink } from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { ModuleService } from '../../../../services/module.service';
import { ModuleKind } from '../../../workspace/utils/module-usage.utils';
import { namesModule, workspaceModuleUsage } from '../../utils/workspace-module-usage.utils';

const KINDS: ModuleKind[] = ['editor', 'player', 'schemer'];

/**
 * Which versions of the editor, the player or the schemer the units of each workspace use, the workspaces under
 * their workspace group, and which of the versions are older than one installed or not installed at all -- the
 * module card of a workspace's overview, over the whole studio, with the workspace's id and its group's beside its
 * name. A workspace's name leads to its overview. The schemer is offered only where a unit names one.
 */
@Component({
  selector: 'studio-lite-admin-module-versions',
  templateUrl: './admin-module-versions.component.html',
  styleUrls: ['./admin-module-versions.component.scss'],
  imports: [MatButtonToggleGroup, MatButtonToggle, RouterLink, TranslateModule]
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

  /** the groups with the workspaces the filter lets through; a group left without any is left out */
  readonly shownGroups = computed(() => {
    const groups = this.usage()?.groups ?? [];
    const filter = this.filter().toLowerCase();
    if (!filter) return groups;
    return groups
      .map(group => ({
        ...group,
        workspaces: group.workspaces.filter(workspace => workspace.name.toLowerCase().includes(filter))
      }))
      .filter(group => group.workspaces.length > 0);
  });

  // workspace-overview.modules-outdated, workspace-overview.modules-outdated-one
  readonly summaryKey = computed(() => (
    `workspace-overview.modules-outdated${this.usage()?.outdated === 1 ? '-one' : ''}`
  ));

  constructor(private moduleService: ModuleService) {}

  selectKind(kind: ModuleKind): void {
    this.kindState.set(kind);
  }
}
