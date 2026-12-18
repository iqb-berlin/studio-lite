import { AccessLevel } from '@studio-lite/shared-code';
import { signal, WritableSignal } from '@angular/core';
import { By } from '@angular/platform-browser';
import {
  ComponentFixture, fakeAsync, flush, TestBed
} from '@angular/core/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslateModule } from '@ngx-translate/core';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, ActivatedRoute } from '@angular/router';
import {
  BehaviorSubject, NEVER, of, Subject
} from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import {
  RequestReportDto, UnitDownloadSettingsDto, UnitInListDto, UnitMetadataReportDto, UsersInWorkspaceDto,
  WorkspaceSettingsDto
} from '@studio-lite-lib/api-dto';
import { MessageDialogComponent } from '@studio-lite-lib/iqb-components';
import {
  EditWorkspaceSettingsComponent
} from '../../../../components/edit-workspace-settings/edit-workspace-settings.component';
import { ExportUnitComponent } from '../export-unit/export-unit.component';
import { environment } from '../../../../../environments/environment';
import { EditUnitButtonComponent } from './edit-unit-button.component';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { UnitDownloadService } from '../../services/unit-download.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { MetadataService } from '../../../metadata/services/metadata.service';
import { MoveUnitComponent } from '../move-unit/move-unit.component';
import { RequestMessageComponent } from '../../../../components/request-message/request-message.component';
import { SelectUnitComponent } from '../select-unit/select-unit.component';
import { ShowMetadataComponent } from '../show-metadata/show-metadata.component';
import { TableViewComponent } from '../../../metadata/components/table-view/table-view.component';
import { WorkspaceUserListComponent } from '../workspace-user-list/workspace-user-list.component';
import { GroupManageComponent } from '../group-manage/group-manage.component';
import { ReviewsComponent } from '../reviews/reviews.component';
import { PrintUnitsDialogComponent } from '../print-units-dialog/print-units-dialog.component';

