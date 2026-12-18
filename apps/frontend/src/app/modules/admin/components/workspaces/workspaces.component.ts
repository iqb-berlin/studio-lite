import {
  Component, OnDestroy, OnInit, signal
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { saveAs } from 'file-saver-es';
import {
  catchError, finalize, forkJoin, from, of, Subject, switchMap, takeUntil
} from 'rxjs';
import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import {
  MatExpansionPanel, MatExpansionPanelHeader, MatExpansionPanelTitle
} from '@angular/material/expansion';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { BackendService } from '../../services/backend.service';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { AppService } from '../../../../services/app.service';
import { WorkspacesMenuComponent } from '../workspaces-menu/workspaces-menu.component';
import { I18nService } from '../../../../services/i18n.service';
import { buildWorkspaceReportFile } from '../../../../utils/workspace-report.utils';
import { ModuleService } from '../../../../services/module.service';
import { AdminModuleVersionsComponent } from '../admin-module-versions/admin-module-versions.component';

/** Where the module card of the panel stands: not asked for yet, asked for, arrived, or failed. */
type ModulesState = 'closed' | 'loading' | 'loaded' | 'failed';

@Component({
  selector: 'studio-lite-workspaces',
  templateUrl: './workspaces.component.html',
  styleUrls: ['./workspaces.component.scss'],

  imports: [
    TranslateModule, SearchFilterComponent, WorkspacesMenuComponent, MatExpansionPanel, MatExpansionPanelHeader,
    MatExpansionPanelTitle, MatProgressSpinner, AdminModuleVersionsComponent
  ]
})

export class WorkspacesComponent implements OnInit, OnDestroy {
  /** how many workspaces the studio has, for the line above the panel */
  private readonly workspaceCountValue = signal(0);
  readonly workspaceCount = this.workspaceCountValue.asReadonly();
  /** what the search filter holds: the panel shows the workspaces whose name contains it */
  private readonly filterValue = signal('');
  readonly filter = this.filterValue.asReadonly();

  private readonly modulesStateValue = signal<ModulesState>('closed');
  readonly modulesState = this.modulesStateValue.asReadonly();
  private readonly modulesReportValue = signal<WorkspaceReportDto[]>([]);
  readonly modulesReport = this.modulesReportValue.asReadonly();

  private ngUnsubscribe = new Subject<void>();

  constructor(
    private backendService: BackendService,
    private appService: AppService,
    private translateService: TranslateService,
    private i18nService: I18nService,
    private moduleService: ModuleService
  ) {
  }

  ngOnInit(): void {
    setTimeout(() => this.getAllWorkspaces());
  }

  private getAllWorkspaces(): void {
    this.appService.dataLoading = true;
    this.backendService.getAllWorkspaces()
      .pipe(
        takeUntil(this.ngUnsubscribe),
        // also when the page is left before the answer: takeUntil ends without one
        finalize(() => { this.appService.dataLoading = false; })
      )
      .subscribe(workspaces => {
        if (Array.isArray(workspaces)) {
          this.workspaceCountValue.set(workspaces.length);
        }
      });
  }

  /**
   * Counts the modules of all units when the panel is first opened, with the request of the Excel report, and
   * loads the installed modules if they are not yet. Kept while the page is open; after a failure the next
   * opening asks again.
   */
  loadModules(): void {
    if (this.modulesState() === 'loading' || this.modulesState() === 'loaded') return;
    this.modulesStateValue.set('loading');
    forkJoin([
      this.backendService.getWorkspaceReport(),
      from(this.moduleService.listLoaded() ? Promise.resolve() : this.moduleService.loadList())
        .pipe(catchError(() => of(undefined)))
    ])
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(([report]) => {
        if (report && this.moduleService.listLoaded()) {
          this.modulesReportValue.set(report);
          this.modulesStateValue.set('loaded');
        } else {
          this.modulesStateValue.set('failed');
        }
      });
  }

  setFilter(value: string): void {
    this.filterValue.set(value.trim());
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  // The API sends the figures; the file is built here, in the language of the interface (#2181).
  xlsxDownloadWorkspaceReport(): void {
    this.appService.dataLoading = true;
    this.backendService.getWorkspaceReport()
      .pipe(
        switchMap(report => (report ? buildWorkspaceReportFile(
          report,
          key => this.translateService.instant(key),
          this.i18nService.dateFormat
        ) : of(null))),
        catchError(() => of(null)),
        takeUntil(this.ngUnsubscribe),
        finalize(() => { this.appService.dataLoading = false; })
      )
      .subscribe(file => {
        if (file) {
          const datePipe = new DatePipe(this.i18nService.fullLocale);
          const thisDate = datePipe.transform(new Date(), this.i18nService.fileDateFormat);
          saveAs(file, `${thisDate} ${this.translateService.instant('wsg-admin.report-workspaces')}.xlsx`);
        }
      });
  }
}
