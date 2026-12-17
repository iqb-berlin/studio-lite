import {
  Component, OnDestroy, OnInit, signal, ViewChild
} from '@angular/core';
import { Subject, Subscription, takeUntil } from 'rxjs';
import {
  BookletConfigDto, ReviewConfigDto, ReviewFullDto, ReviewInListDto, UnitInListDto
} from '@studio-lite-lib/api-dto';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { byText } from '@studio-lite/shared-code';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { AppService } from '../../../../services/app.service';
import { CheckForChangesDirective } from '../../directives/check-for-changes.directive';
import { LeavableDialog } from '../../guards/leave-dialog.guard';
import { SaveChangesComponent } from '../save-changes/save-changes.component';
import { ReviewConfigComponent } from '../review-config/review-config.component';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { ReviewMenuComponent } from '../review-menu/review-menu.component';
import { AddReviewButtonComponent } from '../add-review-button/add-review-button.component';
import { UnitSetPageComponent } from '../unit-set-page/unit-set-page.component';
import {
  UnitSetListComponent, UnitSetListItem, UnitSetSortField
} from '../unit-set-list/unit-set-list.component';
import { SaveLock } from '../../../../classes/save-lock.class';
import { injectInDialog } from '../../utils/in-dialog';
import { ReviewSizeComponent } from '../review-size/review-size.component';
import { remainingUnits, sameUnits } from '../../utils/unit-ids.utils';
import { unitListChanges } from '../../utils/unit-list-changes.utils';

/**
 * The reviews of a workspace, a tab of its own: which units each contains, what a reviewer may do in it, and
 * the booklet configuration it is presented with. It warns before another review is chosen or the page is
 * left with unsaved changes, which is what {@link CheckForChangesDirective} underneath it provides.
 */
@Component({
  selector: 'studio-lite-reviews',
  templateUrl: './reviews.component.html',
  styleUrls: ['./reviews.component.scss'],

  imports: [
    MatButtonToggleGroup, MatButtonToggle, ReviewMenuComponent, AddReviewButtonComponent, UnitSetPageComponent,
    UnitSetListComponent, SelectUnitListComponent, ReviewConfigComponent, SaveChangesComponent, ReviewSizeComponent,
    TranslateModule
  ]
})

export class ReviewsComponent extends CheckForChangesDirective implements OnInit, OnDestroy, LeavableDialog {
  private ngUnsubscribe = new Subject<void>();
  private reviewRequest?: Subscription;
  // The list resets the review data on arrival: a review clicked meanwhile does not unlock
  private isLoadingReviewList = false;
  @ViewChild(SelectUnitListComponent) private unitSelection?: SelectUnitListComponent;
  changed = false;
  selectedReviewId = 0;
  // as saved, from the list: the name typed into the settings is not saved yet
  readonly selectedReviewName = signal('');
  // what is shown of the review chosen: its units, its settings, or in the tab what playing it brings along
  readonly view = signal<'units' | 'settings' | 'size'>('units');
  /** The size is the tab's: the dialog of the workspace menu shows the review as it did before. */
  readonly inDialog = injectInDialog();
  // Until the reviews have arrived, none can be chosen yet: the hint to choose one would only flash up.
  readonly reviewsLoaded = signal(false);
  // True while the review list or the selected review are on their way: a change to units or
  // settings made now would be reset by their arrival, so both stay disabled until then, and save too.
  isLoadingReview = false;
  // One save at a time, and what it sent: what is entered meanwhile stays a change (#2094).
  readonly save = new SaveLock();
  // the review a save under way has sent, which becomes the one stored
  private sentReview: ReviewFullDto = { id: 0 };
  // Counts the loads of the selected review's data, so that the answer to a save applies only to the data it
  // was sent from: switched away and back meanwhile, the review was loaded anew, perhaps before the save; a
  // discard counts too.
  private readonly reviewLoads = signal(0);
  // Counts the loads of the list: a list loaded after a rename and one loaded for another reason may answer in
  // either order, and only the one begun last has every review created or deleted meanwhile.
  private readonly listLoads = signal(0);
  reviews: ReviewInListDto[] = [];
  // the reviews as the list shows them
  readonly reviewItems = signal<UnitSetListItem<number>[]>([]);
  readonly sortFields: UnitSetSortField[] = ['name', 'changedAt', 'createdAt'];
  reviewDataOriginal: ReviewFullDto = { id: 0 };
  reviewDataToChange: ReviewFullDto = { id: 0 };

  constructor(
    public workspaceService: WorkspaceService,
    public appService: AppService,
    private backendService: WorkspaceBackendService,
    private snackBar: MatSnackBar,
    protected translateService: TranslateService,
    protected confirmDiscardChangesDialog: MatDialog
  ) {
    super();
    unitListChanges(this.workspaceService)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(units => this.followUnits(units));
  }

