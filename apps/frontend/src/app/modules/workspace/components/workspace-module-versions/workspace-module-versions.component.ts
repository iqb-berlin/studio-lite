import {
  Component, computed, input, signal
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { ModuleKind, moduleUsage } from '../../utils/module-usage.utils';
import { WorkspaceUnitTableComponent } from '../workspace-unit-table/workspace-unit-table.component';

const KINDS: ModuleKind[] = ['editor', 'player', 'schemer'];

/**
 * Which versions of the editor, the player or the schemer the units of the workspace use, per unit group, and
 * which of them are older than one installed or not installed at all: the units still to be updated. A number
 * clicked lists its units, each a link to its properties, where its modules are changed. The schemer is left
 * out where units are not coded.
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

  readonly kinds = computed(() => KINDS.filter(kind => kind !== 'schemer' || this.workspaceService.codingShown()));
  readonly kind = computed(() => (this.kinds().includes(this.kindState()) ? this.kindState() : 'player'));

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
    private moduleService: ModuleService
  ) {}

  selectKind(kind: ModuleKind): void {
    this.kindState.set(kind);
  }
}
