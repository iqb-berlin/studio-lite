import {
  Component, computed, input, OnDestroy, signal
} from '@angular/core';
import { map, Subject, takeUntil } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { UnitSizeLevels } from '@studio-lite/shared-code';
import { WorkspaceService } from '../../services/workspace.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { unitSizes } from '../../utils/unit-size.utils';
import { WorkspaceUnitTableComponent } from '../workspace-unit-table/workspace-unit-table.component';

/**
 * How large the units of the workspace are, per unit group, by the levels an administrator set (#2229); what
 * makes a unit large is the media it embeds (#2197). A number clicked lists its units, the largest first, each
 * a link to its properties, where the unit check names its size. Without the levels there is no card: sizes by
 * levels nobody set would mislead, as in the unit check.
 */
@Component({
  selector: 'studio-lite-workspace-unit-sizes',
  templateUrl: './workspace-unit-sizes.component.html',
  styleUrls: ['./workspace-unit-sizes.component.scss'],
  imports: [MatCard, MatCardHeader, MatCardTitle, MatCardContent, WorkspaceUnitTableComponent, TranslateModule]
})
export class WorkspaceUnitSizesComponent implements OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  /** the size of each unit, as the overview asks for it; null until it is known */
  readonly overview = input<UnitOverviewDto[] | null>(null);
  // where the levels begin; null until they are read, or where they could not be
  private readonly levelsState = signal<UnitSizeLevels | null>(null);

  readonly sizes = computed(() => {
    const overview = this.overview();
    const levels = this.levelsState();
    return overview && levels ? unitSizes(this.workspaceService.units(), overview, levels) : null;
  });

  constructor(
    private workspaceService: WorkspaceService,
    private appBackendService: AppBackendService
  ) {
    this.appBackendService.getUnitValidation()
      .pipe(
        map(validation => validation?.sizeLevels ?? null),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(levels => this.levelsState.set(levels));
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