  ngOnInit(): void {
    setTimeout(() => this.loadReviewList());
  }

  /**
   * Asked on every way out of the page: another tab, a unit, the browser's back, and in a dialog Esc and a click
   * beside it. They closed the dialog without a word (#2501).
   */
  canLeave(): Promise<boolean> {
    return this.checkForChangesAndContinue(this.changed);
  }

  /** The same question for the frame, asked in a dialog before "Schließen" closes it. */
  readonly leave = () => this.canLeave();

  ngOnDestroy(): void {
    // The requests cancelled below cannot take the spinner down any more (#2105)
    this.appService.dataLoading = false;
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  selectReview(id: number) {
    this.checkForChangesAndContinue(this.changed).then(go => {
      if (go) {
        this.reviewLoads.update(loads => loads + 1);
        this.changed = false;
        this.selectedReviewId = id;
        this.selectedReviewName.set(this.nameOf(id));
        // A late answer for the review selected before would overwrite this one.
        this.reviewRequest?.unsubscribe();
        if (this.selectedReviewId > 0) {
          this.isLoadingReview = true;
          // The review menu reads link, units and settings from here: until the answer they would be
          // those of the review selected before, so the menu's buttons go without them meanwhile.
          this.reviewDataOriginal = { id: 0 };
          this.reviewRequest = this.backendService.getReview(
            this.workspaceService.selectedWorkspaceId, this.selectedReviewId
          )
            .pipe(takeUntil(this.ngUnsubscribe))
            .subscribe(data => {
              // Without an answer nothing stays selected: an empty form saved onto this review, or
              // the data of the one before, would overwrite it.
              if (!data) {
                this.selectedReviewId = 0;
                this.selectedReviewName.set('');
              }
              this.reviewDataOriginal = data || { id: 0 };
              this.reviewDataToChange = data ? ReviewsComponent.copyFrom(data) : { id: 0 };
              this.changed = false;
              this.isLoadingReview = this.isLoadingReviewList;
            });
        } else {
          this.reviewDataToChange = { id: 0 };
          this.reviewDataOriginal = { id: 0 };
          this.changed = false;
          this.isLoadingReview = this.isLoadingReviewList;
        }
      }
    });
  }

  loadReviewList(id = 0): void {
    this.appService.dataLoading = true;
    this.reviewRequest?.unsubscribe();
    this.isLoadingReviewList = true;
    this.isLoadingReview = true;
    this.listLoads.update(loads => loads + 1);
    const load = this.listLoads();
    this.backendService.getReviewList(this.workspaceService.selectedWorkspaceId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(reviews => {
        if (this.listLoads() === load) this.setReviews(reviews);
        // The entries are gone with the data: asked about them before adding or deleting a review, the
        // user is not asked again once the list is back (#2517).
        this.reviewDataOriginal = { id: 0 };
        this.reviewDataToChange = { id: 0 };
        this.changed = false;
        this.appService.dataLoading = false;
        this.isLoadingReviewList = false;
        // Until selectReview locks again for the review to select, nothing runs in between
        this.isLoadingReview = false;
        this.reviewsLoaded.set(true);
        // Without one named, the first review of the list is chosen: one is open as soon as the tab is.
        this.selectReview(id || ([...this.reviews].sort(byText(review => review.name))[0]?.id ?? 0));
      });
  }

  /**
   * The list alone, for the name, the time of the change and the number of units saved: reloading the
   * whole review would replace what was entered while the save was under way (#2094).
   */
  private reloadReviewList(): void {
    this.listLoads.update(loads => loads + 1);
    const load = this.listLoads();
    this.backendService.getReviewList(this.workspaceService.selectedWorkspaceId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(reviews => {
        // a failed load comes as a list without reviews: the one shown stays, with the review chosen in it
        if (this.listLoads() !== load || !reviews.length) return;
        this.setReviews(reviews);
        this.selectedReviewName.set(this.nameOf(this.selectedReviewId));
      });
  }

  /** Takes over units imported, deleted or moved while the page is open, and keeps what is not saved. */
  private followUnits(units: UnitInListDto[]): void {
    // the server has taken a unit deleted out of the review as well
    [this.reviewDataOriginal, this.reviewDataToChange, this.sentReview].forEach(review => {
      if (review.units) review.units = remainingUnits(review.units, units);
    });
    // told first: the same units handed over as another selection would have the list show only those chosen again
    this.unitSelection?.tick(this.reviewDataToChange.units ?? []);
    // What was changed may be gone with a unit, but other units are no change of the user: a review without a
    // stored config differs from the copy edited, which has an empty one, from the start.
    if (this.changed) this.changed = this.detectChanges();
    // the list counts the units of each review
    if (!this.isLoadingReviewList) this.reloadReviewList();
  }

  private nameOf(id: number): string {
    return this.reviews.find(review => review.id === id)?.name ?? '';
  }

  private setReviews(reviews: ReviewInListDto[]): void {
    this.reviews = reviews;
    this.reviewItems.set(reviews.map(review => ({
      id: review.id,
      name: review.name ?? '',
      count: review.unitCount ?? 0,
      createdAt: review.createdAt,
      changedAt: review.changedAt
    })));
  }

  unitSelectionChanged(selectedUnitIds: number[]): void {
    if (this.reviewDataToChange) {
      // the list tells also of units gone, which is no choice of the user
      if (sameUnits(this.reviewDataToChange.units ?? [], selectedUnitIds)) return;
      this.reviewDataToChange.units = selectedUnitIds;
      this.changed = this.detectChanges();
    }
  }

  discardChanges() {
    // Back to the data loaded before a save that may be under way: its answer then loads what is stored,
    // as after switching away and back, instead of taking this data for a change to save over it (#2094).
    this.reviewLoads.update(loads => loads + 1);
    this.changed = false;
    this.reviewDataToChange = this.reviewDataOriginal ? ReviewsComponent.copyFrom(this.reviewDataOriginal) : { id: 0 };
  }

  saveChanges() {
    // The data still belongs to the review selected before, or is about to be replaced.
    if (this.isLoadingReview) return;
    if (this.reviewDataToChange) {
      const reviewId = this.selectedReviewId;
      const load = this.reviewLoads();
      // a copy: what is sent must not change with the edits made while it is under way
      const sent = structuredClone(this.reviewDataToChange);
      if (!this.save.start(sent)) return;
      this.sentReview = sent;
      this.backendService.setReview(
        this.workspaceService.selectedWorkspaceId,
        reviewId,
        sent
      ).pipe(takeUntil(this.ngUnsubscribe)).subscribe(ok => {
        this.save.finish();
        if (ok) {
          // sent as it is, not in the shape of copyFrom, which fills in configs the review lacks and would
          // make it differ from the data edited
          if (this.reviewLoads() === load) {
            this.reviewDataOriginal = sent;
            this.changed = this.detectChanges();
          } else if (this.selectedReviewId === reviewId && !this.changed) {
            // loaded anew meanwhile, perhaps before the save had arrived: once more, to show what is stored
            this.selectReview(reviewId);
          }
          this.reloadReviewList();
          this.snackBar.open(
            this.translateService.instant('workspace.review-saved'),
            '',
            { duration: 1000 });
        } else {
          this.snackBar.open(
            this.translateService.instant('workspace.review-not-saved'),
            this.translateService.instant('workspace.error'),
            { duration: 3000 }
          );
        }
      });
    }
  }

  detectChanges(): boolean {
    if (this.reviewDataToChange && this.reviewDataOriginal) {
      if (this.reviewDataOriginal.name !== this.reviewDataToChange.name) return true;
      if (this.reviewDataOriginal.password !== this.reviewDataToChange.password) return true;
      if (this.reviewDataOriginal.units && this.reviewDataToChange.units) {
        if (this.reviewDataOriginal.units.join() !== this.reviewDataToChange.units.join()) return true;
      }
      if (
        JSON.stringify(this.reviewDataOriginal.settings) === JSON.stringify(this.reviewDataToChange.settings)
      ) {
        return false;
      }
    }
    return true;
  }

  private static copyFrom(originalData: ReviewFullDto): ReviewFullDto {
    return {
      id: originalData.id,
      name: originalData.name,
      password: originalData.password,
      link: originalData.link,
      settings: originalData.settings ? {
        bookletConfig: { ...originalData.settings.bookletConfig },
        reviewConfig: { ...originalData.settings.reviewConfig }
      } : originalData.settings,
      units: originalData.units ? originalData.units.map(u => u) : []
    };
  }

  reviewConfigSettingsChange(reviewConfigSettings: ReviewConfigDto): void {
    if (this.reviewDataToChange.settings) {
      this.reviewDataToChange.settings.reviewConfig = reviewConfigSettings;
    } else {
      this.reviewDataToChange.settings = {
        reviewConfig: reviewConfigSettings
      };
    }
  }

  bookletConfigSettingsChange(bookletConfigSettings: BookletConfigDto): void {
    if (this.reviewDataToChange.settings) {
      this.reviewDataToChange.settings.bookletConfig = bookletConfigSettings;
    } else {
      this.reviewDataToChange.settings = {
        bookletConfig: bookletConfigSettings
      };
    }
  }
}
