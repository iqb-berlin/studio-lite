import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import {
  BehaviorSubject, NEVER, of, Subject
} from 'rxjs';
import { createMock } from '@golevelup/ts-jest';
import { UnitPropertiesDto } from '@studio-lite-lib/api-dto';
import { UnitDependency } from '@studio-lite/shared-code';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { MatSlideToggleChange } from '@angular/material/slide-toggle';
import { Router, UrlCreationOptions, UrlTree } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Overlay } from '@angular/cdk/overlay';
import { ShowCodingResultsComponent } from '@iqb/ngx-coding-components';
import { CodingSchemeFactory } from '@iqb/responses';
import { VariableCodingData } from '@iqbspecs/coding-scheme/coding-scheme.interface';
import { CodingSchemeVersionMajor, CodingSchemeVersionMinor } from '@iqbspecs/coding-scheme';
import { Response } from '@iqbspecs/response/response.interface';
import { environment } from '../../../../../environments/environment';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitStoresService } from '../../services/unit-stores.service';
import { UnitSchemeStore } from '../../classes/unit-scheme-store';
import { UnitPropertiesStore } from '../../classes/unit-properties-store';
import { PreviewService } from '../../services/preview.service';
import { ModuleService } from '../../../../services/module.service';
import { AppService } from '../../../../services/app.service';
import { HeartbeatService } from '../../../../services/heartbeat.service';
import { UnitPreviewComponent } from './unit-preview.component';
import { PreviewBarComponent } from '../preview-bar/preview-bar.component';
import { PageData } from '../../models/page-data.interface';
import { Progress } from '../../models/types';
import { VeronaModuleClass } from '../../../../models/verona-module.class';
import { WidgetCallData } from '../../models/widget-call-data.interface';
import { ShowResponsesComponent } from '../show-responses/show-responses.component';

