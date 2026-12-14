import {
  Component, computed, input, signal
} from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatDialog } from '@angular/material/dialog';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { asksForModule, ModuleKind, moduleUsage } from '../../utils/module-usage.utils';
import { WorkspaceUnitTableComponent } from '../workspace-unit-table/workspace-unit-table.component';
import { WorkspaceUnitListComponent } from '../workspace-unit-list/workspace-unit-list.component';
import { UnitTableCell } from '../../models/unit-table.interface';

const KINDS: ModuleKind[] = ['editor', 'player', 'schemer'];

/**
 * Which versions of the editor, the player or the schemer the units of the workspace use, per unit group, and
 * which of them are older than one installed or not installed at all: the units still to be updated. A number
 * clicked lists its units in a dialog, each a link to its properties, where its modules are changed. The schemer
 * is offered only where units are coded and one of them names or needs a schemer, the editor only where its tab
 * is shown: the unit check asks for them only there.
 */
@Component({
  selector: 'studio-lite-workspace-module-versions',
  templateUrl: './workspace-module-versions.component.html',
  styleUrls: ['./workspace-module-versions.component.scss'],
  imports: [
    MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatButtonToggleGroup, MatButtonToggle,
    WorkspaceUnitTableComponent, TranslateModule
  ]
})
export class WorkspaceModuleVersionsComponent {
  /** the modules of each unit, as the overview asks for them; null until they are known */
  readonly overview = input<UnitOverviewDto[] | null>(null);
  private readonly kindState = signal<ModuleKind>('player');

  // Offered without a unit, a kind showed none, and the card went, the toggle to choose another kind with it.
  readonly kinds = computed(() => KINDS.filter(kind => {
    if (kind === 'editor') return !this.workspaceService.hiddenRoutes().includes('editor');
    if (kind === 'schemer') {
      return this.workspaceService.codingShown() && !!this.overview()?.some(unit => asksForModule(unit, kind));
    }
    return true;
  }));

  readonly kind = computed(() => (this.kinds().includes(this.kindState()) ? this.kindState() : 'player'));

  // workspace-overview.modules-outdated, workspace-overview.modules-outdated-one
  readonly summaryKey = computed(() => (
    `workspace-overview.modules-outdated${this.usage()?.outdated === 1 ? '-one' : ''}`
  ));

  readonly usage = computed(() => {
    const overview = this.overview();
    // the lists of installed modules are plain fields; this tells when a load has replaced them
    this.moduleService.listVersion();
    if (!overview || !this.moduleService.listLoaded()) return null;
    const installed = {
      editor: this.moduleService.editors, player: this.moduleService.players, schemer: this.moduleService.schemers
    }[this.kind()];
    return moduleUsage(this.workspaceService.units(), overview, this.kind(), installed);
  });

  constructor(
    private workspaceService: WorkspaceService,
    private moduleService: ModuleService,
    private dialog: MatDialog,
    private translateService: TranslateService
  ) {}

  selectKind(kind: ModuleKind): void {
    this.kindState.set(kind);
  }

  /** Lists the units behind a number, under the module version and the unit group it stands for. */
  showUnits({ group, column, units }: UnitTableCell): void {
    const version = this.usage()?.columns[column];
    this.dialog.open(WorkspaceUnitListComponent, {
      data: {
        title: this.translateService.instant('workspace-overview.module-units', {
          kind: this.translateService.instant(`workspace-overview.module-kind.${this.kind()}`),
          module: version?.label || this.translateService.instant('workspace-overview.no-module'),
          group: group || this.translateService.instant('workspace-overview.no-unit-group'),
          count: units.length
        }),
        units
      }
    });
  }
}
