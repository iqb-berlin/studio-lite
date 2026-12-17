import {
  Component, OnDestroy, OnInit, Optional
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { forkJoin, Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { saveAs } from 'file-saver-es';
import { CodebookExportComponent, DEFAULT_CODEBOOK_OPTIONS } from '@iqb/ngx-coding-components/codebook-export';
import type {
  CodebookExportConfig, MissingsProfile, UnitSelectionItem
} from '@iqb/ngx-coding-components/codebook-models';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { UnitStoresService } from '../../services/unit-stores.service';
import { AppService } from '../../../../services/app.service';
import { I18nService } from '../../../../services/i18n.service';
import { remainingUnits } from '../../utils/unit-ids.utils';
import { unitListChanges } from '../../utils/unit-list-changes.utils';

/**
 * The codebook: a dialog of the workspace menu, and a page of the workspace's reports. The form is the one of the
 * coding components, which brings a title and buttons of its own; on the page, its "cancel" leads to the
 * workspace's overview.
 */
@Component({
  selector: 'studio-lite-export-coding-book',
  templateUrl: './export-coding-book.component.html',
  imports: [CodebookExportComponent, TranslateModule],
  styleUrls: ['./export-coding-book.component.scss'],
  host: { '[class.workspace-page]': '!dialogRef', 'data-cy': 'coding-book' }
})
export class ExportCodingBookComponent implements OnInit, OnDestroy {
  readonly workspaceChanges = this.unitStores.changed;
  units: UnitSelectionItem[] = [];
  missingsProfiles: MissingsProfile[] = [];
  unitList: number[] = [];
  // the units of the workspace come anew while those asked for are on their way: they are the newer ones
  private newerUnits: UnitInListDto[] | null = null;
  contentOptions = { ...DEFAULT_CODEBOOK_OPTIONS };
  loading = false;
  exporting = false;
  error = false;
  private readonly destroyed = new Subject<void>();

  constructor(public workspaceService: WorkspaceService,
              private unitStores: UnitStoresService,
              private backendService: WorkspaceBackendService,
              private appService: AppService,
              private i18nService: I18nService,
              private router: Router,
              @Optional() protected dialogRef: MatDialogRef<ExportCodingBookComponent>) {
    unitListChanges(this.workspaceService)
      .pipe(takeUntil(this.destroyed))
      .subscribe(units => this.followUnits(units));
  }

  ngOnInit(): void {
    this.loading = true;
    forkJoin({
      units: this.backendService.getUnitList(this.workspaceService.selectedWorkspaceId),
      profiles: this.backendService.getMissingsProfiles()
    })
      .pipe(takeUntil(this.destroyed), finalize(() => { this.loading = false; }))
      .subscribe({
        next: ({ units, profiles }) => {
          this.setUnits(this.newerUnits ?? units);
          this.unitList = (this.newerUnits ?? units)
            .filter(unit => unit.id === this.workspaceService.selectedUnit$.value)
            .map(unit => unit.id);
          this.missingsProfiles = profiles.map((profile, index) => ({
            id: profile.id || index + 1, label: profile.label
          }));
        },
        error: () => { this.error = true; }
      });
  }

  private setUnits(units: UnitInListDto[]): void {
    this.units = units.map(unit => ({
      unitId: unit.id, key: unit.key, unitName: unit.name || '', groupName: unit.groupName || ''
    }));
  }

  /** Takes over units imported, deleted or moved while the page is open, and keeps the others chosen. */
  private followUnits(units: UnitInListDto[]): void {
    if (this.loading) {
      this.newerUnits = units;
      return;
    }
    this.setUnits(units);
    this.unitList = remainingUnits(this.unitList, units);
  }

  exportCodingBook(config: CodebookExportConfig): void {
    if (this.exporting || this.workspaceChanges() || !config.selectedUnits.length) return;
    this.exporting = true;
    this.error = false;
    this.appService.dataLoading = true;
    this.backendService.getCodingBook(
      this.workspaceService.selectedWorkspaceId,
      config.contentOptions.missingsProfile,
      config.contentOptions,
      config.selectedUnits
    )
      .pipe(takeUntil(this.destroyed), finalize(() => {
        this.exporting = false;
        this.appService.dataLoading = false;
      }))
      .subscribe({
        next: data => {
          if (!data) { this.error = true; return; }
          const date = new DatePipe(this.i18nService.fullLocale).transform(new Date(), this.i18nService.fileDateFormat);
          const workspaceName = this.workspaceService.selectedWorkspaceName;
          saveAs(data, `${date} Codebook ${workspaceName}.${config.contentOptions.exportFormat}`);
          this.dialogRef?.close({ selectedUnits: config.selectedUnits });
        },
        error: () => { this.error = true; }
      });
  }

  close(): void {
    if (this.dialogRef) {
      this.dialogRef.close(false);
    } else {
      this.router.navigate([`/a/${this.workspaceService.selectedWorkspaceId}/overview`]);
    }
  }

  ngOnDestroy(): void { this.destroyed.next(); this.destroyed.complete(); }
}
