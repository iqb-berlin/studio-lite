import {
  Component, computed, OnDestroy, signal
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import {
  filter, Subject, switchMap, takeUntil
} from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { ModuleService } from '../../../../services/module.service';
import { ModuleNamePipe } from '../../pipes/module-name.pipe';
import {
  WorkspaceStateDistributionComponent
} from '../workspace-state-distribution/workspace-state-distribution.component';
import { WorkspaceModuleVersionsComponent } from '../workspace-module-versions/workspace-module-versions.component';
import { WorkspaceUnitSizesComponent } from '../workspace-unit-sizes/workspace-unit-sizes.component';

/**
 * The first of the workspace's own tabs: what holds for the workspace as a whole -- its group, how many
 * units it has in how many groups, the user's role in it, where its units are submitted to, and the modules
 * new units start with. All of it is in the browser once the workspace is entered. Below, cards that draw
 * what the unit list holds: how its units are spread over the states, which module versions they use, and
 * how large they are.
 * What the list does not hold of each unit is asked for here, once for all the cards, whenever the list
 * changes; the overview is built anew whenever it is entered, so coming back from a unit asks again.
 */
@Component({
  selector: 'studio-lite-workspace-overview',
  templateUrl: './workspace-overview.component.html',
  styleUrls: ['./workspace-overview.component.scss'],
  imports: [
    MatCard, MatCardHeader, MatCardTitle, MatCardContent, TranslateModule, ModuleNamePipe,
    WorkspaceStateDistributionComponent, WorkspaceModuleVersionsComponent, WorkspaceUnitSizesComponent
  ]
})
export class WorkspaceOverviewComponent implements OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  // the modules and the size of each unit; null until they are known
  private readonly unitOverviewState = signal<UnitOverviewDto[] | null>(null);
  readonly unitOverview = this.unitOverviewState.asReadonly();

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
    public moduleService: ModuleService,
    private backendService: WorkspaceBackendService
  ) {
    toObservable(this.workspaceService.units)
      .pipe(
        filter(units => Object.keys(units).length > 0),
        switchMap(() => this.backendService.getUnitOverview(this.workspaceService.selectedWorkspaceId)),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(overview => this.unitOverviewState.set(overview));
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
