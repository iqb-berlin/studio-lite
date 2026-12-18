import { Component, OnDestroy } from '@angular/core';
import { AccessLevel } from '@studio-lite/shared-code';
import { RequestReportDto, UnitDownloadSettingsDto, UnitMetadataReportDto } from '@studio-lite-lib/api-dto';
import { MessageDialogComponent, MessageDialogData, MessageType } from '@studio-lite-lib/iqb-components';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDivider } from '@angular/material/divider';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatButton } from '@angular/material/button';
import {
  lastValueFrom, map, Subject, takeUntil
} from 'rxjs';
import { HttpParams } from '@angular/common/http';
import { WorkspaceService } from '../../services/workspace.service';
import { GroupManageComponent } from '../group-manage/group-manage.component';
import { ReviewsComponent } from '../reviews/reviews.component';
import { WorkspaceUserListComponent } from '../workspace-user-list/workspace-user-list.component';
import { ExportUnitComponent } from '../export-unit/export-unit.component';
import { MoveUnitComponent } from '../move-unit/move-unit.component';
import {
  RequestMessageComponent
} from '../../../../components/request-message/request-message.component';
import {
  EditWorkspaceSettingsComponent
} from '../../../../components/edit-workspace-settings/edit-workspace-settings.component';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { UnitDownloadService } from '../../services/unit-download.service';
import { MoveUnitData } from '../../models/move-unit-data.interface';
import { ShowMetadataComponent } from '../show-metadata/show-metadata.component';
import { TableViewComponent } from '../../../metadata/components/table-view/table-view.component';
import { MetadataService } from '../../../metadata/services/metadata.service';
import { PrintUnitsDialogComponent } from '../print-units-dialog/print-units-dialog.component';
import { CodingReportComponent } from '../coding-report/coding-report.component';
import { ExportCodingBookComponent } from '../export-coding-book/export-coding-book.component';
import { WrappedIconComponent } from '../../../../components/wrapped-icon/wrapped-icon.component';
import { RequestMessageDirective } from '../../directives/request-message.directive';
import { SelectUnitComponent, SelectUnitData } from '../select-unit/select-unit.component';
import { closeWhenLeft } from '../../utils/close-when-left.utils';

/**
 * The menu of everything that can be done to the selected units: moving and copying them, changing
 * their group and state, submitting them to a drop box, exporting them, and the workspace settings.
 *
 * Most of those act on many units at once and report back per unit, which is what
 * {@link RequestMessageDirective} underneath handles -- an act can succeed for some units and fail
 * for others.
 */
@Component({
  selector: 'studio-lite-edit-unit-button',
  templateUrl: './edit-unit-button.component.html',
  styleUrls: ['./edit-unit-button.component.scss'],
  imports: [MatButton, MatMenuTrigger, MatTooltip, WrappedIconComponent, MatMenu, MatMenuItem, MatIcon, MatDivider,
    TranslateModule]
})
export class EditUnitButtonComponent extends RequestMessageDirective implements OnDestroy {
  /** The ladder, for the template's thresholds. */
  protected readonly AccessLevel = AccessLevel;
  ngUnsubscribe: Subject<void> = new Subject<void>();
  constructor(
    public workspaceService: WorkspaceService,
    public router: Router,
    public route: ActivatedRoute,
    public snackBar: MatSnackBar,
    public selectUnitDialog: MatDialog,
    public backendService: WorkspaceBackendService,
    public uploadReportDialog: MatDialog,
    public translateService: TranslateService,
    private editSettingsDialog: MatDialog,
    private appBackendService: AppBackendService,
    private messageDialog: MatDialog,
    private showUsersDialog: MatDialog,
    private groupDialog: MatDialog,
    private reviewsDialog: MatDialog,
    private showMetadataDialog: MatDialog,
    private metadataService: MetadataService,
    private codingReportDialog: MatDialog,
    private unitDownload: UnitDownloadService
  ) {
    super();
  }

