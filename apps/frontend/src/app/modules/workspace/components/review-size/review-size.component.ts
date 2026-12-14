import {
  Component, computed, input, OnDestroy, OnInit, signal
} from '@angular/core';
import { from, Subject, takeUntil } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { ResourcePackageSizeDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { BytesPipe } from '@studio-lite-lib/iqb-components';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';
import { reviewSize, ReviewSize } from '../../utils/review-size.utils';

/**
 * What playing the units of a review brings along: each definition in the order of the review, and each player,
 * resource package and widget once. It counts the units chosen, saved or not, and weighs nothing. Shown only in the
 * tab, as a view of its own beside the units and the settings; what it reads is read anew each time it is shown, as
 * units may have been saved meanwhile.
 */
@Component({
  selector: 'studio-lite-review-size',
  templateUrl: './review-size.component.html',
  styleUrls: ['./review-size.component.scss'],
  imports: [TranslateModule, BytesPipe]
})
export class ReviewSizeComponent implements OnInit, OnDestroy {
  /** the units of the review, in its order; none where it has no list yet */
  readonly unitIds = input<number[] | undefined>([]);

  private ngUnsubscribe = new Subject<void>();
  // undefined while on its way, null where it could not be read
  private readonly overview = signal<UnitOverviewDto[] | null | undefined>(undefined);
  private readonly packages = signal<ResourcePackageSizeDto[] | null | undefined>(undefined);
  private readonly widgets = signal<VeronaModuleClass[] | null | undefined>(undefined);
  // whether the players are read, or could not be: counted before, each passed for not installed for a moment
  private readonly playersRead = signal(false);

  /** undefined until all is read; null where the units themselves could not be read */
  readonly size = computed<ReviewSize | null | undefined>(() => {
    const overview = this.overview();
    const packages = this.packages();
    const widgets = this.widgets();
    // the players are plain fields of the module service, replaced with every load it counts
    this.moduleService.listVersion();
    if (overview === undefined || packages === undefined || widgets === undefined || !this.playersRead()) {
      return undefined;
    }
    if (overview === null) return null;
    return reviewSize({
      unitIds: this.unitIds() ?? [],
      units: Object.values(this.workspaceService.units()).flat(),
      overview,
      players: this.moduleService.listLoaded() ? this.moduleService.players : null,
      widgets,
      packages
    });
  });

  constructor(
    private backendService: WorkspaceBackendService,
    private workspaceService: WorkspaceService,
    private moduleService: ModuleService
  ) {}

  ngOnInit(): void {
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    this.backendService.getUnitOverview(workspaceId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(overview => this.overview.set(overview));
    this.backendService.getResourcePackageSizes(workspaceId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(packages => this.packages.set(packages));
    from(this.moduleService.loadWidgets())
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(loaded => this.widgets.set(loaded ? Object.values(this.moduleService.widgets) : null));
    from(this.moduleService.listLoaded() ? Promise.resolve() : this.moduleService.loadList())
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => this.playersRead.set(true));
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
