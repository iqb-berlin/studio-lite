import {
  Component, Inject
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatButton } from '@angular/material/button';
import {
  IqbFilesUploadInputForDirective,
  IqbFilesUploadQueueComponent
} from '@studio-lite-lib/iqb-components';
import { ModuleService } from '../../../../services/module.service';
import { BackendService } from '../../services/backend.service';
import { AppService } from '../../../../services/app.service';
import { VeronaModulesTableComponent } from '../verona-modules-table/verona-modules-table.component';
import { WrappedIconComponent } from '../../../../components/wrapped-icon/wrapped-icon.component';
import { ModulesDirective } from '../../directives/modules.directive';
import { VeronaModuleClass } from '../../../../models/verona-module.class';
import { ModuleSelectionChange } from '../../models/module-selection-change.interface';
import { UpperSnakeCaseToKebabCasePipe } from '../../pipes/upper-snake-case-to-kebab-case.pipe';

/**
 * The installed widgets and the upload that adds one -- {@link VeronaModulesComponent} for the other
 * three module types, with the same {@link ModulesDirective} underneath.
 */
@Component({
  selector: 'studio-lite-widgets',
  templateUrl: './widgets.component.html',
  styleUrls: ['./widgets.component.scss'],

  imports: [
    MatButton, MatTooltip, WrappedIconComponent, IqbFilesUploadInputForDirective, IqbFilesUploadQueueComponent,
    VeronaModulesTableComponent, TranslateModule, UpperSnakeCaseToKebabCasePipe
  ]
})
export class WidgetsComponent extends ModulesDirective {
  protected readonly pageTitleKey = 'modules.widgets-title';
  protected readonly uploadPath = 'verona-modules?type=WIDGET';

  widgetGroups: { model: string; modules: { [key: string]: VeronaModuleClass } }[] = [];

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
    return this.moduleService.loadWidgets().then(() => {
      this.buildWidgetGroups();
      this.appService.dataLoading = false;
    });
  }

  protected pageModules(): VeronaModuleClass[] {
    return Object.values(this.moduleService.widgets || {});
  }

  protected pageListLoaded(): boolean {
    return this.moduleService.widgetVersion() > 0;
  }

  changeSelectedModules(selection: ModuleSelectionChange): void {
    const newSelection: VeronaModuleClass[] = [];
    const selectionKey = selection.type || '';

    this.selectedModules.forEach(module => {
      const moduleKey = module.metadata?.model || '';
      if (moduleKey !== selectionKey) {
        newSelection.push(module);
      }
    });
    selection.selectedModules.forEach(module => {
      newSelection.push(module);
    });

    this.selectedModules = newSelection;
  }

  private buildWidgetGroups(): void {
    const groups = new Map<string, { [key: string]: VeronaModuleClass }>();
    Object.keys(this.moduleService.widgets || {}).forEach(key => {
      const module = this.moduleService.widgets[key];
      const model = module?.metadata?.model || '';
      if (!groups.has(model)) {
        groups.set(model, {});
      }
      groups.get(model)![key] = module;
    });

    this.widgetGroups = Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([model, modules]) => ({ model, modules }));
  }
}
