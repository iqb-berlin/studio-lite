import {
  Directive,
  Inject,
  OnDestroy,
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
import {
  filter, Subject, switchMap, takeUntil
} from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from '@studio-lite-lib/iqb-components';
import { UploadRejection } from '@studio-lite/shared-code';
import { AppService } from '../../../services/app.service';
import { ModuleService } from '../../../services/module.service';
import { BackendService } from '../services/backend.service';
import { VeronaModulesTableComponent } from '../components/verona-modules-table/verona-modules-table.component';
import { VeronaModuleClass } from '../../../models/verona-module.class';
import { ModuleSelectionChange } from '../models/module-selection-change.interface';
import { ERRORS_SHOWN_BY_CALLER } from '../../../interceptors/request-classification';
import {
  ModuleHelpChange, ModuleHelpDialogComponent, ModuleHelpDialogData
} from '../components/module-help-dialog/module-help-dialog.component';
import { ModuleDates, moduleDates, uploadedModules } from '../utils/uploaded-modules.utils';
import { suggestedHelpUrl } from '../utils/module-help-suggestion.utils';

/** The texts for the reasons the API gives for turning a module away (#2318); a reason without one does not compile. */
const UPLOAD_REJECTION_KEYS = new Map<string, string>(Object.entries({
  'module-type-not-accepted': 'modules.type-not-accepted',
  'module-metadata-invalid': 'modules.metadata-invalid'
} satisfies Record<Extract<UploadRejection, `module-${string}`>, string>));

/**
 * What the two module pages share: the upload with the question for the address of the help that follows it, the
 * selection over the tables, and deleting what is selected. What differs between them is left abstract -- the page's
 * title, the path an upload goes to, which carries the types the module is installed under, and the modules it lists.
 */
@Directive()
export abstract class ModulesDirective implements OnInit, OnDestroy {
  @ViewChildren(VeronaModulesTableComponent) moduleTables!: QueryList<VeronaModulesTableComponent>;
  selectedModules: VeronaModuleClass[] = [];
  uploadUrl = '';
  token: string | undefined;

  // Sent all at once, 90 modules held up every other request to the API for up to 3 s, 180 for up to 6.5 s; six
  // at a time, no longer than 0.3 s, measured with four cores (#2268). Six are also fewer than the API's ten
  // database connections, which uploads of the same module hold while they wait for each other.
  readonly maxParallelUploads = 6;

  // A file older than the installed version (#2268), or one the API turns away (#2318), stays in its row,
  // not in the error box: with a note where the API names the version or the reason
  readonly uploadContext = new HttpContext().set(
    ERRORS_SHOWN_BY_CALLER,
    [HttpStatusCode.Conflict, HttpStatusCode.NotAcceptable]
  );

  /**
   * The note for an upload the API held back because a newer version of the module is installed, or
   * turned away for a reason it names; undefined leaves the row to the generic text.
   */
  readonly describeUploadError = (error: HttpErrorResponse): string | undefined => {
    const custom = (error.error as { custom?: { installedVersion?: string; reason?: string } } | null)?.custom;
    if (error.status === HttpStatusCode.Conflict && custom?.installedVersion) {
      return this.translateService.instant('modules.newer-installed', { version: custom.installedVersion });
    }
    const key = custom?.reason && UPLOAD_REJECTION_KEYS.get(custom.reason);
    return key ? this.translateService.instant(key) : undefined;
  };

  protected abstract readonly pageTitleKey: string;
  protected abstract readonly uploadPath: string;

  // when the page's modules were stored, as it last listed them from the server: an upload is what changed since;
  // unknown while no list has arrived (#2526)
  private listedDates: ModuleDates | undefined;
  // one upload after the other, so that a second one is compared with the list the first left
  private uploadsSeen: Promise<void> = Promise.resolve();
  private destroyed = false;
  private ngUnsubscribe = new Subject<void>();

  protected constructor(
    @Inject('SERVER_URL') protected serverUrl: string,
    protected appService: AppService,
    public moduleService: ModuleService,
    protected backendService: BackendService,
    protected dialog: MatDialog,
    protected snackBar: MatSnackBar,
    protected translateService: TranslateService
  ) {}

  abstract loadModuleList(): Promise<void>;
  abstract changeSelectedModules(selection: ModuleSelectionChange): void;
  /** The modules the page lists, of the types it uploads. */
  protected abstract pageModules(): VeronaModuleClass[];
  /** Whether the modules the page lists came from the server, by the last load or an earlier one. */
  protected abstract pageListLoaded(): boolean;

  protected setUpdateUploadUrl(): void {
    this.uploadUrl = `${this.serverUrl}${this.uploadPath}`;
  }

  ngOnInit(): void {
    setTimeout(() => {
      const token = localStorage.getItem('t');
      this.uploadsSeen = this.loadModuleList().then(() => this.noteListed());
      this.token = token || '';
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  /** Lists the modules again once the files of an upload are through, and asks for the help of those it brought. */
  uploadDone(): Promise<void> {
    // a step that failed does not hold up the uploads after it
    this.uploadsSeen = this.uploadsSeen.catch(() => undefined).then(() => this.askForHelpOfUploaded());
    return this.uploadsSeen;
  }

  private askForHelpOfUploaded(): Promise<void> {
    return this.loadModuleList().then(() => this.askForHelpOf(this.listedDates));
  }

  private askForHelpOf(before: ModuleDates | undefined): void {
    this.noteListed();
    // Without a list from before the upload, as after a first load that failed, every module of the page would pass
    // for one it brought; nor on the page left in the meantime.
    if (!before || !this.pageListLoaded() || this.destroyed) return;
    const uploaded = uploadedModules(before, this.pageModules());
    if (!uploaded.length) return;
    this.dialog
      .open<ModuleHelpDialogComponent, ModuleHelpDialogData, ModuleHelpChange[] | false>(ModuleHelpDialogComponent, {
        data: {
          afterUpload: true,
          modules: uploaded.map(module => ({
            key: module.key,
            name: module.metadata.name,
            version: module.metadata.version,
            helpUrl: module.helpUrl,
            suggested: suggestedHelpUrl(module)
          }))
        }
      })
      .afterClosed()
      .pipe(
        filter((changes): changes is ModuleHelpChange[] => Array.isArray(changes) && changes.length > 0),
        switchMap(changes => this.backendService.setModuleHelpUrls(changes)),
        filter(Boolean),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(() => this.loadModuleList());
  }

  /** Notes when the page's modules were stored, once they came from the server. */
  private noteListed(): void {
    if (this.pageListLoaded()) this.listedDates = moduleDates(this.pageModules());
  }

  deleteFiles(): void {
    const content = (this.selectedModules.length > 1) ?
      this.translateService
        .instant('modules.delete-modules', { count: this.selectedModules.length }) :
      this.translateService
        .instant('modules.delete-module');
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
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
