import {
  Component, computed, effect, inject, linkedSignal, OnDestroy, signal, untracked
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatDialogRef } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import {
  MatExpansionPanel, MatExpansionPanelDescription, MatExpansionPanelHeader, MatExpansionPanelTitle
} from '@angular/material/expansion';
import {
  from, map, merge, Subject, switchMap, takeUntil
} from 'rxjs';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { MetadataDiagramComponent } from '../metadata-diagram/metadata-diagram.component';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { WorkspacePageComponent } from '../workspace-page/workspace-page.component';
import { MetadataService } from '../../../metadata/services/metadata.service';
import {
  MetadataReport, TableViewComponent
} from '../../../metadata/components/table-view/table-view.component';
import { remainingUnits } from '../../utils/unit-ids.utils';
import { unitListChanges } from '../../utils/unit-list-changes.utils';

type View = 'table' | 'diagram';

/**
 * The metadata report: the units to report on are chosen above, and the report on them shows below. Once shown,
 * the choice folds away and keeps what was chosen. A dialog of the workspace menu, with the unit open last chosen,
 * and a page of the workspace's reports. There all units come chosen, and a diagram can take the place of the table:
 * it follows the choice at once. Which of them is shown stands in the address, which a dialog has none of (#2530).
 */
@Component({
  selector: 'studio-lite-show-metadata',
  templateUrl: './show-metadata.component.html',
  styleUrls: ['show-metadata.component.scss'],
  imports: [
    WorkspacePageComponent,
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatExpansionPanelDescription,
    SelectUnitListComponent,
    MetadataDiagramComponent,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    TranslateModule,
    TableViewComponent
  ]
})
export class ShowMetadataComponent implements OnDestroy {
  readonly workspaceService = inject(WorkspaceService);
  private readonly metadataService = inject(MetadataService);
  private readonly translateService = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly inDialog = !!inject(MatDialogRef, { optional: true });
  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  readonly view = computed<View>(() => (
    !this.inDialog && this.params().get('view') === 'diagram' ? 'diagram' : 'table'
  ));

  /** The unit chosen from the start; 0 for none. */
  readonly chosenUnit = this.workspaceService.selectedUnit$.value;
  /** The units chosen; null on the page until the list of them is loaded, as they are all chosen then. */
  readonly selectedUnits = signal<number[] | null>(this.inDialog ? [] : null);
  readonly loading = signal(false);
  /** The report shown; `null` before the first and while another one loads, which a table of its own shows. */
  readonly report = signal<MetadataReport | null>(null);
  /**
   * Open where there is no table yet to look at, and folded away for a table and for the diagram, which needs no
   * choice first -- whichever way the view was changed, by the address as well.
   */
  readonly choiceOpen = linkedSignal(() => this.view() === 'table' && !this.report());

  private readonly tableLeft = new Subject<void>();
  private readonly ngUnsubscribe = new Subject<void>();

  /** The report as a list, for the template to show another one by another table, as the table reads its own once. */
  readonly reports = computed(() => [this.report()].filter(report => report !== null));

  constructor() {
    unitListChanges(this.workspaceService)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(units => this.dropGoneUnits(units));
    effect(() => {
      const view = this.view();
      untracked(() => {
        if (view === 'table') {
          this.dropOtherReport();
        } else {
          // other units may be chosen until the report comes
          this.tableLeft.next();
          this.loading.set(false);
        }
      });
    });
  }

  /** The table is named as well: an address without a view gets the one shown last (`lastReportView`). */
  showView(view: View): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { view },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  show(): void {
    const units = this.selectedUnits() ?? [];
    this.report.set(null);
    this.loading.set(true);
    // Load the report column definitions up front, so the report shows metadata
    // even if no unit metadata tab was opened in this session.
    // A page left meanwhile asks for no report.
    const settings = this.workspaceService.workspaceSettings;
    from(this.metadataService.loadProfileColumns(settings?.unitMDProfile, settings?.itemMDProfile))
      .pipe(
        switchMap(failedProfileUrls => this.metadataService.createMetadataReport(units)
          .pipe(map(report => ({ failedProfileUrls, report })))),
        takeUntil(merge(this.tableLeft, this.ngUnsubscribe))
      )
      .subscribe(({ failedProfileUrls, report }) => {
        this.loading.set(false);
        // a failed report is false; the interceptor reports the failure (#1994)
        if (!Array.isArray(report)) return;
        this.report.set({
          units: report,
          // the report lacks the columns of these profiles (#2002)
          warning: failedProfileUrls
            .map(profileUrl => this.translateService.instant('workspace.profile-not-loaded', { profileUrl }))
            .join('\n')
        });
      });
  }

  /** The table of a report with a unit deleted since is shown anew without it. */
  private dropGoneUnits(units: UnitInListDto[]): void {
    const report = this.report();
    if (!report) return;
    const remaining = new Set(remainingUnits(report.units.map(unit => unit.id), units));
    if (remaining.size === report.units.length) return;
    this.report.set(remaining.size ? { ...report, units: report.units.filter(unit => remaining.has(unit.id)) } : null);
  }

  /** A table of other units than those chosen beside the diagram is not shown again. */
  private dropOtherReport(): void {
    const chosen = new Set(this.selectedUnits());
    const reported = this.report()?.units ?? [];
    if (reported.length !== chosen.size || reported.some(unit => !chosen.has(unit.id))) this.report.set(null);
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