describe('UnitPreviewComponent', () => {
  let component: UnitPreviewComponent;
  let fixture: ComponentFixture<UnitPreviewComponent>;
  let snackBarStub: MatSnackBar;
  let dialogStub: MatDialog;
  let routerStub: Router;
  let workspaceServiceStub: WorkspaceService;
  let unitStoresStub: UnitStoresService;
  let backendServiceStub: WorkspaceBackendService;
  let moduleServiceStub: ModuleService;

  @Component({ selector: 'studio-lite-preview-bar', template: '', standalone: true })
  class MockPreviewBarComponent {
    @Input() pageList!: PageData[];
    @Input() playerApiVersion!: number;
    @Input() postMessageTarget!: Window | undefined;
    @Input() playerName!: string;
    @Input() presentationProgress!: Progress;
    @Input() responseProgress!: Progress;
    @Input() hasFocus!: boolean;
  }

  beforeEach(async () => {
    snackBarStub = {
      open: jest.fn()
    } as never;

    dialogStub = {
      open: jest.fn()
    } as never;

    routerStub = {
      serializeUrl: jest.fn(),
      createUrlTree: jest.fn(),
      routerState: { snapshot: { url: '/a/1' } }
    } as never;

    backendServiceStub = {
      getUnitScheme: jest.fn().mockReturnValue(of(null)),
      getDirectDownloadLink: jest.fn().mockReturnValue('direct')
    } as never;

    workspaceServiceStub = {
      selectedUnit$: new BehaviorSubject<number>(5),
      selectedWorkspaceId: 7,
      groupId: 9
    } as never;

    unitStoresStub = {
      changed: jest.fn().mockReturnValue(false),
      propertiesStore: () => undefined,
      definitionStore$: new Subject<void>(),
      loadDefinitionStore: jest.fn().mockReturnValue(of(undefined)),
      loadSchemeStore: jest.fn().mockReturnValue(of(undefined))
    } as never;

    const previewServiceStub = {
      pagingMode: new BehaviorSubject<string>('linear')
    } as never;

    moduleServiceStub = {
      players: {},
      widgets: {},
      loadWidgets: jest.fn().mockResolvedValue(undefined),
      getModuleHtml: jest.fn().mockResolvedValue('<html lang="">Widget</html>')
    } as never;

    const appServiceStub = { postMessage$: new Subject<MessageEvent>() } as never;

    await TestBed.configureTestingModule({
      imports: [
        UnitPreviewComponent,
        CommonModule,
        TranslateModule.forRoot()
      ],
      providers: [
        provideHttpClient(),
        { provide: MatSnackBar, useValue: snackBarStub },
        { provide: MatDialog, useValue: dialogStub },
        { provide: Router, useValue: routerStub },
        { provide: WorkspaceBackendService, useValue: backendServiceStub },
        { provide: WorkspaceService, useValue: workspaceServiceStub },
        { provide: UnitStoresService, useValue: unitStoresStub },
        { provide: PreviewService, useValue: previewServiceStub },
        { provide: ModuleService, useValue: moduleServiceStub },
        { provide: AppService, useValue: appServiceStub },
        { provide: HeartbeatService, useValue: { refreshActivityPulse: jest.fn() } },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }
      ]
    })
      .overrideComponent(UnitPreviewComponent, {
        remove: { imports: [PreviewBarComponent] },
        add: { imports: [MockPreviewBarComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(UnitPreviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens a print view with computed query params', () => {
    const urlTree = {} as UrlTree;
    (routerStub.createUrlTree as jest.Mock).mockReturnValue(urlTree);
    (routerStub.serializeUrl as jest.Mock).mockReturnValue('/print?x=1');
    jest.spyOn(window, 'open').mockReturnValue(null);

    component.openPrintView([
      { key: 'printPreviewHeight', value: 400 },
      { key: 'metadata', value: true },
      { key: 'responses', value: false }
    ]);

    const args = (routerStub.createUrlTree as jest.Mock).mock.calls[0];
    const extras = args[1] as UrlCreationOptions;
    /* eslint-disable @typescript-eslint/dot-notation */
    expect(extras.queryParams?.['printPreviewHeight']).toBe(400);
    expect(extras.queryParams?.['printOptions']).toEqual(['metadata']);
    expect(extras.queryParams?.['unitIds']).toEqual([5]);
    expect(extras.queryParams?.['workspaceId']).toBe(7);
    expect(extras.queryParams?.['workspaceGroupId']).toBe(9);
    expect(window.open).toHaveBeenCalledWith('#/print?x=1', '_blank');
  });

  // #1361: the check takes the scheme as it is now, saved or not, as the player shows the definition
  it('checks the coding with unsaved changes too, from the scheme store', async () => {
    jest.spyOn(unitStoresStub, 'changed').mockReturnValue(true);

    await component.checkCodingChanged();

    expect(unitStoresStub.loadSchemeStore).toHaveBeenCalledWith(7, 5);
    expect(snackBarStub.open).not.toHaveBeenCalledWith(
      'workspace.save-unit-before-check',
      expect.anything(),
      expect.anything()
    );
  });

  it('passes the coding variables to the coding results dialog', async () => {
    const variableCodings = [
      {
        id: 'internal-id',
        alias: 'visible-id',
        sourceType: 'BASE',
        fragmenting: String.raw`^([A-Z]+)-(\d+)$`,
        codes: [{ id: 1 }]
      } as unknown as VariableCodingData
    ];
    const codedResponses = [
      {
        id: 'visible-id',
        value: 'ABC-007',
        status: 'CODING_COMPLETE'
      } as Response
    ];
    jest.spyOn(unitStoresStub, 'loadSchemeStore').mockReturnValue(of(
      new UnitSchemeStore(5, { scheme: JSON.stringify({ variableCodings }), schemeType: 'iqb@3.4' })
    ));
    const codeSpy = jest.spyOn(CodingSchemeFactory, 'code')
      .mockReturnValue(codedResponses);

    await component.checkCodingChanged();

    const usedVariableCodings = codeSpy.mock.calls[0][1];
    const [dialogComponent, dialogConfig] =
      (dialogStub.open as jest.Mock).mock.calls[0];

    expect(usedVariableCodings).toEqual(variableCodings);
    expect(dialogComponent).toBe(ShowCodingResultsComponent);
    expect(dialogConfig.data.responses).toBe(codedResponses);
    expect(dialogConfig.data.varsWithCodes).toEqual(['visible-id']);
    expect(dialogConfig.data.variableCodings).toBe(usedVariableCodings);
    expect(dialogConfig.height).toBe('80%');
    expect(dialogConfig.width).toBe('60%');

    const resultsComponent = new ShowCodingResultsComponent(dialogConfig.data);
    resultsComponent.ngOnInit();
    resultsComponent.toggleChange({
      source: { name: 'transformedValueView' }
    } as unknown as MatSlideToggleChange);

    expect(resultsComponent.dataSource.data[0]['transformed'])
      .toBe('["ABC","007"]');
  });

  // #1848: before the player has reported anything, the scheme's variables are shown without values
  it('checks the coding before the player has reported any responses', async () => {
    const variableCodings = [
      {
        id: 'text_1', alias: 'Antwort', sourceType: 'BASE', codes: []
      } as unknown as VariableCodingData
    ];
    jest.spyOn(unitStoresStub, 'loadSchemeStore').mockReturnValue(of(
      new UnitSchemeStore(5, { scheme: JSON.stringify({ variableCodings }), schemeType: 'iqb@3.4' })
    ));

    await component.checkCodingChanged();

    expect(dialogStub.open).toHaveBeenCalledWith(
      ShowCodingResultsComponent,
      expect.objectContaining({
        data: expect.objectContaining({ responses: [{ id: 'Antwort', value: null, status: 'UNSET' }] })
      })
    );
  });

  describe('handleWidgetCall', () => {
    it('loads widgets when none are cached', fakeAsync(() => {
      moduleServiceStub.widgets = {};

      const calcWidget = {
        key: 'calc@1.0',
        metadata: { model: 'CALC', type: 'WIDGET' }
      } as VeronaModuleClass;

      (moduleServiceStub.loadWidgets as jest.Mock).mockImplementation(
        () => {
          moduleServiceStub.widgets = { 'calc@1.0': calcWidget };
          return Promise.resolve();
        }
      );

      const overlaySpy = jest.spyOn(
        TestBed.inject(Overlay), 'create'
      ).mockReturnValue({
        attach: jest.fn().mockReturnValue({
          instance: {
            widgetHtml: '',
            widgetCallData: undefined,
            playerPostMessageTarget: undefined,
            playerSessionId: '',
            overlayRef: undefined
          }
        }),
        dispose: jest.fn()
      } as never);

      component.handleWidgetCall({
        callId: 'c1',
        widgetType: 'CALC',
        parameters: [{ key: 'K', value: 'v' }],
        state: 's'
      });

      tick();

      expect(moduleServiceStub.loadWidgets).toHaveBeenCalled();
      expect(moduleServiceStub.getModuleHtml).toHaveBeenCalledWith(calcWidget);

      tick();

      expect(overlaySpy).toHaveBeenCalled();
    }));

    it('skips loadWidgets when widgets are already cached', fakeAsync(() => {
      const calcWidget = {
        key: 'calc@1.0',
        metadata: { model: 'CALC', type: 'WIDGET' }
      } as VeronaModuleClass;
      moduleServiceStub.widgets = { 'calc@1.0': calcWidget };

      jest.spyOn(TestBed.inject(Overlay), 'create').mockReturnValue({
        attach: jest.fn().mockReturnValue({
          instance: {
            widgetHtml: '',
            widgetCallData: undefined,
            playerPostMessageTarget: undefined,
            playerSessionId: '',
            overlayRef: undefined
          }
        }),
        dispose: jest.fn()
      } as never);

      component.handleWidgetCall({
        callId: 'c2',
        widgetType: 'CALC'
      });

      tick();

      expect(moduleServiceStub.loadWidgets).not.toHaveBeenCalled();
      expect(moduleServiceStub.getModuleHtml).toHaveBeenCalledWith(calcWidget);
    }));

    // Listed oldest first, as the API sends them: the old version stayed in use beside the new one (#2225)
    it('opens the newest version of a widget installed in two', fakeAsync(() => {
      const calcWidget = (key: string) => ({
        key,
        sortKey: key,
        metadata: { id: 'calc', model: 'CALC', type: 'WIDGET' }
      }) as VeronaModuleClass;
      const older = calcWidget('calc@1.0');
      const newer = calcWidget('calc@1.1');
      moduleServiceStub.widgets = { 'calc@1.0': older, 'calc@1.1': newer };
      jest.spyOn(TestBed.inject(Overlay), 'create').mockReturnValue({
        attach: jest.fn().mockReturnValue({ instance: {} }),
        dispose: jest.fn()
      } as never);

      component.handleWidgetCall({ callId: 'c5', widgetType: 'CALC' });
      tick();

      expect(moduleServiceStub.getModuleHtml).toHaveBeenCalledWith(newer);
      expect(moduleServiceStub.getModuleHtml).not.toHaveBeenCalledWith(older);
    }));

    it('warns when no matching widget is found', fakeAsync(() => {
      moduleServiceStub.widgets = {};
      (moduleServiceStub.loadWidgets as jest.Mock).mockResolvedValue(undefined);

      component.handleWidgetCall({
        callId: 'c3',
        widgetType: 'NONEXISTENT'
      });

      tick();

      expect(snackBarStub.open).toHaveBeenCalled();
      expect(moduleServiceStub.getModuleHtml).not.toHaveBeenCalled();
    }));

    it('opens overlay with correct inputs', fakeAsync(() => {
      const calcWidget = {
        key: 'calc@1.0',
        metadata: { model: 'CALC', type: 'WIDGET' }
      } as VeronaModuleClass;
      moduleServiceStub.widgets = { 'calc@1.0': calcWidget };

      const fakeInstance = {
        widgetHtml: '',
        widgetCallData: undefined as WidgetCallData | undefined,
        playerPostMessageTarget: undefined as Window | undefined,
        playerSessionId: '',
        overlayRef: undefined as unknown
      };
      const fakeOverlayRef = {
        attach: jest.fn().mockReturnValue({ instance: fakeInstance }),
        dispose: jest.fn()
      };
      jest.spyOn(TestBed.inject(Overlay), 'create')
        .mockReturnValue(fakeOverlayRef as never);

      const playerTarget = { postMessage: jest.fn() } as never;
      component.postMessageTarget = playerTarget;
      component.sessionId = 'sess-99';

      const callData = {
        callId: 'c4',
        widgetType: 'CALC',
        parameters: [{ key: 'P', value: '1' }],
        state: 'saved-state'
      };

      component.handleWidgetCall(callData);

      tick();
      tick();

      expect(fakeInstance.widgetHtml).toBe('<html lang="">Widget</html>');
      expect(fakeInstance.widgetCallData).toEqual(callData);
      expect(fakeInstance.playerPostMessageTarget).toBe(playerTarget);
      expect(fakeInstance.playerSessionId).toBe('sess-99');
      expect(fakeInstance.overlayRef).toBe(fakeOverlayRef);
    }));
  });

  describe('postStore', () => {
    const store = { getData: () => ({ definition: 'def' }) } as never;

    const playerConfigOf = (target: { postMessage: jest.Mock }) => target.postMessage.mock
      .calls[0][0].playerConfig;

    it('should send stateReportPolicy to players below spec version 5', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = 3;

      component.postStore(store);

      expect(playerConfigOf(target)).toHaveProperty('stateReportPolicy', 'eager');
    });

    it('should omit stateReportPolicy from spec version 5 on', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = 6;

      component.postStore(store);

      expect(playerConfigOf(target)).not.toHaveProperty('stateReportPolicy');
    });

    it('should send the definition type at the top level when it is known', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = 6;

      component.postStore({
        getData: () => ({ definition: 'def', definitionType: 'aspect-unit-definition@4.12.0' })
      } as never);

      const message = target.postMessage.mock.calls[0][0];
      expect(message.unitDefinitionType).toBe('aspect-unit-definition@4.12.0');
      expect(message.playerConfig).not.toHaveProperty('unitDefinitionType');
    });

    it('should send no definition type when none is known', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = 6;

      component.postStore(store);

      expect(target.postMessage.mock.calls[0][0]).not.toHaveProperty('unitDefinitionType');
    });

    it.each([
      [1, 'def', 'vo.ToPlayer.DataTransfer', 'def'],
      [1, undefined, 'vo.ToPlayer.DataTransfer', ''],
      [6, 'def', 'vopStartCommand', 'def']
    ])('should hand a player of version %s the definition %s in its protocol', (version, definition, type, sent) => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = version;

      component.postStore({ getData: () => ({ definition }) } as never);

      expect(target.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type, unitDefinition: sent }), '*');
    });

    // An empty string is not the definition of a unit that has none; the testcenter leaves it out (#719).
    it.each([undefined, ''])('should start a player on a unit with the definition %j without one', definition => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = 6;

      component.postStore({ getData: () => ({ definition }) } as never);

      expect(target.postMessage.mock.calls[0][0]).not.toHaveProperty('unitDefinition');
    });

    it('should let the next page report decide the list of the restarted unit', () => {
      component.postMessageTarget = { postMessage: jest.fn() } as never;
      component.playerApiVersion = 6;
      component.setPageList(['0', '1', '2'], '0');

      component.postStore(store);
      component.setPageList(['0'], '0');

      expect(component.pageList).toEqual([]);
    });

    // The progress on screen stays until the restarted player reports. What it leaves out then is the
    // none it was started with, not the progress from before the restart (#2169).
    it('should take the progress a restarted player leaves out as the none it was started with', () => {
      component.postMessageTarget = { postMessage: jest.fn() } as never;
      component.playerApiVersion = 6;
      component.setPresentationStatus('complete');

      component.postStore(store);
      const untilReport = component.presentationProgress;
      component.handleIncomingMessage(new MessageEvent('message', {
        data: { type: 'vopStateChangedNotification', unitState: { dataParts: {} } },
        source: fixture.nativeElement.querySelector('iframe').contentWindow
      }));

      expect(untilReport).toBe('complete');
      expect(component.presentationProgress).toBe('none');
    });
  });

  // Player spec 7.0 writes the values of its enumerations in capitals; older players keep the spelling
  // the studio stores (#2064).
  describe('the spelling of the values sent to the player', () => {
    const previewService = () => TestBed.inject(PreviewService);
    const sentTo = (target: { postMessage: jest.Mock }) => target.postMessage.mock.calls[0][0];

    it.each([
      [6, 'concat-scroll', 'none'],
      [7, 'CONCAT_SCROLL', 'NONE']
    ])('should start a player of version %s with the paging mode %s and the progress %s',
      (version, pagingMode, progress) => {
        previewService().pagingMode.next('concat-scroll');
        const target = { postMessage: jest.fn() };
        component.postMessageTarget = target as never;
        component.playerApiVersion = version;

        component.postStore({ getData: () => ({ definition: 'def' }) } as never);

        expect(sentTo(target).playerConfig.pagingMode).toBe(pagingMode);
        expect(sentTo(target).unitState).toEqual(expect.objectContaining({
          presentationProgress: progress, responseProgress: progress
        }));
      });

    it.each([
      [6, 'concat-scroll'],
      [7, 'CONCAT_SCROLL']
    ])('should tell a player of version %s of a new paging mode as %s', (version, pagingMode) => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = version;

      previewService().pagingMode.next('concat-scroll');

      expect(sentTo(target)).toEqual(expect.objectContaining({
        type: 'vopPlayerConfigChangedNotification', playerConfig: { pagingMode }
      }));
    });

    it.each([
      [6, ['presentationIncomplete', 'responsesIncomplete']],
      [7, ['PRESENTATION_INCOMPLETE', 'RESPONSES_INCOMPLETE']]
    ])('should give a player of version %s the reasons of a denied navigation as %j', (version, reason) => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.playerApiVersion = version;

      component.postNavigationDenied();

      expect(sentTo(target).reason).toEqual(reason);
    });
  });

  describe('definition type warning', () => {
    const aspectModel = 'aspect-unit-definition@>=4.0 <=4.12';
    const player = (key: string, version: string, model?: string) => new VeronaModuleClass({
      key,
      sortKey: key,
      metadata: {
        id: key, name: key.split('@')[0], version, model, type: 'PLAYER'
      }
    } as never);
    const storeWith = (definitionType?: string) => ({
      getData: () => ({ definition: 'def', definitionType })
    }) as never;

    beforeEach(() => {
      component.postMessageTarget = { postMessage: jest.fn() } as never;
      component.playerApiVersion = 6;
      component.playerName = 'iqb-player-aspect@3.0';
    });

    it('should warn and name a fitting player when the selected one does not read the format', () => {
      moduleServiceStub.players = {
        'iqb-player-aspect@3.0': player('iqb-player-aspect@3.0', '3.0.1', aspectModel),
        'iqb-player-aspect@4.0': player('iqb-player-aspect@4.0', '4.0.0', 'aspect-unit-definition@>=5.0 <=5.2')
      };

      component.postStore(storeWith('aspect-unit-definition@5.1.0'));

      expect(component.definitionTypeWarning).toContain('workspace.definition-type-incompatible');
      expect(component.definitionTypeWarning).toContain('workspace.definition-type-alternatives');
    });

    it('should say so when no installed player reads the format', () => {
      moduleServiceStub.players = {
        'iqb-player-aspect@3.0': player('iqb-player-aspect@3.0', '3.0.1', aspectModel)
      };

      component.postStore(storeWith('aspect-unit-definition@5.1.0'));

      expect(component.definitionTypeWarning).toContain('workspace.definition-type-incompatible');
      expect(component.definitionTypeWarning).toContain('workspace.definition-type-no-alternative');
    });

    it('should not warn when the player reads the format', () => {
      moduleServiceStub.players = {
        'iqb-player-aspect@3.0': player('iqb-player-aspect@3.0', '3.0.1', aspectModel)
      };

      component.postStore(storeWith('aspect-unit-definition@4.12.0'));

      expect(component.definitionTypeWarning).toBe('');
    });

    it('should not warn when the unit has no type', () => {
      moduleServiceStub.players = {
        'iqb-player-aspect@3.0': player('iqb-player-aspect@3.0', '3.0.1', aspectModel)
      };

      component.postStore(storeWith(undefined));

      expect(component.definitionTypeWarning).toBe('');
    });

    it('should not warn when the player declares no model', () => {
      moduleServiceStub.players = {
        'iqb-player-aspect@3.0': player('iqb-player-aspect@3.0', '2.12.6', '')
      };

      component.postStore(storeWith('aspect-unit-definition@5.1.0'));

      expect(component.definitionTypeWarning).toBe('');
    });

    it('should drop the warning of the unit left behind', () => {
      component.definitionTypeWarning = 'old warning';
      component.unitLoaded.next(true);
      workspaceServiceStub.loadUnitProperties = jest.fn().mockReturnValue(new Subject<void>());

      component.onSelectedUnitChange();

      expect(component.definitionTypeWarning).toBe('');
    });
  });

  // What the unit needs to be played and the studio does not have (#1602).
  describe('dependency warning', () => {
    const storeWith = (dependenciesToPlay: UnitDependency[]) => ({
      getData: () => ({ definition: 'def', dependenciesToPlay })
    }) as never;
    const calc = new VeronaModuleClass({
      key: 'calc@1.0',
      sortKey: 'calc@1.0',
      metadata: {
        id: 'calc', version: '1.0.0', model: 'CALC', type: 'WIDGET'
      }
    } as never);

    beforeEach(() => {
      component.postMessageTarget = { postMessage: jest.fn() } as never;
      component.playerApiVersion = 6;
      moduleServiceStub.widgets = { 'calc@1.0': calc };
    });

    it('should name the packages, widgets and files the studio does not have, each kind in a sentence', () => {
      backendServiceStub.getResourcePackageNames = jest.fn().mockReturnValue(of(['Videos']));
      const instant = jest.spyOn(TestBed.inject(TranslateService), 'instant');

      component.postStore(storeWith([
        { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' },
        { id: 'videos.itcr.zip', type: 'FILE_TO_UNPACK' },
        { id: 'CALC', type: 'WIDGET' },
        { id: 'PERIODIC_TABLE', type: 'WIDGET' },
        { id: 'sheet.pdf', type: 'FILE' }
      ]));

      // which package serves a name depends on the workspace's group (#1358)
      expect(backendServiceStub.getResourcePackageNames).toHaveBeenCalledWith(7);
      expect(instant).toHaveBeenCalledWith('workspace.dependencies-missing-packages', { names: 'GeoGebra.itcr.zip' });
      expect(instant).toHaveBeenCalledWith('workspace.dependencies-missing-widgets', { names: 'PERIODIC_TABLE' });
      expect(instant).toHaveBeenCalledWith('workspace.dependencies-missing-files', { names: 'sheet.pdf' });
      expect(component.dependencyWarning()).toBe([
        'workspace.dependencies-missing-packages',
        'workspace.dependencies-missing-widgets',
        'workspace.dependencies-missing-files',
        'workspace.dependencies-missing-hint',
        'workspace.dependencies-missing-install-hint'
      ].join(' '));
    });

    it('should leave out the sentence of a kind of which nothing is missing', () => {
      backendServiceStub.getResourcePackageNames = jest.fn().mockReturnValue(of([]));

      component.postStore(storeWith([{ id: 'PERIODIC_TABLE', type: 'WIDGET' }]));

      expect(component.dependencyWarning()).toBe([
        'workspace.dependencies-missing-widgets',
        'workspace.dependencies-missing-hint',
        'workspace.dependencies-missing-install-hint'
      ].join(' '));
    });

    // other files the studio does not keep, so nobody can install them there (#1602)
    it('should not point to the administration for files alone', () => {
      backendServiceStub.getResourcePackageNames = jest.fn().mockReturnValue(of([]));

      component.postStore(storeWith([{ id: 'sheet.pdf', type: 'FILE' }]));

      expect(component.dependencyWarning())
        .toBe('workspace.dependencies-missing-files workspace.dependencies-missing-hint');
    });

    it('should say nothing when the studio has everything the unit needs', () => {
      backendServiceStub.getResourcePackageNames = jest.fn().mockReturnValue(of(['GeoGebra']));

      component.postStore(storeWith([
        { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }, { id: 'CALC', type: 'WIDGET' }
      ]));

      expect(component.dependencyWarning()).toBe('');
    });

    // what the studio has is read once per workspace, a failed read not kept: installed-dependencies.service.spec.ts
    it('should not name packages when their list cannot be read', () => {
      backendServiceStub.getResourcePackageNames = jest.fn().mockReturnValue(of(null));

      component.postStore(storeWith([{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }]));

      expect(component.dependencyWarning()).toBe('');
    });

    // a list that could not be read hides only what it would tell (#2198)
    it('should still name the packages the studio lacks when the widgets cannot be read', fakeAsync(() => {
      moduleServiceStub.widgets = {};
      moduleServiceStub.loadWidgets = jest.fn().mockResolvedValue(false);
      backendServiceStub.getResourcePackageNames = jest.fn().mockReturnValue(of([]));

      component.postStore(storeWith([
        { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }, { id: 'PERIODIC_TABLE', type: 'WIDGET' }
      ]));
      tick();

      expect(component.dependencyWarning()).toBe([
        'workspace.dependencies-missing-packages',
        'workspace.dependencies-missing-hint',
        'workspace.dependencies-missing-install-hint'
      ].join(' '));
    }));

    it('should not ask for the packages of a unit that needs nothing', () => {
      backendServiceStub.getResourcePackageNames = jest.fn().mockReturnValue(of([]));

      component.postStore(storeWith([]));

      expect(backendServiceStub.getResourcePackageNames).not.toHaveBeenCalled();
      expect(component.dependencyWarning()).toBe('');
    });
  });

  describe('onLoadUnitProperties', () => {
    it('should drop the page list of the unit left behind', () => {
      component.setPageList(['p1', 'p2', 'p3'], 'p1');

      component.onLoadUnitProperties();

      expect(component.pageList).toEqual([]);
    });

    it('should name the player it loads for the unit', () => {
      const playerKey = 'iqb-player-aspect@3.0';
      moduleServiceStub.players = { [playerKey]: createMock<VeronaModuleClass>() };
      jest.spyOn(unitStoresStub, 'propertiesStore').mockReturnValue(createMock<UnitPropertiesStore>({
        getData: () => ({ id: 5, player: playerKey }) as UnitPropertiesDto
      }));

      component.onLoadUnitProperties();

      expect(component.playerName).toBe(playerKey);
    });

    // the bar below the frame named the player of the unit before (#2085)
    it('should name no player for a unit without one', () => {
      moduleServiceStub.players = { 'iqb-player-aspect@3.0': createMock<VeronaModuleClass>() };
      component.playerName = 'iqb-player-aspect@3.0';
      jest.spyOn(unitStoresStub, 'propertiesStore').mockReturnValue(createMock<UnitPropertiesStore>({
        getData: () => ({ id: 6, player: '' }) as UnitPropertiesDto
      }));

      component.onLoadUnitProperties();

      expect(component.playerName).toBe('');
    });
  });

  it('should load the unit chosen while the one before is still loading', () => {
    workspaceServiceStub.loadUnitProperties = jest.fn().mockReturnValue(NEVER);
    component.unitLoaded.next(false);

    workspaceServiceStub.selectedUnit$.next(6);

    expect(workspaceServiceStub.loadUnitProperties).toHaveBeenCalledTimes(1);
  });

  describe('the responses the player reports', () => {
    const report = (unitState: object) => component.handleIncomingMessage(new MessageEvent('message', {
      data: { type: 'vopStateChangedNotification', unitState },
      source: fixture.nativeElement.querySelector('iframe').contentWindow
    }));
    const response = (id: string, value: string): Response => ({ id, value, status: 'VALUE_CHANGED' });
    const dataPart = (...responses: Response[]) => JSON.stringify(responses);
    const withScheme = (scheme: string) => jest.spyOn(unitStoresStub, 'loadSchemeStore')
      .mockReturnValue(of(new UnitSchemeStore(5, { scheme, schemeType: 'iqb@3.4' })));
    // the scheme column of a unit without one is null
    const withoutScheme = () => withScheme(JSON.stringify(null));

    it('should code the last report of every data part', async () => {
      withScheme(JSON.stringify({ variableCodings: [] }));
      const code = jest.spyOn(CodingSchemeFactory, 'code').mockReturnValue([]);
      report({ dataParts: { a: dataPart(response('a1', 'first')) } });
      report({ dataParts: { b: dataPart(response('b1', 'other')) } });
      report({ dataParts: { a: dataPart(response('a1', 'second')) } });

      await component.checkCodingChanged();

      expect(code.mock.calls[0][0]).toEqual([response('a1', 'second'), response('b1', 'other')]);
    });

    it('should name the coded variables of a scheme without aliases by their ids', async () => {
      withScheme(JSON.stringify({ variableCodings: [{ id: 'v1', sourceType: 'BASE', codes: [{ id: 1 }] }] }));
      jest.spyOn(CodingSchemeFactory, 'code').mockReturnValue([]);

      await component.checkCodingChanged();

      expect(dialogStub.open).toHaveBeenCalledWith(ShowCodingResultsComponent, expect.objectContaining({
        data: expect.objectContaining({ varsWithCodes: ['v1'] })
      }));
    });

    // a later report without data parts keeps the type of those before
    it.each([
      ['iqb-standard@1.0', true],
      ['other-format@1.0', false],
      [undefined, false]
    ])('should show the responses of a unit without a scheme, of data type %s as a table: %s', async (
      unitStateDataType, table
    ) => {
      withoutScheme();
      report({ dataParts: { a: dataPart(response('a1', 'x')) }, unitStateDataType });
      report({ presentationProgress: 'some' });

      await component.checkCodingChanged();

      expect(dialogStub.open).toHaveBeenCalledWith(ShowResponsesComponent, expect.objectContaining({
        data: { responses: [response('a1', 'x')], table }
      }));
    });

    it('should say that there is nothing to check without a scheme and without responses', async () => {
      withoutScheme();

      await component.checkCodingChanged();

      expect(dialogStub.open).not.toHaveBeenCalled();
      expect(snackBarStub.open).toHaveBeenCalledWith(
        'workspace.coding-check-error',
        'workspace.error',
        expect.anything()
      );
    });
  });

  // #2461: the studio codes in the format its own coding-scheme package knows
  describe('the hint at a scheme in a newer format', () => {
    const supported = `${CodingSchemeVersionMajor}.${CodingSchemeVersionMinor}`;
    let resultsClosed: Subject<void>;
    let hint: { dismiss: jest.Mock };

    const checkCodingInFormat = async (version?: string) => {
      const scheme = { ...(version && { version }), variableCodings: [] };
      jest.spyOn(unitStoresStub, 'loadSchemeStore').mockReturnValue(of(
        new UnitSchemeStore(5, { scheme: JSON.stringify(scheme), schemeType: 'iqb@3.4' })
      ));
      await component.checkCodingChanged();
    };
    const resultsPosition = () => (dialogStub.open as jest.Mock).mock.calls[0][1].position;

    beforeEach(() => {
      resultsClosed = new Subject<void>();
      hint = { dismiss: jest.fn() };
      (dialogStub.open as jest.Mock).mockReturnValue({ afterClosed: () => resultsClosed });
      (snackBarStub.open as jest.Mock).mockReturnValue(hint);
    });

    it.each([
      `${CodingSchemeVersionMajor}.${CodingSchemeVersionMinor + 1}`,
      `${CodingSchemeVersionMajor + 1}.0`
    ])('should name format %s above the coding results and close with them', async format => {
      const instant = jest.spyOn(TestBed.inject(TranslateService), 'instant');

      await checkCodingInFormat(format);

      expect(instant).toHaveBeenCalledWith('workspace.coding-scheme-format-newer', { format, supported });
      expect(snackBarStub.open).toHaveBeenCalledWith('workspace.coding-scheme-format-newer', 'close');
      expect((snackBarStub.open as jest.Mock).mock.invocationCallOrder[0])
        .toBeGreaterThan((dialogStub.open as jest.Mock).mock.invocationCallOrder[0]);
      // room below the results for the hint
      expect(resultsPosition()).toEqual({ top: '5vh' });
      expect(hint.dismiss).not.toHaveBeenCalled();

      // as MatDialogRef.afterClosed does: once, then done
      resultsClosed.next();
      resultsClosed.complete();

      expect(hint.dismiss).toHaveBeenCalled();
    });

    it('should close the hint with the preview when the coding results outlive it', async () => {
      await checkCodingInFormat(`${CodingSchemeVersionMajor}.${CodingSchemeVersionMinor + 1}`);

      component.ngOnDestroy();

      expect(hint.dismiss).toHaveBeenCalled();
    });

    it.each([
      supported,
      `${CodingSchemeVersionMajor - 1}.${CodingSchemeVersionMinor + 1}`,
      undefined
    ])('should say nothing of format %s', async format => {
      await checkCodingInFormat(format);

      expect(dialogStub.open).toHaveBeenCalledWith(ShowCodingResultsComponent, expect.anything());
      expect(resultsPosition()).toBeUndefined();
      expect(snackBarStub.open).not.toHaveBeenCalled();
    });
  });

  describe('printing', () => {
    it('should ask to save the unit first while it has unsaved changes', () => {
      jest.spyOn(unitStoresStub, 'changed').mockReturnValue(true);

      component.showPrintOptions();

      expect(dialogStub.open).not.toHaveBeenCalled();
      expect(snackBarStub.open).toHaveBeenCalledWith(
        'workspace.save-unit-before-check',
        'workspace.error',
        expect.anything()
      );
    });

    it.each([
      [[{ key: 'printPreviewHeight', value: 1000 }], true],
      [undefined, false]
    ])('should open the print view when the options dialog closes with %j: %s', (options, printed) => {
      (dialogStub.open as jest.Mock).mockReturnValue({ afterClosed: () => of(options) });
      jest.spyOn(window, 'open').mockReturnValue(null);

      component.showPrintOptions();

      expect(window.open).toHaveBeenCalledTimes(printed ? 1 : 0);
    });
  });
});
