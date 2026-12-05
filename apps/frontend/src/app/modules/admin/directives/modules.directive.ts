import {
  Directive,
  Inject,
  OnInit,
  QueryList,
  ViewChildren
} from '@angular/core';
import {
  HttpContext, HttpErrorResponse, HttpStatusCode
} from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { AppService } from '../../../services/app.service';
import { ModuleService } from '../../../services/module.service';
import { BackendService } from '../services/backend.service';
import { VeronaModulesTableComponent } from '../components/verona-modules-table/verona-modules-table.component';
import { VeronaModuleClass } from '../../../models/verona-module.class';
import { ModuleSelectionChange } from '../models/module-selection-change.interface';
import { ERRORS_SHOWN_BY_CALLER } from '../../../interceptors/request-classification';

/**
 * What the two module pages share: the upload, the selection over the tables, and deleting what is
 * selected. Only two things differ between them and both are left abstract -- the page's title and
 * the path an upload goes to, which carries the types the module is installed under.
 */
@Directive()
export abstract class ModulesDirective implements OnInit {
  @ViewChildren(VeronaModulesTableComponent) moduleTables!: QueryList<VeronaModulesTableComponent>;
  selectedModules: VeronaModuleClass[] = [];
  uploadUrl = '';
  token: string | undefined;

  // Sent all at once, 90 modules held up every other request to the API for up to 3 s, 180 for up to 6.5 s; six
  // at a time, no longer than 0.3 s, measured with four cores (#2268). Six are also fewer than the API's ten
  // database connections, which uploads of the same module hold while they wait for each other.
  readonly maxParallelUploads = 6;

  // A file older than the installed version stays in its row with a note, not in the error box (#2268)
  readonly uploadContext = new HttpContext().set(ERRORS_SHOWN_BY_CALLER, [HttpStatusCode.Conflict]);

  /** The note for an upload the API held back because a newer version of the module is installed. */
  readonly describeUploadError = (error: HttpErrorResponse): string | undefined => {
    const body = error.error as { custom?: { installedVersion?: string } } | null;
    const installedVersion = body?.custom?.installedVersion;
    if (error.status !== HttpStatusCode.Conflict || !installedVersion) return undefined;
    return this.translateService.instant('modules.newer-installed', { version: installedVersion });
  };

  protected abstract readonly pageTitleKey: string;
  protected abstract readonly uploadPath: string;

  protected constructor(
    @Inject('SERVER_URL') protected serverUrl: string,
    protected appService: AppService,
    public moduleService: ModuleService,
    protected backendService: BackendService,
    protected deleteConfirmDialog: MatDialog,
    protected snackBar: MatSnackBar,
    protected translateService: TranslateService
  ) {}

  abstract loadModuleList(): void;
  abstract changeSelectedModules(selection: ModuleSelectionChange): void;

  protected setUpdateUploadUrl(): void {
    this.uploadUrl = `${this.serverUrl}${this.uploadPath}`;
  }

  ngOnInit(): void {
    setTimeout(() => {
      const token = localStorage.getItem('t');
      this.loadModuleList();
      this.token = token || '';
    });
  }

  deleteFiles(): void {
    const content = (this.selectedModules.length > 1) ?
      this.translateService
        .instant('modules.delete-modules', { count: this.selectedModules.length }) :
      this.translateService
        .instant('modules.delete-module');
    const dialogRef = this.deleteConfirmDialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: <ConfirmDialogData>{
        title: this.translateService.instant('modules.delete-title'),
        content: content,
        confirmButtonLabel: this.translateService.instant('delete'),
        showCancel: true
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      // only the delete button confirms; Esc, a click beside the dialog or navigation give undefined
      if (result === true) {
        this.appService.dataLoading = true;
        this.backendService.deleteVeronaModules(this.selectedModules.map(element => element.key)).subscribe(
          (deleteFilesOk: boolean) => {
            if (deleteFilesOk) {
              this.snackBar.open(
                this.translateService
                  .instant('modules.deleted', { count: this.selectedModules.length }),
                '',
                { duration: 1000 });
              this.loadModuleList();
            } else {
              this.snackBar.open(
                this.translateService.instant('modules.not-deleted'),
                this.translateService.instant('error'),
                { duration: 3000 });
              this.appService.dataLoading = false;
            }
          }
        );
      }
    });
  }
}
