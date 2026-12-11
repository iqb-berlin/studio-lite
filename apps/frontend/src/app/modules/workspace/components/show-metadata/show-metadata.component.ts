import {
  Component, inject, OnDestroy, signal
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatButton } from '@angular/material/button';
import {
  MatExpansionPanel, MatExpansionPanelHeader, MatExpansionPanelTitle
} from '@angular/material/expansion';
import { Subject, takeUntil } from 'rxjs';
import { WorkspaceService } from '../../services/workspace.service';
import { RoutingHelperService } from '../../services/routing-helper.service';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { MetadataService } from '../../../metadata/services/metadata.service';
import {
  MetadataReport, TableViewComponent
} from '../../../metadata/components/table-view/table-view.component';

/**
 * The metadata report, a page of the workspace's reports: the units to report on are chosen above, and the
 * report on them shows below. The unit open when the report was asked for from the workspace menu comes
 * chosen, as the address names it. Once shown, the choice folds away and keeps what was chosen.
 */
@Component({
  selector: 'studio-lite-show-metadata',
  templateUrl: './show-metadata.component.html',
  styleUrls: ['show-metadata.component.scss'],
  imports: [
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    SelectUnitListComponent,
    MatButton,
    TranslateModule,
    TableViewComponent
  ]
})
export class ShowMetadataComponent implements OnDestroy {
  readonly workspaceService = inject(WorkspaceService);
  private readonly metadataService = inject(MetadataService);
  private readonly translateService = inject(TranslateService);
  /** The unit chosen from the start; 0 for none. */
  readonly chosenUnit = RoutingHelperService.getReportUnit(inject(ActivatedRoute).snapshot) ?? 0;
  readonly selectedUnits = signal<number[]>([]);
  readonly choiceOpen = signal(true);
  readonly loading = signal(false);
  /** The report shown; `null` before the first and while another one loads, which a table of its own shows. */
  readonly report = signal<MetadataReport | null>(null);
  private readonly ngUnsubscribe = new Subject<void>();

  show(): void {
    const units = this.selectedUnits();
    this.report.set(null);
    this.loading.set(true);
    // Load the report column definitions up front, so the report shows metadata
    // even if no unit metadata tab was opened in this session.
    const settings = this.workspaceService.workspaceSettings;
    this.metadataService
      .loadProfileColumns(settings?.unitMDProfile, settings?.itemMDProfile)
      .then(failedProfileUrls => this.metadataService.createMetadataReport(units)
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe(report => {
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
          this.choiceOpen.set(false);
        }));
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