  async settings(): Promise<void> {
    const dialogRef = this.editSettingsDialog.open(EditWorkspaceSettingsComponent, {
      width: '900px',
      data: {
        settings: this.workspaceService.workspaceSettings,
        selectedRow: { id: this.workspaceService.selectedWorkspaceId }
      }
    });
    const result = await lastValueFrom(dialogRef.afterClosed());
    if (!result) return;
    const profileChanged = (result.unitMDProfile !== this.workspaceService.workspaceSettings.unitMDProfile) ||
      (result.itemMDProfile !== this.workspaceService.workspaceSettings.itemMDProfile);
    // Another profile leaves the open unit first, and the workspace is built anew without it. Marked before
    // that, it asks for its settings only once these are saved: asked for during the save, the server could
    // answer with the ones before, and they replaced the new (#2243).
    this.workspaceService.beginSettingsSave();
    try {
      if (profileChanged && !await this.selectUnit(0)) return;
      const isOK = await lastValueFrom(this.appBackendService.setWorkspaceSettings(
        this.workspaceService.selectedWorkspaceId, { ...this.workspaceService.workspaceSettings, ...result }
      ));
      if (isOK) {
        // taken over only once saved: refused, they stayed in force, and the next save took them along (#2502)
        this.workspaceService.updateWorkspaceSettings(result);
        this.snackBar.open(
          this.translateService.instant('workspace.settings-saved'),
          '',
          { duration: 1000 }
        );
      } else {
        this.snackBar.open(
          this.translateService.instant('workspace.settings-not-saved'),
          this.translateService.instant('workspace.error'),
          { duration: 3000 }
        );
      }
    } finally {
      this.workspaceService.endSettingsSave();
    }
  }

  async moveOrCopyUnit(moveOnly: boolean): Promise<void> {
    const dialogRef = this.selectUnitDialog
      .open(MoveUnitComponent, {
        width: '800px',
        height: '700px',
        data: <MoveUnitData>{
          title: moveOnly ?
            this.translateService.instant('workspace.move-units') :
            this.translateService.instant('workspace.copy-units'),
          subtitle: moveOnly ? this.translateService.instant('workspace.unit-dropbox-history-deleted') : '',
          commentsOption: !moveOnly,
          buttonLabel: moveOnly ?
            this.translateService.instant('workspace.move') :
            this.translateService.instant('workspace.copy'),
          currentWorkspaceId: this.workspaceService.selectedWorkspaceId,
          excludeLocked: moveOnly
        }
      });

    dialogRef.afterClosed()
      .subscribe(async result => {
        if (typeof result !== 'undefined' && result !== false) {
          const dialogComponent = dialogRef.componentInstance;
          if (dialogComponent.targetWorkspace > 0) {
            if (moveOnly) {
              // "Cancel" in the question about the open unit's changes cancels the move as a whole (#2583)
              if (!await this.selectUnit(0)) return;
              this.backendService.moveUnits(
                this.workspaceService.selectedWorkspaceId,
                dialogComponent.selectedUnits,
                dialogComponent.targetWorkspace
              ).subscribe(uploadStatus => {
                this.moveOrCopyUnitSubscription(uploadStatus, moveOnly);
              });
            } else {
              this.backendService.copyUnits(
                dialogComponent.targetWorkspace,
                dialogComponent.selectedUnits,
                dialogComponent.copyComments
              ).subscribe(uploadStatus => {
                this.moveOrCopyUnitSubscription(uploadStatus, moveOnly);
              });
            }
          }
        }
      });
  }

  moveOrCopyUnitSubscription(uploadStatus: boolean | RequestReportDto, moveOnly: boolean): void {
    if (typeof uploadStatus === 'boolean') {
      // Whole sentences, not a verb put into one: the word order differs between languages (#2178).
      this.snackBar.open(
        this.translateService.instant(moveOnly ? 'workspace.units-not-moved' : 'workspace.units-not-copied'),
        this.translateService.instant('workspace.error'),
        { duration: 3000 }
      );
    } else if (uploadStatus.messages && uploadStatus.messages.length > 0) {
      const dialogRef2 = this.uploadReportDialog.open(RequestMessageComponent, {
        width: '500px',
        data: uploadStatus
      });
      dialogRef2.afterClosed()
        .subscribe(() => {
          this.updateUnitList();
        });
    } else {
      this.snackBar.open(
        this.translateService.instant(moveOnly ? 'workspace.units-moved' : 'workspace.units-copied'),
        '',
        { duration: 5000 }
      );
      this.updateUnitList();
    }
  }

