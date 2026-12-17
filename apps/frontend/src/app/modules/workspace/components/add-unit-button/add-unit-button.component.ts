import { AccessLevel, compareText } from '@studio-lite/shared-code';
import {
  Component, OnDestroy, Input, inject
} from '@angular/core';
import { CreateUnitDto, UnitInListDto } from '@studio-lite-lib/api-dto';
import {
  finalize, lastValueFrom, map, Subject, Subscription
} from 'rxjs';
import { UntypedFormGroup } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatMenuTrigger, MatMenu, MatMenuItem } from '@angular/material/menu';
import { MatButton } from '@angular/material/button';
import { SelectUnitComponent, SelectUnitData } from '../select-unit/select-unit.component';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';
import { NewUnitComponent } from '../new-unit/new-unit.component';
import { AppService } from '../../../../services/app.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import {
  RequestMessageComponent
} from '../../../../components/request-message/request-message.component';
import { SelectUnitDirective } from '../../directives/select-unit.directive';
import { NewUnitData } from '../../models/new-unit.interface';
import { WrappedIconComponent } from '../../../../components/wrapped-icon/wrapped-icon.component';
import { ChangeResultService } from '../../../../services/change-result.service';
import { unitGroupAsWritten } from '../../utils/unit-group.utils';

/**
 * Adding units: a new one, a copy of an existing one, or units imported from a file. All three end
 * in the same list, which is why they sit in one menu.
 */
@Component({
  selector: 'studio-lite-add-unit-button',
  templateUrl: './add-unit-button.component.html',
  styleUrls: ['./add-unit-button.component.scss'],
  imports: [
    MatButton,
    MatMenuTrigger,
    MatTooltip,
    WrappedIconComponent,
    MatMenu,
    MatMenuItem,
    MatIcon,
    TranslateModule
  ]
})
export class AddUnitButtonComponent extends SelectUnitDirective implements OnDestroy {
  /** The ladder, for the template's thresholds. */
  protected readonly AccessLevel = AccessLevel;
  ngUnsubscribe = new Subject<void>();
  private uploadSubscription: Subscription | null = null;

  @Input() selectedUnitId!: number;
  @Input() disabled!: boolean;
  private changeResult = inject(ChangeResultService);
  private unitLock = inject(UnitLockService);

  constructor(
    public workspaceService: WorkspaceService,
    public router: Router,
    public route: ActivatedRoute,
    private appService: AppService,
    public backendService: WorkspaceBackendService,
    private selectUnitDialog: MatDialog,
    private newUnitDialog: MatDialog,
    private translateService: TranslateService,
    private uploadReportDialog: MatDialog
  ) {
    super();
  }

  addUnitFromExisting(): void {
    this.addUnitFromExistingDialog().then(
      (unitSource: UnitInListDto | boolean) => {
        if (typeof unitSource !== 'boolean') {
          this.addUnitDialog({
            title: this.translateService.instant('workspace.copy-new-unit'),
            subTitle: `${this.translateService.instant(
              'workspace.copy-from'
            )} ${unitSource.key}${
              unitSource.name ? ` - ${unitSource.name}` : ''
            }`,
            key: unitSource.key,
            label: unitSource.name || '',
            groups: this.workspaceService.workspaceSettings.unitGroups || []
          }).then((createUnitDto: CreateUnitDto | boolean) => {
            if (typeof createUnitDto !== 'boolean') {
              this.appService.dataLoading = true;
              createUnitDto.createFrom = unitSource.id;
              createUnitDto.createFromKey = unitSource.key;
              this.backendService
                .addUnit(
                  this.workspaceService.selectedWorkspaceId,
                  createUnitDto
                )
                .subscribe(respOk => {
                  this.changeResult.show(
                    !!respOk,
                    'workspace.unit-added',
                    'workspace.unit-not-added',
                    'workspace.error'
                  );
                  if (respOk) this.showCreated(respOk, createUnitDto.groupName);
                  this.appService.dataLoading = false;
                });
            }
          });
        }
      }
    );
  }

  addUnit() {
    this.addUnitDialog({
      title: this.translateService.instant('workspace.new-unit'),
      subTitle: '',
      key: '',
      label: '',
      groups: this.workspaceService.workspaceSettings.unitGroups || []
    }).then((createUnitDto: CreateUnitDto | boolean) => {
      if (typeof createUnitDto !== 'boolean') {
        this.appService.dataLoading = true;
        createUnitDto.player =
          this.workspaceService.workspaceSettings.defaultPlayer;
        createUnitDto.editor =
          this.workspaceService.workspaceSettings.defaultEditor;
        createUnitDto.schemer =
          this.workspaceService.workspaceSettings.defaultSchemer;
        this.backendService
          .addUnit(this.workspaceService.selectedWorkspaceId, createUnitDto)
          .subscribe(respOk => {
            this.changeResult.show(!!respOk, 'workspace.unit-added', 'workspace.unit-not-added', 'workspace.error');
            if (respOk) this.showCreated(respOk, createUnitDto.groupName);
            this.appService.dataLoading = false;
          });
      }
    });
  }

  /** Lists the unit just created and opens it, for editing: no one else can edit it yet (#2459). */
  private showCreated(unitId: number, groupName: string | undefined): void {
    this.addUnitGroup(groupName);
    this.unitLock.editWhenOpened(unitId);
    this.updateUnitList(unitId);
  }

