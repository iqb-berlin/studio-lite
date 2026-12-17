import {
  Component, computed, Inject, signal
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import {
  IqbFilesUploadInputForDirective, IqbFilesUploadQueueComponent
} from '@studio-lite-lib/iqb-components';
import { veronaModuleTypesMatch } from '@studio-lite/shared-code';
import { ModuleService } from '../../../../services/module.service';
import { BackendService } from '../../services/backend.service';
import { AppService } from '../../../../services/app.service';
import { VeronaModulesTableComponent } from '../verona-modules-table/verona-modules-table.component';
import { WrappedIconComponent } from '../../../../components/wrapped-icon/wrapped-icon.component';
import { ModulesDirective } from '../../directives/modules.directive';
import { VeronaModuleClass } from '../../../../models/verona-module.class';
import { ModuleSelectionChange } from '../../models/module-selection-change.interface';

/** What the switch above the tables shows: the table of one kind of module, or all three (#2497). */
export type ShownModuleType = 'ALL' | 'PLAYER' | 'EDITOR' | 'SCHEMER';

/**
 * The installed editors, players and schemers, and the upload that adds one. Widgets are the same
 * view again ({@link WidgetsComponent}) -- both are {@link ModulesDirective}, which differ only in
 * the types they upload under and the title they carry. Only this page counts its modules by kind
 * and shows one kind at a time on request (#2497).
 */
@Component({
  selector: 'studio-lite-verona-modules',
  templateUrl: './verona-modules.component.html',
  styleUrls: ['./verona-modules.component.scss'],

  imports: [
    MatButton, MatButtonToggleGroup, MatButtonToggle, MatTooltip, WrappedIconComponent,
    IqbFilesUploadInputForDirective, IqbFilesUploadQueueComponent, VeronaModulesTableComponent, TranslateModule
  ]
})
export class VeronaModulesComponent extends ModulesDirective {
  protected readonly pageTitleKey = 'modules.title';
  protected readonly uploadPath = 'verona-modules?type=EDITOR&type=PLAYER&type=SCHEMER';

  readonly shownType = signal<ShownModuleType>('ALL');

  // the lists are plain fields of the service; listVersion is read so that a reload counts them again
  readonly moduleCounts = computed(() => {
    this.moduleService.listVersion();
    return {
      players: Object.keys(this.moduleService.players).length,
      editors: Object.keys(this.moduleService.editors).length,
      schemers: Object.keys(this.moduleService.schemers).length
    };
  });

  /** The text of each count, in the singular for a single module. */
  readonly countTexts = computed(() => {
    const counts = this.moduleCounts();
    const text = (kind: keyof typeof counts) => ({
      key: `modules.count-${kind}${counts[kind] === 1 ? '-one' : ''}`,
      params: { count: counts[kind] }
    });
    return { players: text('players'), editors: text('editors'), schemers: text('schemers') };
  });

  readonly hasModules = computed(() => Object.values(this.moduleCounts()).some(count => count > 0));

  constructor(@Inject('SERVER_URL') serverUrl: string,
                                    appService: AppService,
                                    moduleService: ModuleService,
                                    backendService: BackendService,
                                    dialog: MatDialog,
                                    snackBar: MatSnackBar,
                                    translateService: TranslateService) {
    super(serverUrl, appService, moduleService, backendService, dialog, snackBar, translateService);
    this.setUpdateUploadUrl();
  }

  loadModuleList(): Promise<void> {
    this.appService.dataLoading = true;
    return this.moduleService.loadList().then(() => {
      this.appService.dataLoading = false;
    });
  }

  protected pageModules(): VeronaModuleClass[] {
    return [this.moduleService.editors, this.moduleService.players, this.moduleService.schemers]
      .flatMap(modules => Object.values(modules));
  }

  protected pageListLoaded(): boolean {
    return this.moduleService.listLoaded();
  }

  /**
   * Shows the table of one kind of module, or all three. What was marked is let go, in a table that
   * stays in sight as well: deleting the marked modules must never take one that is out of sight.
   */
  showType(type: ShownModuleType): void {
    this.moduleTables.forEach(table => table.tableSelectionCheckboxes.clear());
    this.selectedModules = [];
    this.shownType.set(type);
  }

  changeSelectedModules(selection: ModuleSelectionChange): void {
    const newSelection: VeronaModuleClass[] = [];

    this.selectedModules.forEach(module => {
      if (!veronaModuleTypesMatch(module.metadata?.type, selection.type)) {
        newSelection.push(module);
      }
    });
    selection.selectedModules.forEach(module => {
      newSelection.push(module);
    });

    this.selectedModules = newSelection;
  }
}