  exportUnit(): void {
    if (Object.keys(this.workspaceService.unitList).length > 0) {
      const dialogRef = this.selectUnitDialog.open(ExportUnitComponent, {
        width: '1000px',
        data: {

        }
      });
      dialogRef.afterClosed().subscribe((result: UnitDownloadSettingsDto | boolean) => {
        if (result) {
          // the download outlasts the menu, which opening a unit from the workspace builds anew (#2480)
          this.unitDownload.download(this.workspaceService.selectedWorkspaceId, result as UnitDownloadSettingsDto);
        }
      });
    } else {
      this.messageDialog.open(MessageDialogComponent, {
        width: '400px',
        data: <MessageDialogData>{
          title: this.translateService.instant('unit-download.dialog.title'),
          content: this.translateService.instant('workspace.no-units'),
          type: MessageType.error
        }
      });
    }
  }

  printUnits(): void {
    if (Object.keys(this.workspaceService.unitList).length > 0) {
      const dialogRef = this.selectUnitDialog.open(PrintUnitsDialogComponent, {
        width: '1000px'
      });

      dialogRef.afterClosed()
        .subscribe(result => {
          if (result) {
            const url = this.router
              .serializeUrl(this.router
                .createUrlTree(['/print'], {
                  queryParams: {
                    printPreviewHeight: result.printPreviewHeight,
                    printOptions: result.printOptions,
                    unitIds: result.unitIds,
                    workspaceId: this.workspaceService.selectedWorkspaceId,
                    workspaceGroupId: this.workspaceService.groupId
                  }
                }));
            window.open(`#${url}`, '_blank');
          }
        });
    }
  }

  private async submitUnitsDialog(): Promise<number[] | boolean> {
    const dialogRef = this.selectUnitDialog.open(SelectUnitComponent, {
      width: '800px',
      height: '700px',
      data: <SelectUnitData>{
        title: this.translateService.instant('workspace.submit-units-title'),
        buttonLabel: this.translateService.instant('workspace.submit-units'),
        fromOtherWorkspacesToo: false,
        multiple: true,
        selectedUnitId: this.workspaceService.selectedUnit$.getValue(),
        excludeLocked: true
      }
    });
    return this.handleSelectUnitDialogResult(dialogRef);
  }

  private async handleSelectUnitDialogResult(
    dialogRef: MatDialogRef<SelectUnitComponent>
  ): Promise<number[] | boolean> {
    return lastValueFrom(dialogRef.afterClosed()
      .pipe(
        map(async dialogResult => {
          if (typeof dialogResult !== 'undefined') {
            const dialogComponent = dialogRef.componentInstance;
            if (dialogResult !== false && dialogComponent.selectedUnitIds.length > 0) {
              // "Cancel" in the question about the open unit's changes cancels it as a whole (#2583)
              if (!await this.selectUnit(0)) return false;
              return dialogComponent.selectedUnitIds;
            }
          }
          return false;
        })
      ));
  }

  private async returnSubmittedUnitsDialog(): Promise<number[] | boolean> {
    const dialogRef = this.selectUnitDialog.open(SelectUnitComponent, {
      width: '800px',
      height: '700px',
      data: <SelectUnitData>{
        title: this.translateService.instant('workspace.return-submitted-units-title'),
        buttonLabel: this.translateService.instant('workspace.return-submitted-units'),
        fromOtherWorkspacesToo: false,
        multiple: true,
        selectedUnitId: this.workspaceService.selectedUnit$.getValue(),
        queryParams: (new HttpParams())
          .append('targetWorkspaceId', this.workspaceService.selectedWorkspaceId.toString())
          .append('filterTargetWorkspaceId', true),
        excludeLocked: true
      }
    });
    return this.handleSelectUnitDialogResult(dialogRef);
  }

