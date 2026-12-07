// eslint-disable-next-line max-classes-per-file
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  Component, EventEmitter, Input, Output, signal
} from '@angular/core';
import {
  ActivatedRoute, Event, NavigationEnd, Router
} from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, of, Subject } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { AuthDataDto, UserWorkspaceFullDto, WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { WorkspaceComponent } from './workspace.component';
import { AppConfig } from '../../../../classes/app-config.class';
import { AppService } from '../../../../services/app.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { ModuleService } from '../../../../services/module.service';
import { NO_RIGHTS_HOLDER, RightsHolder, WorkspaceService } from '../../services/workspace.service';
import { UnitDataAreaComponent } from '../unit-data-area/unit-data-area.component';
import { UnitsAreaComponent } from '../units-area/units-area.component';
import { SplitterPaneComponent } from '../../../splitter/components/splitter-pane/splitter-pane.component';
import { SplitterComponent } from '../../../splitter/components/splitter/splitter.component';

@Component({ selector: 'studio-lite-splitter', template: '<ng-content></ng-content>', standalone: true })
class MockSplitterComponent {}

@Component({ selector: 'studio-lite-splitter-pane', template: '<ng-content></ng-content>', standalone: true })
class MockSplitterPaneComponent {
  @Input() initialSize: number | 'auto' = 'auto';
}

@Component({ selector: 'studio-lite-units-area', template: '', standalone: true })
class MockUnitsAreaComponent {
  @Input() selectedRouterLink!: number;
  @Input() navLinks!: string[];
}

@Component({ selector: 'studio-lite-unit-data-area', template: '', standalone: true })
class MockUnitDataAreaComponent {
  @Input() navTabs!: { name: string; duplicable: boolean }[];
  @Input() routingOutlet = 'primary';
  @Input() secondaryRoutingOutlet!: string;
  @Input() pinIcon!: string;
  @Input() disabledRouterLink!: string;
  @Output() selectedRouterIndexChange = new EventEmitter<number>();
}

// A class rather than createMock: the login replaces authData before announcing it, as AppService does.
class MockAppService {
  authData: AuthDataDto;
  authDataChanged = new EventEmitter<AuthDataDto>();
  appConfig = createMock<AppConfig>();
  isWorkspaceGroupAdmin = jest.fn().mockReturnValue(false);

  constructor(userId: number) {
    this.authData = createMock<AuthDataDto>({ userId });
  }
}

// A class rather than createMock: a createMock keeps answering with what a property held when it
// was first read, and the component reads the settings before it replaces them.
class MockWorkspaceService {
  workspaceSettings = {} as WorkspaceSettingsDto;
  resetUnitList = jest.fn();
  setWorkspaceGroupStates = jest.fn();
  loadRichNoteTags = jest.fn();
  setSettingsLoaded = jest.fn();
  setUserAccessLevel = jest.fn();
  // what the service still holds of the workspace open before
  isWorkspaceGroupAdmin = true;
  selectedWorkspaceId = 0;
  rightsHeldFor = signal<RightsHolder>(NO_RIGHTS_HOLDER);
  setRightsHeldFor = (holder: RightsHolder) => this.rightsHeldFor.set(holder);
  setDropBox = jest.fn();
  hiddenRoutes = signal<string[]>([]);
  settingsSaving = signal(false);
}

describe('WorkspaceComponent', () => {
  let fixture: ComponentFixture<WorkspaceComponent>;
  let routerEvents: Subject<Event>;
  let appService: MockAppService;
  let appBackendService: DeepMocked<AppBackendService>;
  let snackBar: DeepMocked<MatSnackBar>;
  let workspaceServiceMock: MockWorkspaceService;

  // A plain object: of() would take a createMock proxy, which answers to "schedule", for a scheduler.
  const loadedWorkspace: UserWorkspaceFullDto = {
    id: 5, name: 'Bereich', groupId: 1, groupName: 'Gruppe', userAccessLevel: 2, dropBoxId: 0
  };

  const configure = async (
    url: string,
    {
      userId = 1, workspace = loadedWorkspace, answer = of(workspace), settingsSaving = false,
      heldFor = NO_RIGHTS_HOLDER
    }: {
      userId?: number,
      heldFor?: RightsHolder,
      workspace?: UserWorkspaceFullDto | null,
      answer?: Observable<UserWorkspaceFullDto | null>,
      settingsSaving?: boolean
    } = {}
  ): Promise<void> => {
    routerEvents = new Subject<Event>();
    appService = new MockAppService(userId);
    workspaceServiceMock = new MockWorkspaceService();
    workspaceServiceMock.settingsSaving.set(settingsSaving);
    workspaceServiceMock.rightsHeldFor.set(heldFor);
    workspaceServiceMock.selectedWorkspaceId = heldFor.workspaceId;
    appBackendService = createMock<AppBackendService>({
      getUserWorkspaceData: jest.fn().mockReturnValue(answer)
    });
    snackBar = createMock<MatSnackBar>();

    await TestBed.configureTestingModule({
      imports: [WorkspaceComponent, TranslateModule.forRoot()],
      providers: [
        { provide: Router, useValue: createMock<Router>({ events: routerEvents, routerState: { snapshot: { url } } }) },
        { provide: ActivatedRoute, useValue: createMock<ActivatedRoute>({ snapshot: { params: { ws: 5 } } }) },
        { provide: AppService, useValue: appService },
        { provide: AppBackendService, useValue: appBackendService },
        { provide: WorkspaceService, useValue: workspaceServiceMock },
        { provide: ModuleService, useValue: createMock<ModuleService>() },
        { provide: MatSnackBar, useValue: snackBar }
      ]
    })
      .overrideComponent(WorkspaceComponent, {
        remove: { imports: [SplitterComponent, SplitterPaneComponent, UnitsAreaComponent, UnitDataAreaComponent] },
        add: {
          imports: [MockSplitterComponent, MockSplitterPaneComponent, MockUnitsAreaComponent, MockUnitDataAreaComponent]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(WorkspaceComponent);
    fixture.detectChanges();
  };

  const dataAreas = (): number => fixture.nativeElement.querySelectorAll('studio-lite-unit-data-area').length;

  // A view pinned beside the unit's tab gets a column of its own (#1972).
  it.each([
    ['/a/5/7/(editor//secondary:preview)', 2],
    ['/a/5/7/editor', 1]
  ])('should show the workspace at %j with %i data areas', async (url, count) => {
    await configure(url);

    expect(dataAreas()).toBe(count);
  });

  it('should add the column when a view is pinned and remove it when it is closed', async () => {
    await configure('/a/5/7/editor');
    const navigateTo = (url: string): void => {
      routerEvents.next(new NavigationEnd(1, url, url));
      fixture.detectChanges();
    };

    navigateTo('/a/5/7/(editor//secondary:preview)');
    expect(dataAreas()).toBe(2);

    navigateTo('/a/5/7/editor');
    expect(dataAreas()).toBe(1);
  });

  it('should name the page after the group and the workspace', async () => {
    await configure('/a/5/7/editor');

    expect(appService.appConfig.setPageTitle).toHaveBeenCalledWith('Gruppe: Bereich');
  });

  it('should open the workspace with its settings', async () => {
    const settings: WorkspaceSettingsDto = {
      defaultEditor: 'editor', defaultPlayer: 'player', defaultSchemer: 'schemer', hiddenRoutes: ['comments']
    };

    await configure('/a/5/7/editor', { workspace: { ...loadedWorkspace, settings } });

    expect(TestBed.inject(WorkspaceService).workspaceSettings).toEqual({ ...settings, unitGroups: [] });
  });

  // what derives from the hidden tabs waits until the settings are the workspace's own (#2135)
  it('should mark the settings as loaded once the workspace is in, with stored settings or without', async () => {
    await configure('/a/5/7/editor', { workspace: { ...loadedWorkspace, settings: undefined } });

    expect(jest.mocked(TestBed.inject(WorkspaceService).setSettingsLoaded).mock.calls).toEqual([[false], [true]]);
  });

  // the technical validation waits for the settings; without a workspace the defaults are all there is
  it('should mark the defaults as the settings when the workspace could not be loaded', async () => {
    await configure('/a/5/7/editor', { workspace: null });

    expect(jest.mocked(TestBed.inject(WorkspaceService).setSettingsLoaded).mock.calls).toEqual([[false], [true]]);
  });

  // Kept in the service, the rights of the workspace before stood until the next one's had arrived, and
  // for good when they did not: buttons, menus and the editor's role went by them (#2379).
  describe('the user\'s rights in the workspace', () => {
    const setLevel = () => jest.mocked(TestBed.inject(WorkspaceService).setUserAccessLevel);

    it('should be set before the workspace counts as loaded', async () => {
      await configure('/a/5/7/editor', { workspace: { ...loadedWorkspace, userAccessLevel: AccessLevel.Super } });
      const service = TestBed.inject(WorkspaceService);

      expect(setLevel()).toHaveBeenLastCalledWith(AccessLevel.Super);
      expect(setLevel().mock.invocationCallOrder.at(-1))
        .toBeLessThan(jest.mocked(service.setSettingsLoaded).mock.invocationCallOrder.at(-1) as number);
    });

    it('should be held for the user in the workspace once its data has arrived', async () => {
      await configure('/a/5/7/editor');

      expect(TestBed.inject(WorkspaceService).rightsHeldFor()).toEqual({ userId: 1, workspaceId: 5 });
    });

    it.each([
      ['another workspace', { userId: 1, workspaceId: 4 }],
      // logged out without a reload, the next user saw the buttons of the one before
      ['the same workspace, held for another user', { userId: 2, workspaceId: 5 }]
    ])('should be none while the data is on its way, entering %s', async (_case, heldFor) => {
      await configure('/a/5/7/editor', { heldFor, answer: new Subject<UserWorkspaceFullDto>() });

      expect(setLevel().mock.calls).toEqual([[AccessLevel.Guest]]);
      expect(TestBed.inject(WorkspaceService).isWorkspaceGroupAdmin).toBe(false);
    });

    // The overview of a workspace and its units are built anew when going from one to the other: emptied,
    // the rights showed the guest's view until the data had arrived again.
    it('should stay while the same workspace\'s data is on its way again for the same user', async () => {
      await configure('/a/5/7/editor', {
        heldFor: { userId: 1, workspaceId: 5 }, answer: new Subject<UserWorkspaceFullDto>()
      });

      expect(setLevel()).not.toHaveBeenCalled();
      expect(TestBed.inject(WorkspaceService).isWorkspaceGroupAdmin).toBe(true);
    });

    it('should be none when the workspace could not be loaded', async () => {
      await configure('/a/5/7/editor', { heldFor: { userId: 1, workspaceId: 5 }, workspace: null });

      expect(setLevel().mock.calls).toEqual([[AccessLevel.Guest]]);
      expect(TestBed.inject(WorkspaceService).isWorkspaceGroupAdmin).toBe(false);
    });
  });

  // The hidden-route guard took the settings of an earlier visit for current, and a late answer for a
  // workspace left could have been taken for the next one's (#2223).
  it('should let go of the settings when the workspace is left, also of an answer still on its way', async () => {
    const answer = new Subject<UserWorkspaceFullDto>();
    await configure('/a/5/7/editor', { answer });
    const workspaceService = TestBed.inject(WorkspaceService);
    const settingsBefore = workspaceService.workspaceSettings;

    fixture.destroy();
    answer.next({ ...loadedWorkspace, settings: { ...settingsBefore, hiddenRoutes: ['notes'] } });

    expect(jest.mocked(workspaceService.setSettingsLoaded).mock.calls).toEqual([[false], [false]]);
    expect(workspaceService.workspaceSettings).toBe(settingsBefore);
  });

  // The unit list asks for the groups itself. Its answer was lost when the settings came after it,
  // and the group select of a unit was empty (#1872).
  it('should keep the unit groups that were loaded before the settings', async () => {
    const answer = new Subject<UserWorkspaceFullDto>();
    await configure('/a/5/7/editor', { answer });
    const workspaceService = TestBed.inject(WorkspaceService);
    workspaceService.workspaceSettings.unitGroups = ['Gruppe 2', 'Gruppe 10'];
    const settings: WorkspaceSettingsDto = {
      defaultEditor: 'editor', defaultPlayer: 'player', defaultSchemer: 'schemer', unitGroups: ['von Hand']
    };

    answer.next({ ...loadedWorkspace, settings });

    expect(workspaceService.workspaceSettings).toEqual({ ...settings, unitGroups: ['Gruppe 2', 'Gruppe 10'] });
  });

  it('should show the stored unit groups, sorted, until the unit list has loaded them', async () => {
    const settings: WorkspaceSettingsDto = {
      defaultEditor: 'editor', defaultPlayer: 'player', defaultSchemer: 'schemer', unitGroups: ['b', 'A', 'ä']
    };

    await configure('/a/5/7/editor', { workspace: { ...loadedWorkspace, settings } });

    expect(TestBed.inject(WorkspaceService).workspaceSettings.unitGroups).toEqual(['A', 'ä', 'b']);
  });

  // #2243: saved with another profile, the settings left the unit, and the workspace built anew asked for
  // them while the save was running. The server answered with the ones before, and they replaced the new.
  it('should ask for the settings only once a save running meanwhile has ended', async () => {
    await configure('/a/5', { settingsSaving: true });
    expect(appBackendService.getUserWorkspaceData).not.toHaveBeenCalled();

    workspaceServiceMock.settingsSaving.set(false);
    fixture.detectChanges();

    expect(appBackendService.getUserWorkspaceData).toHaveBeenCalledTimes(1);
  });

  it('should drop an answer when a save begins before it, and ask again once the save has ended', async () => {
    const answerBeforeSave = new Subject<UserWorkspaceFullDto>();
    const answerAfterSave = new Subject<UserWorkspaceFullDto>();
    await configure('/a/5', { answer: answerBeforeSave });
    const settingsBefore = TestBed.inject(WorkspaceService).workspaceSettings;
    appBackendService.getUserWorkspaceData.mockReturnValue(answerAfterSave);
    const saved: WorkspaceSettingsDto = {
      defaultEditor: 'editor', defaultPlayer: 'player', defaultSchemer: 'schemer', hiddenRoutes: ['notes']
    };

    workspaceServiceMock.settingsSaving.set(true);
    fixture.detectChanges();
    answerBeforeSave.next({ ...loadedWorkspace, settings: { ...saved, hiddenRoutes: [] } });
    expect(TestBed.inject(WorkspaceService).workspaceSettings).toBe(settingsBefore);

    workspaceServiceMock.settingsSaving.set(false);
    fixture.detectChanges();
    answerAfterSave.next({ ...loadedWorkspace, settings: saved });

    expect(appBackendService.getUserWorkspaceData).toHaveBeenCalledTimes(2);
    expect(TestBed.inject(WorkspaceService).workspaceSettings).toEqual({ ...saved, unitGroups: [] });
  });

  it('should say when the workspace could not be loaded', async () => {
    await configure('/a/5/7/editor', { workspace: null });

    expect(snackBar.open).toHaveBeenCalledWith('workspace.workspace-not-loaded', 'error', { duration: 3000 });
  });

  it('should load the workspace once, for the user the login brings', async () => {
    await configure('/a/5/7/editor', { userId: 0 });
    const logIn = (userId: number): void => {
      appService.authData = createMock<AuthDataDto>({ userId });
      appService.authDataChanged.emit(appService.authData);
    };

    logIn(0);
    expect(appBackendService.getUserWorkspaceData).not.toHaveBeenCalled();

    logIn(3);
    logIn(4);
    expect(appBackendService.getUserWorkspaceData).toHaveBeenCalledTimes(1);
    expect(appBackendService.getUserWorkspaceData).toHaveBeenCalledWith(5, 3);
  });
});