  private addUnitGroup(newGroup: string | undefined) {
    if (
      newGroup &&
      this.workspaceService.workspaceSettings.unitGroups &&
      this.workspaceService.workspaceSettings.unitGroups.indexOf(newGroup) < 0
    ) {
      this.workspaceService.workspaceSettings.unitGroups.push(newGroup);
      // the group select lists them as the API sorts them (#1872)
      this.workspaceService.workspaceSettings.unitGroups.sort(compareText);
      // The new unit is selected meanwhile, and a workspace built for it asks for the settings only once these
      // are saved (#2243). The group alone, as "Gruppen verwalten" adds one: with all the settings it was for the
      // group admin only (#2566).
      this.workspaceService.beginSettingsSave();
      this.backendService
        .addUnitGroup(this.workspaceService.selectedWorkspaceId, newGroup)
        .pipe(finalize(() => this.workspaceService.endSettingsSave()))
        .subscribe(isOK => {
          this.changeResult.show(isOK, 'workspace.group-saved', 'workspace.group-not-saved', 'workspace.error');
        });
    }
  }

  private async addUnitFromExistingDialog(): Promise<UnitInListDto | boolean> {
    const routingOk = await this.selectUnit(0);
    if (routingOk) {
      const dialogRef = this.selectUnitDialog.open(SelectUnitComponent, {
        width: '800px',
        height: '700px',
        data: <SelectUnitData>{
          title: this.translateService.instant('workspace.new-copy-unit'),
          buttonLabel: this.translateService.instant('continue'),
          fromOtherWorkspacesToo: true,
          multiple: false,
          selectedUnitId: this.selectedUnitId
        }
      });
      return lastValueFrom(
        dialogRef.afterClosed().pipe(
          map(dialogResult => {
            if (typeof dialogResult !== 'undefined') {
              const dialogComponent = dialogRef.componentInstance;
              if (
                dialogResult !== false &&
                dialogComponent.selectedUnitIds.length === 1
              ) {
                return <UnitInListDto>{
                  id: dialogComponent.selectedUnitIds[0],
                  key: dialogComponent.selectedUnitKey,
                  name: dialogComponent.selectedUnitName
                };
              }
            }
            return false;
          })
        )
      );
    }
    return false;
  }

  private async addUnitDialog(
    newUnitData: NewUnitData
  ): Promise<CreateUnitDto | boolean> {
    const routingOk = await this.selectUnit(0);
    if (routingOk) {
      const dialogRef = this.newUnitDialog.open(NewUnitComponent, {
        width: '500px',
        data: newUnitData
      });
      return lastValueFrom(
        dialogRef.afterClosed().pipe(
          map(dialogResult => {
            if (typeof dialogResult !== 'undefined') {
              if (dialogResult !== false) {
                const typedGroup: string = (<UntypedFormGroup>dialogResult).get('groupDirect')?.value || '';
                return <CreateUnitDto>{
                  key: (<UntypedFormGroup>dialogResult)
                    .get('key')
                    ?.value.trim(),
                  name: (<UntypedFormGroup>dialogResult).get('label')?.value,
                  // a group there is, typed in another case, as it is written there (#2566)
                  groupName:
                    (typedGroup && unitGroupAsWritten(newUnitData.groups, typedGroup)) ||
                    (<UntypedFormGroup>dialogResult).get('groupSelect')
                      ?.value ||
                    ''
                };
              }
            }
            return false;
          })
        )
      );
    }
    return false;
  }

  onFileSelected(targetElement: EventTarget | null) {
    if (targetElement) {
      const inputElement = targetElement as HTMLInputElement;
      if (inputElement.files && inputElement.files.length > 0) {
        this.appService.dataLoading = true;
        this.uploadSubscription = this.backendService
          .uploadUnits(
            this.workspaceService.selectedWorkspaceId,
            inputElement.files
          )
          .subscribe(uploadStatus => {
            if (typeof uploadStatus === 'number') {
              if (uploadStatus < 0) {
                this.appService.dataLoading = false;
              } else {
                this.appService.dataLoading = uploadStatus;
              }
            } else {
              this.appService.dataLoading = false;
              if (uploadStatus.messages && uploadStatus.messages.length > 0) {
                const dialogRef = this.uploadReportDialog.open(
                  RequestMessageComponent,
                  {
                    width: '500px',
                    data: uploadStatus
                  }
                );
                dialogRef.afterClosed().subscribe(() => {
                  this.resetUpload();
                  this.updateUnitList();
                });
              } else {
                this.resetUpload();
                this.updateUnitList();
              }
            }
          });
        // The files are in the request already. Without this, choosing the same file again raised no
        // change, and an upload that had failed could not be retried with it (#1994).
        inputElement.value = '';
      }
    }
  }

  resetUpload() {
    if (this.uploadSubscription !== null) {
      this.uploadSubscription.unsubscribe();
      this.uploadSubscription = null;
    }
  }

  ngOnDestroy(): void {
    if (this.uploadSubscription !== null) {
      this.uploadSubscription.unsubscribe();
    }
    // The upload cancelled above cannot take the spinner down any more (#2105)
    this.appService.dataLoading = false;
  }
}
