import {
  Component, computed, input, OnDestroy, signal
} from '@angular/core';
import { map, Subject, takeUntil } from 'rxjs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import {
  MatCard, MatCardContent, MatCardHeader, MatCardTitle
} from '@angular/material/card';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { UnitSizeLevels } from '@studio-lite/shared-code';
import { WorkspaceService } from '../../services/workspace.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { unitSizeCloud } from '../../utils/unit-size.utils';
import { WorkspaceUnitListComponent } from '../workspace-unit-list/workspace-unit-list.component';
import { UnitLinkPipe } from '../../pipes/unit-link.pipe';

/**
 * How large the units of the workspace are, as a cloud of points on a logarithmic axis, with the levels an
 * administrator set (#2229); what makes a unit large is the media it embeds (#2197). Each point, and each very
 * large unit in the list a button opens, is a link to the unit's properties, where the unit check names its size.
 * Without the levels there is no card: sizes by levels nobody set would mislead, as in the unit check.
 */
@Component({
  selector: 'studio-lite-workspace-unit-sizes',
  templateUrl: './workspace-unit-sizes.component.html',
  styleUrls: ['./workspace-unit-sizes.component.scss'],
  imports: [MatCard, MatCardHeader, MatCardTitle, MatCardContent, RouterLink, TranslateModule, UnitLinkPipe]
})
export class WorkspaceUnitSizesComponent implements OnDestroy {
  private readonly ngUnsubscribe = new Subject<void>();
  /** the size of each unit, as the overview asks for it; null until it is known */
  readonly overview = input<UnitOverviewDto[] | null>(null);
  // where the levels begin; null until they are read, or where they could not be
  private readonly levelsState = signal<UnitSizeLevels | null>(null);

  readonly workspaceId: number;

  readonly cloud = computed(() => {
    const overview = this.overview();
    const levels = this.levelsState();
    return overview && levels ? unitSizeCloud(this.workspaceService.units(), overview, levels) : null;
  });

  constructor(
    readonly workspaceService: WorkspaceService,
    private appBackendService: AppBackendService,
    private dialog: MatDialog,
    private translateService: TranslateService
  ) {
    this.workspaceId = workspaceService.selectedWorkspaceId;
    this.appBackendService.getUnitValidation()
      .pipe(
        map(validation => validation?.sizeLevels ?? null),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(levels => this.levelsState.set(levels));
  }

  /** Lists the very large units, the largest first. */
  showVeryLarge(): void {
    const cloud = this.cloud();
    if (!cloud) return;
    this.dialog.open(WorkspaceUnitListComponent, {
      data: {
        title: this.translateService.instant('workspace-overview.sizes-very-large-title', {
          ...cloud.veryLargeFrom, count: cloud.veryLarge.length
        }),
        units: cloud.veryLarge
      }
    });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
