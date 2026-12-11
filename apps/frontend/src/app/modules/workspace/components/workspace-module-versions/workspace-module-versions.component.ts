import {
  Component, computed, OnDestroy, signal
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  filter, Subject, switchMap, takeUntil
} from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { UnitModulesDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { ModuleService } from '../../../../services/module.service';
import { ModuleKind, moduleUsage } from '../../utils/module-usage.utils';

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
    MatCard, MatCardHeader, MatCardTitle, MatCardContent, MatButtonToggleGroup, MatButtonToggle, RouterLink,
    TranslateModule
  ]
})
export class WorkspaceModuleVersionsComponent implements OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  // the modules of each unit, asked for again whenever the unit list changes; null until they are known
  private readonly modulesState = signal<UnitModulesDto[] | null>(null);
  private readonly kindState = signal<ModuleKind>('player');
  private readonly selectedCellState = signal<{ group: string; column: string } | null>(null);

  readonly kinds = computed(() => KINDS.filter(kind => kind !== 'schemer' || this.workspaceService.codingShown()));
  readonly kind = computed(() => (this.kinds().includes(this.kindState()) ? this.kindState() : 'player'));
  /** the number clicked: a unit group and the version in use */
  readonly selectedCell = this.selectedCellState.asReadonly();

  readonly usage = computed(() => {
    const modules = this.modulesState();
    // the lists of installed modules are plain fields; this tells when a load has replaced them
    this.moduleService.listVersion();
    if (!modules || !this.moduleService.listLoaded()) return null;
    const installed = {
      editor: this.moduleService.editors, player: this.moduleService.players, schemer: this.moduleService.schemers
    }[this.kind()];
    return moduleUsage(this.workspaceService.units(), modules, this.kind(), installed);
  });

  /** The units behind the number clicked, gone when the number is. */
  readonly selectedUnits = computed(() => {
    const usage = this.usage();
    const cell = this.selectedCell();
    const column = usage?.columns.findIndex(({ key }) => key === cell?.column) ?? -1;
    const row = usage?.rows.find(({ group }) => group === cell?.group);
    return row && column >= 0 ? row.cells[column] : [];
  });

  constructor(
    private workspaceService: WorkspaceService,
    private backendService: WorkspaceBackendService,
    private moduleService: ModuleService
  ) {
    toObservable(this.workspaceService.units)
      .pipe(
        filter(units => Object.keys(units).length > 0),
        switchMap(() => this.backendService.getUnitModules(this.workspaceService.selectedWorkspaceId)),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(modules => this.modulesState.set(modules));
  }

  selectKind(kind: ModuleKind): void {
    this.kindState.set(kind);
    this.selectedCellState.set(null);
  }

  /** Lists the units behind a number, or hides them when it is clicked once more. */
  selectCell(group: string, column: string): void {
    const cell = this.selectedCell();
    this.selectedCellState.set(cell?.group === group && cell.column === column ? null : { group, column });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