describe('EditUnitButtonComponent', () => {
  let component: EditUnitButtonComponent;
  let fixture: ComponentFixture<EditUnitButtonComponent>;
  let mockWorkspaceService: DeepMocked<WorkspaceService>;
  let mockWorkspaceBackendService: DeepMocked<WorkspaceBackendService>;
  let mockUnitDownload: DeepMocked<UnitDownloadService>;
  let mockAppBackendService: DeepMocked<AppBackendService>;
  let mockMetadataService: DeepMocked<MetadataService>;
  let mockDialog: DeepMocked<MatDialog>;
  let mockRouter: DeepMocked<Router>;
  let mockActivatedRoute: DeepMocked<ActivatedRoute>;
  let userAccessLevel: WritableSignal<AccessLevel>;
  let settingsSaving: WritableSignal<boolean>;

  // Some dialog results reach the backend calls through native async/await, which fakeAsync cannot
  // flush (the specs compile to es2020); a macrotask runs only after every pending promise callback.
  const settle = (): Promise<void> => new Promise(resolve => { setTimeout(resolve); });

  beforeEach(async () => {
    userAccessLevel = signal(AccessLevel.Guest);
    settingsSaving = signal(false);
    mockWorkspaceService = createMock<WorkspaceService>({
      // what the template compares the user's level against: only the spec of the menu raises it (#2379)
      userAccessLevel,
      settingsSaving,
      isWorkspaceGroupAdmin: true,
      selectedWorkspaceName: 'Test Workspace',
      selectedWorkspaceId: 1,
      workspaceSettings: {
        unitMDProfile: 'profile',
        itemMDProfile: 'profile',
        defaultEditor: 'editor',
        defaultPlayer: 'player',
        defaultSchemer: 'schemer',
        unitGroups: []
      } as WorkspaceSettingsDto,
      selectedUnit$: new BehaviorSubject<number>(0),
      unitList: {}
    });
    // the settings change in place, as the service changes them
    mockWorkspaceService.updateWorkspaceSettings = jest.fn(changes => {
      Object.assign(mockWorkspaceService.workspaceSettings, changes);
    });
    mockWorkspaceBackendService = createMock<WorkspaceBackendService>();
    mockUnitDownload = createMock<UnitDownloadService>();
    mockAppBackendService = createMock<AppBackendService>({
      setWorkspaceSettings: jest.fn().mockReturnValue(of(true))
    });
    mockMetadataService = createMock<MetadataService>();
    mockDialog = createMock<MatDialog>();
    mockRouter = createMock<Router>();
    mockActivatedRoute = createMock<ActivatedRoute>({
      root: createMock<ActivatedRoute>()
    });

    await TestBed.configureTestingModule({
      imports: [
        MatTooltipModule,
        MatSnackBarModule,
        MatDialogModule,
        MatIconModule,
        MatMenuModule,
        MatDividerModule,
        TranslateModule.forRoot(),
        EditUnitButtonComponent
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        },
        { provide: WorkspaceService, useValue: mockWorkspaceService },
        { provide: WorkspaceBackendService, useValue: mockWorkspaceBackendService },
        { provide: UnitDownloadService, useValue: mockUnitDownload },
        { provide: AppBackendService, useValue: mockAppBackendService },
        { provide: MetadataService, useValue: mockMetadataService },
        { provide: MatDialog, useValue: mockDialog },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockActivatedRoute }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EditUnitButtonComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('exportUnit', () => {
    const buildSettings = (format: 'json' | 'xml'): UnitDownloadSettingsDto => ({
      unitIdList: [1],
      exportFormat: format,
      addPlayers: false,
      addComments: false,
      addRichNotes: false,
      addTestTakersReview: 0,
      addTestTakersMonitor: 0,
      addTestTakersHot: 0,
      passwordLess: false,
      bookletSettings: []
    });

    beforeEach(() => {
      mockWorkspaceService.unitList = { 1: {} } as unknown as typeof mockWorkspaceService.unitList;
    });

    // The download is left to a service: opening a unit from the workspace builds the menu anew, and the export
    // went on (#2480).
    it('should leave the download of the units with the settings of the dialog to the download service', () => {
      const settings = buildSettings('xml');
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<ExportUnitComponent>>({
        afterClosed: () => of(settings)
      }));

      component.exportUnit();

      expect(mockUnitDownload.download).toHaveBeenCalledWith(mockWorkspaceService.selectedWorkspaceId, settings);
      expect(mockWorkspaceBackendService.downloadUnits).not.toHaveBeenCalled();
    });
  });

  describe('the unit list loaded anew after an act', () => {
    let groups: Subject<string[]>;

    beforeEach(() => {
      groups = new Subject<string[]>();
      mockWorkspaceBackendService.getUnitGroups.mockReturnValue(groups);
      mockWorkspaceBackendService.getUnitList.mockReturnValue(of([{ id: 3 } as UnitInListDto]));
    });

    // A list arriving after the workspace was left showed there, or led back into it when it was empty (#2480).
    it('should be dropped when the workspace is left while it loads', () => {
      component.updateUnitList();

      fixture.destroy();
      groups.next(['A']);

      expect(mockWorkspaceBackendService.getUnitList).not.toHaveBeenCalled();
      expect(mockWorkspaceService.resetUnitList).not.toHaveBeenCalled();
    });

    // Managing the groups and moving units leave the open unit first, which builds the workspace anew, and ask for
    // the list only then.
    it('should still be loaded when asked for after the workspace was built anew', () => {
      fixture.destroy();

      component.updateUnitList();
      groups.next(['A']);

      expect(mockWorkspaceService.resetUnitList).toHaveBeenCalledWith([{ id: 3 }]);
    });
  });

  it('should update workspace settings and call backend when settings dialog is closed with result', async () => {
    const mockSettings: WorkspaceSettingsDto = {
      defaultEditor: 'new-editor',
      defaultPlayer: 'new-player',
      defaultSchemer: 'new-schemer',
      stableModulesOnly: false,
      unitMDProfile: 'new-profile',
      itemMDProfile: 'new-profile',
      states: [],
      hiddenRoutes: ['editor'],
      richNoteTags: [],
      unitGroups: []
    };

    mockDialog.open.mockReturnValue(createMock<MatDialogRef<EditWorkspaceSettingsComponent>>({
      afterClosed: () => of(mockSettings)
    }));

    await component.settings();

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockRouter.navigate).toHaveBeenCalledWith(
      ['a/1'],
      { relativeTo: mockActivatedRoute.root }
    );
    expect(mockWorkspaceService.workspaceSettings).toEqual(expect.objectContaining(mockSettings));
    expect(mockAppBackendService.setWorkspaceSettings).toHaveBeenCalledWith(
      mockWorkspaceService.selectedWorkspaceId,
      mockWorkspaceService.workspaceSettings
    );
  });

  describe('settings', () => {
    const closeSettingsWith = (result: WorkspaceSettingsDto | undefined): void => {
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<EditWorkspaceSettingsComponent>>({
        afterClosed: () => of(result)
      }));
    };
    const changedEditor = (): WorkspaceSettingsDto => ({
      ...mockWorkspaceService.workspaceSettings, defaultEditor: 'new-editor'
    });

    it('should save nothing when the settings dialog is dismissed', async () => {
      closeSettingsWith(undefined);

      await component.settings();

      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockAppBackendService.setWorkspaceSettings).not.toHaveBeenCalled();
    });

    it('should keep the unit open when the metadata profiles stay the same', async () => {
      closeSettingsWith(changedEditor());

      await component.settings();

      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockAppBackendService.setWorkspaceSettings).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ defaultEditor: 'new-editor' })
      );
    });

    it('should save no new metadata profile when the open unit cannot be left', async () => {
      mockRouter.navigate.mockResolvedValue(false);
      closeSettingsWith({ ...mockWorkspaceService.workspaceSettings, itemMDProfile: 'other-profile' });

      await component.settings();

      expect(mockAppBackendService.setWorkspaceSettings).not.toHaveBeenCalled();
      expect(mockWorkspaceService.workspaceSettings.itemMDProfile).toBe('profile');
    });

    // #2243: the unit left for another profile, the workspace is built anew and asks for its settings. Asked
    // for while they were saved, they came back as they were before.
    describe('counted as a save of the settings', () => {
      let saves = 0;

      beforeEach(() => {
        saves = 0;
        mockWorkspaceService.beginSettingsSave.mockImplementation(() => { saves += 1; });
        mockWorkspaceService.endSettingsSave.mockImplementation(() => { saves -= 1; });
      });

      it('should count from before the unit is left until the save has ended', async () => {
        const savesOnLeaving: number[] = [];
        mockRouter.navigate.mockImplementation(() => {
          savesOnLeaving.push(saves);
          return Promise.resolve(true);
        });
        const answer = new Subject<boolean>();
        mockAppBackendService.setWorkspaceSettings.mockReturnValue(answer);
        closeSettingsWith({ ...mockWorkspaceService.workspaceSettings, unitMDProfile: 'other-profile' });

        const settingsDone = component.settings();
        await settle();

        expect(savesOnLeaving).toEqual([1]);
        expect(saves).toBe(1);
        answer.next(true);
        answer.complete();
        await settingsDone;
        expect(saves).toBe(0);
      });

      it('should end the count when the open unit cannot be left', async () => {
        mockRouter.navigate.mockResolvedValue(false);
        closeSettingsWith({ ...mockWorkspaceService.workspaceSettings, unitMDProfile: 'other-profile' });

        await component.settings();

        expect(mockWorkspaceService.beginSettingsSave).toHaveBeenCalledTimes(1);
        expect(saves).toBe(0);
      });
    });

    it('should say when the backend refuses the settings', async () => {
      mockAppBackendService.setWorkspaceSettings.mockReturnValue(of(false));
      const snackBarOpen = jest.spyOn(component.snackBar, 'open');
      closeSettingsWith(changedEditor());

      await component.settings();

      expect(snackBarOpen).toHaveBeenCalledWith('workspace.settings-not-saved', 'workspace.error', { duration: 3000 });
    });

    // Opened while settings were saved, the dialog showed them as before that save, and saving them set those
    // back (#2502)
    it('should not be offered while settings are being saved (#2502)', () => {
      userAccessLevel.set(AccessLevel.Maintainer);
      fixture.debugElement.query(By.directive(MatMenuTrigger)).injector.get(MatMenuTrigger).openMenu();
      fixture.detectChanges();
      const settingsItem = (): HTMLButtonElement | null => document.querySelector(
        '[data-cy="workspace-edit-unit-settings"]'
      );
      expect(settingsItem()?.disabled).toBe(false);

      settingsSaving.set(true);
      fixture.detectChanges();

      expect(settingsItem()?.disabled).toBe(true);
    });

    // Taken over before the save, refused settings stayed in force until the page was loaded again, and the
    // next save of the settings took them along (#2502)
    it('should keep the settings as they were when the backend refuses them (#2502)', async () => {
      mockAppBackendService.setWorkspaceSettings.mockReturnValue(of(false));
      closeSettingsWith(changedEditor());

      await component.settings();

      expect(mockAppBackendService.setWorkspaceSettings).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ defaultEditor: 'new-editor' })
      );
      expect(mockWorkspaceService.workspaceSettings.defaultEditor).toBe('editor');
    });
  });

  describe('moveOrCopyUnit', () => {
    const closeMoveDialogWith = (result: boolean | undefined, targetWorkspace: number): void => {
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<MoveUnitComponent>>({
        afterClosed: () => of(result),
        componentInstance: createMock<MoveUnitComponent>({
          targetWorkspace, selectedUnits: [3, 4], copyComments: false
        })
      }));
    };

    beforeEach(() => {
      mockRouter.navigate.mockResolvedValue(true);
      mockWorkspaceBackendService.moveUnits.mockReturnValue(of(false));
      mockWorkspaceBackendService.copyUnits.mockReturnValue(of(false));
    });

    it('should move the selected units after leaving the open unit and warn of the lost drop box history',
      async () => {
        closeMoveDialogWith(true, 2);

        component.moveOrCopyUnit(true);
        await settle();

        expect(mockDialog.open).toHaveBeenCalledWith(MoveUnitComponent, expect.objectContaining({
          data: expect.objectContaining({
            title: 'workspace.move-units',
            subtitle: 'workspace.unit-dropbox-history-deleted',
            commentsOption: false,
            buttonLabel: 'workspace.move',
            excludeLocked: true
          })
        }));
        expect(mockRouter.navigate).toHaveBeenCalledWith(['a/1'], { relativeTo: mockActivatedRoute.root });
        expect(mockWorkspaceBackendService.moveUnits).toHaveBeenCalledWith(1, [3, 4], 2);
        expect(mockWorkspaceBackendService.copyUnits).not.toHaveBeenCalled();
      });

    it('should copy the selected units with the chosen comment option and keep the unit open', async () => {
      closeMoveDialogWith(true, 2);

      component.moveOrCopyUnit(false);
      await settle();

      expect(mockDialog.open).toHaveBeenCalledWith(MoveUnitComponent, expect.objectContaining({
        data: expect.objectContaining({
          title: 'workspace.copy-units',
          subtitle: '',
          commentsOption: true,
          buttonLabel: 'workspace.copy',
          excludeLocked: false
        })
      }));
      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockWorkspaceBackendService.copyUnits).toHaveBeenCalledWith(2, [3, 4], false);
      expect(mockWorkspaceBackendService.moveUnits).not.toHaveBeenCalled();
    });

    it.each<[string, boolean | undefined, number]>([
      ['is dismissed', undefined, 2],
      ['is cancelled', false, 2],
      ['names no target workspace', true, 0]
    ])('should move nothing when the dialog %s', async (_, result, target) => {
      closeMoveDialogWith(result, target);

      component.moveOrCopyUnit(true);
      await settle();

      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockWorkspaceBackendService.moveUnits).not.toHaveBeenCalled();
    });

    it('should move nothing when the open unit cannot be left (#2583)', async () => {
      mockRouter.navigate.mockResolvedValue(false);
      closeMoveDialogWith(true, 2);

      component.moveOrCopyUnit(true);
      await settle();

      expect(mockRouter.navigate).toHaveBeenCalled();
      expect(mockWorkspaceBackendService.moveUnits).not.toHaveBeenCalled();
    });
  });

  describe('moveOrCopyUnitSubscription', () => {
    let snackBarOpen: jest.SpyInstance;
    let translate: jest.SpyInstance;

    beforeEach(() => {
      snackBarOpen = jest.spyOn(component.snackBar, 'open');
      translate = jest.spyOn(component.translateService, 'instant');
    });

    // One sentence per case: a German verb put into the English sentence read "Unit(s) verschoben" (#2178).
    it.each([[true, 'workspace.units-not-moved'], [false, 'workspace.units-not-copied']])(
      'should say that the units could not be moved (%s) or copied: %s',
      (moveOnly, message) => {
        component.moveOrCopyUnitSubscription(false, moveOnly);

        expect(translate).toHaveBeenCalledWith(message);
        expect(snackBarOpen).toHaveBeenCalledWith(message, 'workspace.error', { duration: 3000 });
        expect(mockWorkspaceBackendService.getUnitGroups).not.toHaveBeenCalled();
      });

    it.each([[true, 'workspace.units-moved'], [false, 'workspace.units-copied']])(
      'should confirm that the units were moved (%s) or copied: %s and reload the unit list',
      (moveOnly, message) => {
        component.moveOrCopyUnitSubscription({ source: 'unit-patch', messages: [] }, moveOnly);

        expect(translate).toHaveBeenCalledWith(message);
        expect(snackBarOpen).toHaveBeenCalledWith(message, '', { duration: 5000 });
        expect(mockWorkspaceBackendService.getUnitGroups).toHaveBeenCalledWith(1);
      });

    it('should show the report of units that could not be moved and reload the unit list after it', () => {
      const report: RequestReportDto = {
        source: 'unit-patch', messages: [{ objectKey: 'U1', messageKey: 'unit-patch.target-has-unit-key' }]
      };
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<RequestMessageComponent>>({
        afterClosed: () => of(undefined)
      }));

      component.moveOrCopyUnitSubscription(report, true);

      expect(mockDialog.open).toHaveBeenCalledWith(RequestMessageComponent, expect.objectContaining({ data: report }));
      expect(snackBarOpen).not.toHaveBeenCalled();
      expect(mockWorkspaceBackendService.getUnitGroups).toHaveBeenCalledWith(1);
    });
  });

  describe('submitUnits and returnSubmittedUnits', () => {
    const closeSelectDialogWith = (result: boolean | undefined, selectedUnitIds: number[]): void => {
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<SelectUnitComponent>>({
        afterClosed: () => of(result),
        componentInstance: createMock<SelectUnitComponent>({ selectedUnitIds })
      }));
    };

    beforeEach(() => {
      mockRouter.navigate.mockResolvedValue(true);
      mockWorkspaceBackendService.submitUnits.mockReturnValue(of(false));
      mockWorkspaceBackendService.returnSubmittedUnits.mockReturnValue(of(false));
    });

    it('should submit the selected units to the drop box after leaving the open unit', async () => {
      mockWorkspaceService.dropBox.mockReturnValue({ id: 7, name: 'Abgabe' });
      closeSelectDialogWith(true, [3, 4]);

      component.submitUnits();
      await settle();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['a/1'], { relativeTo: mockActivatedRoute.root });
      expect(mockWorkspaceBackendService.submitUnits).toHaveBeenCalledWith(1, 7, [3, 4]);
    });

    it('should offer only the units submitted to this workspace for return', async () => {
      mockWorkspaceService.hasDroppedUnits = true;
      closeSelectDialogWith(true, [3, 4]);

      component.returnSubmittedUnits();
      await settle();

      const data = mockDialog.open.mock.calls[0][1]?.data as { queryParams: { toString(): string } };
      expect(data.queryParams.toString()).toBe('targetWorkspaceId=1&filterTargetWorkspaceId=true');
      expect(mockWorkspaceBackendService.returnSubmittedUnits).toHaveBeenCalledWith(1, [3, 4]);
    });

    it.each<[string, boolean | undefined, number[]]>([
      ['is dismissed', undefined, [3]],
      ['is cancelled', false, [3]],
      ['has no unit selected', true, []]
    ])('should submit nothing when the dialog %s', async (_, result, ids) => {
      mockWorkspaceService.dropBox.mockReturnValue({ id: 7, name: 'Abgabe' });
      closeSelectDialogWith(result, ids);

      component.submitUnits();
      await settle();

      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockWorkspaceBackendService.submitUnits).not.toHaveBeenCalled();
    });

    describe('when the open unit cannot be left (#2583)', () => {
      beforeEach(() => {
        mockRouter.navigate.mockResolvedValue(false);
        closeSelectDialogWith(true, [3, 4]);
      });

      it('should submit nothing', async () => {
        mockWorkspaceService.dropBox.mockReturnValue({ id: 7, name: 'Abgabe' });

        component.submitUnits();
        await settle();

        expect(mockRouter.navigate).toHaveBeenCalled();
        expect(mockWorkspaceBackendService.submitUnits).not.toHaveBeenCalled();
      });

      it('should return nothing', async () => {
        mockWorkspaceService.hasDroppedUnits = true;

        component.returnSubmittedUnits();
        await settle();

        expect(mockRouter.navigate).toHaveBeenCalled();
        expect(mockWorkspaceBackendService.returnSubmittedUnits).not.toHaveBeenCalled();
      });
    });
  });

  describe('dialogs that need units', () => {
    it.each<[string, (button: EditUnitButtonComponent) => void]>([
      ['printUnits', button => button.printUnits()],
      ['showMetadata', button => button.showMetadata()],
      ['exportCodingBook', button => button.exportCodingBook()],
      ['showCodingReport', button => button.showCodingReport()]
    ])('should open nothing from %s when the workspace has no units', (_, act) => {
      act(component);

      expect(mockDialog.open).not.toHaveBeenCalled();
    });

    it('should show a message instead of the export dialog when the workspace has no units', () => {
      component.exportUnit();

      expect(mockDialog.open).toHaveBeenCalledTimes(1);
      expect(mockDialog.open).toHaveBeenCalledWith(MessageDialogComponent, expect.objectContaining({
        data: expect.objectContaining({ content: 'workspace.no-units' })
      }));
    });
  });

  describe('with units', () => {
    beforeEach(() => {
      mockWorkspaceService.unitList = { '': [] };
    });

    it('should start no download when the export dialog is dismissed', () => {
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<ExportUnitComponent>>({
        afterClosed: () => of(false)
      }));

      component.exportUnit();

      expect(mockUnitDownload.download).not.toHaveBeenCalled();
    });

    describe('printUnits', () => {
      let windowOpen: jest.SpyInstance;

      beforeEach(() => {
        mockWorkspaceService.groupId = 5;
        mockRouter.serializeUrl.mockReturnValue('/print?unitIds=3');
        windowOpen = jest.spyOn(window, 'open').mockImplementation(() => null);
      });

      afterEach(() => windowOpen.mockRestore());

      it('should open the print view with the chosen settings in a new tab', () => {
        const printSettings = { printPreviewHeight: 800, printOptions: ['printMetadata'], unitIds: [3, 4] };
        mockDialog.open.mockReturnValue(createMock<MatDialogRef<PrintUnitsDialogComponent>>({
          afterClosed: () => of(printSettings)
        }));

        component.printUnits();

        expect(mockRouter.createUrlTree).toHaveBeenCalledWith(['/print'], {
          queryParams: { ...printSettings, workspaceId: 1, workspaceGroupId: 5 }
        });
        expect(windowOpen).toHaveBeenCalledWith('#/print?unitIds=3', '_blank');
      });

      it('should open no print view when the print dialog is cancelled', () => {
        mockDialog.open.mockReturnValue(createMock<MatDialogRef<PrintUnitsDialogComponent>>({
          afterClosed: () => of(false)
        }));

        component.printUnits();

        expect(windowOpen).not.toHaveBeenCalled();
      });
    });

    // The report asks for the selected units only, rather than for all and filtering them (#2288).
    it('should report the metadata of the selected units', fakeAsync(() => {
      const units: UnitMetadataReportDto[] = [{ id: 2, key: 'U2', metadata: {} }];
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<ShowMetadataComponent>>({
        afterClosed: () => of({ selectedUnits: [2] })
      }));
      mockMetadataService.loadProfileColumns.mockResolvedValue([]);
      mockMetadataService.createMetadataReport.mockReturnValue(of(units));

      component.showMetadata();
      flush();

      expect(mockMetadataService.createMetadataReport).toHaveBeenCalledWith([2]);
      expect(mockDialog.open).toHaveBeenLastCalledWith(TableViewComponent, expect.objectContaining({
        data: { units, warning: '' }
      }));
    }));

    // The columns of a profile that could not be loaded are missing from the report (#2002).
    it('should name each profile that could not be loaded in the report', fakeAsync(() => {
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<ShowMetadataComponent>>({
        afterClosed: () => of({ selectedUnits: [] })
      }));
      mockMetadataService.loadProfileColumns.mockResolvedValue(['unit-url', 'item-url']);
      mockMetadataService.createMetadataReport.mockReturnValue(of([]));
      jest.spyOn(component.translateService, 'instant').mockImplementation(
        (key, params) => `${key}: ${(params as { profileUrl: string }).profileUrl}`
      );

      component.showMetadata();
      flush();

      expect(mockDialog.open).toHaveBeenLastCalledWith(TableViewComponent, expect.objectContaining({
        data: {
          units: [],
          warning: 'workspace.profile-not-loaded: unit-url\nworkspace.profile-not-loaded: item-url'
        }
      }));
    }));

    // A failed report comes as false, and filtering it threw (#1994).
    it('should open no report when the report cannot be loaded', fakeAsync(() => {
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<ShowMetadataComponent>>({
        afterClosed: () => of({ selectedUnits: [2] })
      }));
      mockMetadataService.loadProfileColumns.mockResolvedValue([]);
      mockMetadataService.createMetadataReport.mockReturnValue(of(false));

      component.showMetadata();
      flush();

      expect(mockDialog.open).not.toHaveBeenCalledWith(TableViewComponent, expect.anything());
    }));

    it('should load no report when the metadata dialog is cancelled', fakeAsync(() => {
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<ShowMetadataComponent>>({
        afterClosed: () => of(false)
      }));

      component.showMetadata();
      flush();

      expect(mockMetadataService.loadProfileColumns).not.toHaveBeenCalled();
      expect(mockDialog.open).toHaveBeenCalledTimes(1);
    }));
  });

  it('should list the users the backend sends for the workspace', () => {
    const users: UsersInWorkspaceDto = { users: [], workspaceGroupAdmins: [], admins: [] };
    mockWorkspaceBackendService.getUsersList.mockReturnValue(of(users));

    component.userList();

    expect(mockWorkspaceBackendService.getUsersList).toHaveBeenCalledWith(1);
    expect(mockDialog.open).toHaveBeenCalledWith(WorkspaceUserListComponent, expect.objectContaining({
      data: { title: 'workspace.user-list', users }
    }));
  });

  it('should open no user list when the backend refuses it', () => {
    mockWorkspaceBackendService.getUsersList.mockReturnValue(of(false));

    component.userList();

    expect(mockDialog.open).not.toHaveBeenCalled();
  });

  it.each([[true, 1], [false, 0]])(
    'should open the group management only when the open unit could be left (%s)',
    async (routingOk, opened) => {
      mockRouter.navigate.mockResolvedValue(routingOk);
      mockDialog.open.mockReturnValue(createMock<MatDialogRef<GroupManageComponent>>({
        afterClosed: () => of(undefined),
        beforeClosed: () => NEVER,
        backdropClick: () => NEVER,
        keydownEvents: () => NEVER
      }));

      await component.manageGroups();

      expect(mockDialog.open).toHaveBeenCalledTimes(opened);
      expect(mockWorkspaceBackendService.getUnitGroups).toHaveBeenCalledTimes(opened);
    });

  // Esc, a click beside them and the browser's back closed them without asking (#2501)
  describe.each([
    ['reviews', ReviewsComponent],
    ['manageGroups', GroupManageComponent]
  ] as const)('the dialog opened by %s', (method, dialogComponent) => {
    it('should stay open on navigation and ask before Esc closes it', async () => {
      mockRouter.navigate.mockResolvedValue(true);
      const keydownEvents = new Subject<KeyboardEvent>();
      const canLeave = jest.fn(() => Promise.resolve(false));
      const dialogRef = {
        disableClose: false,
        componentInstance: { canLeave },
        backdropClick: () => NEVER,
        keydownEvents: () => keydownEvents,
        beforeClosed: () => NEVER,
        afterClosed: () => NEVER,
        close: jest.fn()
      };
      mockDialog.open.mockReturnValue(dialogRef as unknown as MatDialogRef<unknown>);

      await component[method]();
      keydownEvents.next(new KeyboardEvent('keydown', { key: 'Escape' }));
      await settle();

      expect(mockDialog.open).toHaveBeenCalledWith(
        dialogComponent,
        expect.objectContaining({ closeOnNavigation: false })
      );
      expect(canLeave).toHaveBeenCalled();
      expect(dialogRef.close).not.toHaveBeenCalled();
    });
  });

  // Closed by a navigation away, the list loaded for the workspace left led back into it when it had no units
  it('should load no unit list when the group management closes after the menu is gone (#2501)', async () => {
    mockRouter.navigate.mockResolvedValue(true);
    const closed = new Subject<void>();
    mockDialog.open.mockReturnValue(createMock<MatDialogRef<GroupManageComponent>>({
      afterClosed: () => closed.asObservable(),
      beforeClosed: () => NEVER,
      backdropClick: () => NEVER,
      keydownEvents: () => NEVER
    }));
    await component.manageGroups();
    mockWorkspaceBackendService.getUnitGroups.mockClear();

    component.ngOnDestroy();
    closed.next();

    expect(mockWorkspaceBackendService.getUnitGroups).not.toHaveBeenCalled();
  });
});