  async returnSubmittedUnits(): Promise<void> {
    this.returnSubmittedUnitsDialog().then((units: number[] | boolean) => {
      if (typeof units !== 'boolean' && units.length && this.workspaceService.hasDroppedUnits) {
        this.backendService.returnSubmittedUnits(
          this.workspaceService.selectedWorkspaceId,
          units
        ).subscribe(
          uploadStatus => {
            this.showRequestMessage(uploadStatus, 'workspace.units-not-returned', 'workspace.units-returned');
          });
      }
    });
  }

  async submitUnits(): Promise<void> {
    this.submitUnitsDialog().then((units: number[] | boolean) => {
      const dropBox = this.workspaceService.dropBox();
      if (typeof units !== 'boolean' && units.length && dropBox) {
        this.backendService.submitUnits(
          this.workspaceService.selectedWorkspaceId,
          dropBox.id,
          units
        ).subscribe(
          uploadStatus => {
            this.showRequestMessage(uploadStatus, 'workspace.units-not-submitted', 'workspace.units-submitted');
          });
      }
    });
  }

  showMetadata(): void {
    if (Object.keys(this.workspaceService.unitList).length > 0) {
      this.selectUnitDialog.open(ShowMetadataComponent, {
        width: '800px'
      }).afterClosed()
        .subscribe(res => {
          if (!res) return;
          // Load the report column definitions up front, so the report shows metadata
          // even if no unit metadata tab was opened in this session.
          const settings = this.workspaceService.workspaceSettings;
          this.metadataService
            .loadProfileColumns(settings?.unitMDProfile, settings?.itemMDProfile)
            .then(failedProfileUrls => this.metadataService.createMetadataReport(res.selectedUnits)
              .subscribe((units: UnitMetadataReportDto[] | boolean) => {
                // a failed report is false; the interceptor reports the failure (#1994)
                if (!Array.isArray(units)) return;
                this.showMetadataDialog.open(TableViewComponent, {
                  width: '80%',
                  height: '80%',
                  data: {
                    units,
                    // the report lacks the columns of these profiles (#2002)
                    warning: failedProfileUrls
                      .map(profileUrl => this.translateService.instant('workspace.profile-not-loaded', { profileUrl }))
                      .join('\n')
                  },
                  autoFocus: false
                });
              }));
        });
    }
  }

  exportCodingBook():void {
    if (Object.keys(this.workspaceService.unitList).length > 0) {
      this.selectUnitDialog.open(ExportCodingBookComponent, {
        width: '900px',
        autoFocus: false
      });
    }
  }

  showCodingReport(): void {
    if (Object.keys(this.workspaceService.unitList).length > 0) {
      this.codingReportDialog.open(CodingReportComponent, {
        width: '80%',
        minHeight: '80%',
        autoFocus: false
      });
    }
  }

  userList(): void {
    this.backendService.getUsersList(this.workspaceService.selectedWorkspaceId).subscribe(dataResponse => {
      if (dataResponse !== false) {
        this.showUsersDialog.open(WorkspaceUserListComponent, {
          width: '800px',
          data: {
            title: this.translateService
              .instant('workspace.user-list', { workspace: this.workspaceService.selectedWorkspaceName }),
            users: dataResponse
          }
        });
      }
    });
  }

  reviews(): void {
    closeWhenLeft(this.reviewsDialog.open(ReviewsComponent, {
      width: '1400px',
      // asked by the guards of the workspace's routes instead, before the navigation goes through (#2501)
      closeOnNavigation: false
    }));
  }

  async manageGroups() {
    const routingOk = await this.selectUnit(0);
    if (routingOk) {
      const dialogRef = this.groupDialog.open(GroupManageComponent, {
        width: '1400px',
        // asked by the guards of the workspace's routes instead, before the navigation goes through (#2501)
        closeOnNavigation: false
      });
      closeWhenLeft(dialogRef);
      // closed by a navigation away, the menu is gone with the workspace, and a list loaded now could lead back (#2480)
      dialogRef.afterClosed().pipe(takeUntil(this.ngUnsubscribe)).subscribe(() => {
        this.updateUnitList();
      });
    }
  }

  // a list asked for after an act is of the workspace left, or of the one built anew around the unit opened:
  // arriving later, it would show in the workspace left, or lead back into it (#2480)
  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
