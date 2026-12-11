import { Component, computed } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { ModuleNamePipe } from '../../pipes/module-name.pipe';
import {
  WorkspaceStateDistributionComponent
} from '../workspace-state-distribution/workspace-state-distribution.component';
import { WorkspaceModuleVersionsComponent } from '../workspace-module-versions/workspace-module-versions.component';

/**
 * The first of the workspace's own tabs: what holds for the workspace as a whole -- its group, how many
 * units it has in how many groups, the user's role in it, where its units are submitted to, and the modules
 * new units start with. All of it is in the browser once the workspace is entered. Below, cards that draw
 * what the unit list holds: how its units are spread over the states, and which module versions they use.
 */
@Component({
  selector: 'studio-lite-workspace-overview',
  templateUrl: './workspace-overview.component.html',
  styleUrls: ['./workspace-overview.component.scss'],
  imports: [
    MatCard, MatCardHeader, MatCardTitle, MatCardContent, TranslateModule, ModuleNamePipe,
    WorkspaceStateDistributionComponent, WorkspaceModuleVersionsComponent
  ]
})
export class WorkspaceOverviewComponent {
  /** Units and groups, counted as the line above the unit list counts them: the units without a group are one. */
  readonly counts = computed(() => {
    const groups = Object.values(this.workspaceService.units());
    return {
      groups: groups.length,
      units: groups.reduce((sum, units) => sum + units.length, 0)
    };
  });

  constructor(
    public workspaceService: WorkspaceService,
    public moduleService: ModuleService
  ) {}
}
