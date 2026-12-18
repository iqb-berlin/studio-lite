import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { AuthDataDto, UnitPropertiesDto } from '@studio-lite-lib/api-dto';
import { Overlay } from '@angular/cdk/overlay';
import { environment } from '../../../../../environments/environment';
import { UnitPlayerComponent } from './unit-player.component';
import { ReviewService } from '../../services/review.service';
import { ReviewBackendService } from '../../services/review-backend.service';
import { AppService } from '../../../../services/app.service';
import { HeartbeatService } from '../../../../services/heartbeat.service';
import { ModuleService } from '../../../../services/module.service';
import { WorkspaceBackendService } from '../../../workspace/services/workspace-backend.service';
import { WorkspaceService } from '../../../workspace/services/workspace.service';
import { UnitData } from '../../models/unit-data.class';
import { VeronaModuleClass } from '../../../../models/verona-module.class';

describe('UnitPlayerComponent', () => {
  let component: UnitPlayerComponent;
  let fixture: ComponentFixture<UnitPlayerComponent>;
  let mockReviewService: jest.Mocked<ReviewService>;
  let mockReviewBackendService: jest.Mocked<ReviewBackendService>;
  let mockAppService: jest.Mocked<AppService>;
  let mockModuleService: jest.Mocked<ModuleService>;
  let mockWorkspaceBackendService: jest.Mocked<WorkspaceBackendService>;
  let mockWorkspaceService: jest.Mocked<WorkspaceService>;
  let mockTranslateService: jest.Mocked<TranslateService>;
  let mockSnackBar: jest.Mocked<MatSnackBar>;
  let mockActivatedRoute: Partial<ActivatedRoute>;
  let paramsSubject: Subject<{ u: string }>;

  const mockUnitData: UnitData = {
    databaseId: 1,
    sequenceId: 0,
    playerId: 'player-1',
    responses: {},
    definition: 'test definition',
    name: 'Test Unit'
  };

  beforeEach(async () => {
    paramsSubject = new Subject<{ u: string }>();

    mockReviewService = {
      units: [mockUnitData],
      currentUnitSequenceId: 0,
      reviewId: 123,
      loadReviewData: jest.fn().mockReturnValue(of(undefined)),
      setHeaderText: jest.fn(),
      setUnitNavigationRequest: jest.fn(),
      bookletConfig: { pagingMode: 'separate' },
      reviewConfig: {
        showMetadata: false,
        showCoding: false,
        showOthersComments: false
      }
    } as never;

    mockReviewBackendService = {
      getUnitProperties: jest.fn().mockReturnValue(of({
        key: 'unit-1',
        name: 'Test Unit',
        player: 'player-1'
      })),
      getUnitDefinition: jest.fn().mockReturnValue(of({
        definition: 'test definition'
      }))
    } as never;

    mockAppService = {
      authData: { userId: 1 },
      authDataChanged: new Subject<AuthDataDto>(),
      postMessage$: new Subject()
    } as never;

    mockModuleService = {
      players: { 'player-1': {} },
      widgets: {},
      loadWidgets: jest.fn().mockResolvedValue(undefined),
      getModuleHtml: jest.fn().mockResolvedValue('<html lang="">Widget</html>')
    } as never;

    mockWorkspaceBackendService = {
      getDirectDownloadLink: jest.fn().mockReturnValue('http://test.com/download')
    } as never;

    mockWorkspaceService = {} as never;

    mockTranslateService = {
      instant: jest.fn((key: string) => key)
    } as never;

    mockSnackBar = {
      open: jest.fn()
    } as never;

    mockActivatedRoute = {
      params: paramsSubject.asObservable()
    };

    await TestBed.configureTestingModule({
      imports: [
        UnitPlayerComponent,
        TranslateModule.forRoot(),
        MatSnackBarModule
      ],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: ReviewService, useValue: mockReviewService },
        { provide: ReviewBackendService, useValue: mockReviewBackendService },
        { provide: AppService, useValue: mockAppService },
        { provide: HeartbeatService, useValue: { refreshActivityPulse: jest.fn() } },
        { provide: ModuleService, useValue: mockModuleService },
        { provide: WorkspaceBackendService, useValue: mockWorkspaceBackendService },
        { provide: WorkspaceService, useValue: mockWorkspaceService },
        { provide: TranslateService, useValue: mockTranslateService },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: 'SERVER_URL', useValue: environment.backendUrl }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UnitPlayerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('gotoUnit()', () => {
    beforeEach(() => {
      mockReviewService.currentUnitSequenceId = 5;
      mockReviewService.units = Array.from({ length: 10 }, (_, i) => ({
        databaseId: i + 1,
        sequenceId: i,
        playerId: `player-${i}`,
        responses: {},
        definition: `def-${i}`,
        name: `Unit ${i + 1}`
      }));
    });

    it('should navigate to next unit', () => {
      component.gotoUnit('next');

      expect(mockReviewService.setUnitNavigationRequest).toHaveBeenCalledWith(6);
    });

    it('should navigate to previous unit', () => {
      component.gotoUnit('previous');

      expect(mockReviewService.setUnitNavigationRequest).toHaveBeenCalledWith(4);
    });

    it('should navigate to first unit', () => {
      component.gotoUnit('first');

      expect(mockReviewService.setUnitNavigationRequest).toHaveBeenCalledWith(-1);
    });

    it('should navigate to last unit', () => {
      component.gotoUnit('last');

      expect(mockReviewService.setUnitNavigationRequest).toHaveBeenCalledWith(10);
    });

    it('should navigate to end page', () => {
      component.gotoUnit('end');

      expect(mockReviewService.setUnitNavigationRequest).toHaveBeenCalledWith(10);
    });

    // Player spec 7.0 names the target in capitals (#2064).
    it.each([
      ['NEXT', 6],
      ['END', 10]
    ])('should follow the target %s a player of spec 7.0 names in capitals', (target, sequenceId) => {
      component.gotoUnit(target);

      expect(mockReviewService.setUnitNavigationRequest).toHaveBeenCalledWith(sequenceId);
    });

    it('should show the message for an unknown target when the target is no string', () => {
      expect(() => component.gotoUnit({ id: 'next' } as unknown as string)).not.toThrow();

      expect(mockReviewService.setUnitNavigationRequest).not.toHaveBeenCalled();
      expect(mockSnackBar.open).toHaveBeenCalled();
    });

    it('should show snackbar for unknown navigation target', () => {
      component.gotoUnit('unknown');

      expect(mockSnackBar.open).toHaveBeenCalledWith(
        'workspace.player-send-unit-navigation-request',
        '',
        { duration: 3000 }
      );
    });
  });

  // What a player reports is kept with the unit of the review it belongs to, and handed back to the
  // player when the review returns to that unit.
  describe('the state a player reports', () => {
    type StartCommand = {
      sessionId: string,
      unitState: { dataParts: object, presentationProgress: string, responseProgress: string }
    };

    const unit = (sequenceId: number): UnitData => ({
      ...mockUnitData, responses: {}, databaseId: 10 + sequenceId, sequenceId
    });
    let units: UnitData[];

    beforeEach(() => {
      units = [unit(0), unit(1), unit(2)];
      mockReviewService.units = units;
      component.playerApiVersion = 7;
    });

    /** Shows the unit, as paging to it does, before the player is started on it. */
    const showUnit = (unitData: UnitData): void => {
      component.unitData = unitData;
      component.onLoadUnitProperties();
    };

    /** Starts the player on the unit shown and answers the start command. */
    const start = (): StartCommand => {
      const postMessage = jest.fn();
      (component as { postMessageTarget: Window | undefined }).postMessageTarget = { postMessage } as never;
      component.sendChangeData();
      return postMessage.mock.calls[0][0] as StartCommand;
    };

    const visit = (unitData: UnitData): StartCommand => {
      showUnit(unitData);
      return start();
    };

    const report = (unitState: object, sessionId?: string): void => component.handleIncomingMessage({
      data: { type: 'vopStateChangedNotification', sessionId, unitState },
      source: component.iFrameElement!.contentWindow
    } as MessageEvent);

    it('should keep the data parts the player does not send again (#2164)', () => {
      const { sessionId } = visit(units[0]);
      report({ dataParts: { answer1: 'test', answer2: 'data' } }, sessionId);
      report({ dataParts: { answer2: 'changed' } }, sessionId);
      report({}, sessionId);

      expect(visit(units[0]).unitState.dataParts).toEqual({ answer1: 'test', answer2: 'changed' });
    });

    // A player reports only what has changed since it was started, and stars and nemo take the
    // progress of the start command over (#2169).
    it('should give a player back the progress it reported last when the review returns to the unit', () => {
      const { sessionId } = visit(units[0]);
      report({ presentationProgress: 'SOME', responseProgress: 'COMPLETE' }, sessionId);
      report({ dataParts: { a: 'answer' } }, sessionId);
      visit(units[1]);

      const { unitState } = visit(units[0]);

      expect([unitState.presentationProgress, unitState.responseProgress]).toEqual(['SOME', 'COMPLETE']);
    });

    it('should not give the progress of one unit to another (#2169)', () => {
      const first = visit(units[0]);
      report({ presentationProgress: 'COMPLETE', responseProgress: 'COMPLETE' }, first.sessionId);
      const second = visit(units[1]);
      report({ dataParts: { b: 'answer' } }, second.sessionId);
      visit(units[0]);

      const { unitState } = visit(units[1]);

      expect([second.unitState.presentationProgress, unitState.presentationProgress, unitState.responseProgress])
        .toEqual(['NONE', 'NONE', 'NONE']);
    });

    // aspect reports the unit it leaves while it takes it down, which it does on the next start
    // command: the report arrives after that start, under the session of the unit left (#2172)
    it('should keep a report that arrives after the next start with the unit it belongs to', () => {
      const first = visit(units[0]);
      visit(units[1]);

      report({ dataParts: { a: 'last answer' }, presentationProgress: 'COMPLETE' }, first.sessionId);

      expect(visit(units[1]).unitState.dataParts).toEqual({});
      const { unitState } = visit(units[0]);
      expect(unitState.dataParts).toEqual({ a: 'last answer' });
      expect(unitState.presentationProgress).toBe('COMPLETE');
    });

    // paging on twice: the review shows the third unit before the player is started on it (#2172)
    it('should keep a report with the unit it belongs to when the review has moved on', () => {
      const second = visit(units[1]);
      showUnit(units[2]);

      report({ dataParts: { b: 'answer' } }, second.sessionId);

      expect(start().unitState.dataParts).toEqual({});
      expect(visit(units[1]).unitState.dataParts).toEqual({ b: 'answer' });
    });

    // the session names the unit a report belongs to; the player API requires it in every report
    it('should keep no report without a session (#2172)', () => {
      visit(units[0]);

      report({ dataParts: { a: 'answer' } });

      expect(visit(units[0]).unitState.dataParts).toEqual({});
    });
  });

  describe('postStore()', () => {
    beforeEach(() => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        sessionId: string;
        playerApiVersion: number;
      };
      componentWithPrivates.postMessageTarget = {
        postMessage: jest.fn()
      } as never;
      componentWithPrivates.sessionId = 'test-session';
    });

    it('should not post message when postMessageTarget is not set', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
      };
      componentWithPrivates.postMessageTarget = undefined;

      expect(() => component.postStore('test definition')).not.toThrow();
    });

    it('should post message with API version 1 format', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 1;
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('test definition');

      expect(postMessageSpy).toHaveBeenCalledWith(
        {
          type: 'vo.ToPlayer.DataTransfer',
          sessionId: 'test-session',
          unitDefinition: 'test definition'
        },
        '*'
      );
    });

    it('should post message with API version 2+ format', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 2;
      component.unitData.responses = { test: 'data' };
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('test definition');

      expect(postMessageSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'vopStartCommand',
          sessionId: 'test-session',
          unitDefinition: 'test definition'
        }),
        '*'
      );
    });

    // An empty string is not the definition of a unit that has none; the testcenter leaves it out (#719).
    it('should start a player on a unit without definition without one', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 6;
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('');

      expect(postMessageSpy.mock.calls[0][0]).not.toHaveProperty('unitDefinition');
    });

    it('should send stateReportPolicy to players below spec version 5', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 3;
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('test definition');

      expect((postMessageSpy.mock.calls[0][0] as { playerConfig: object }).playerConfig)
        .toHaveProperty('stateReportPolicy', 'eager');
    });

    // Player spec 7.0 writes the values of its enumerations in capitals; the booklet config keeps the
    // lower case it is stored in (#2064).
    it.each([
      [6, 'concat-scroll', ['next', 'previous', 'first', 'last', 'end'], 'none'],
      [7, 'CONCAT_SCROLL', ['NEXT', 'PREVIOUS', 'FIRST', 'LAST', 'END'], 'NONE']
    ])('should start a player of version %s with the paging mode %s, the targets %j and the progress %s',
      (version, pagingMode, targets, progress) => {
        mockReviewService.bookletConfig = { pagingMode: 'concat-scroll' } as never;
        const componentWithPrivates = component as {
          postMessageTarget: Window | undefined;
          playerApiVersion: number;
        };
        componentWithPrivates.playerApiVersion = version;
        const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

        component.postStore('test definition');

        const message = postMessageSpy.mock.calls[0][0] as {
          playerConfig: { pagingMode: string, enabledNavigationTargets: string[] },
          unitState: { presentationProgress: string, responseProgress: string }
        };
        expect(message.playerConfig.pagingMode).toBe(pagingMode);
        expect(message.playerConfig.enabledNavigationTargets).toEqual(targets);
        expect(message.unitState).toEqual(expect.objectContaining({
          presentationProgress: progress, responseProgress: progress
        }));
        expect(mockReviewService.bookletConfig.pagingMode).toBe('concat-scroll');
      });

    it('should omit stateReportPolicy from spec version 5 on', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 6;
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('test definition');

      expect((postMessageSpy.mock.calls[0][0] as { playerConfig: object }).playerConfig)
        .not.toHaveProperty('stateReportPolicy');
    });

    it('should send the definition type at the top level when it is known', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 6;
      component.unitData.definitionType = 'aspect-unit-definition@4.12.0';
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('test definition');

      const message = postMessageSpy.mock.calls[0][0] as { unitDefinitionType?: string; playerConfig: object };
      expect(message.unitDefinitionType).toBe('aspect-unit-definition@4.12.0');
      expect(message.playerConfig).not.toHaveProperty('unitDefinitionType');
    });

    it('should send no definition type when none is known', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 6;
      component.unitData.definitionType = undefined;
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('test definition');

      expect(postMessageSpy.mock.calls[0][0]).not.toHaveProperty('unitDefinitionType');
    });

    // ReviewService.loadReviewData gives a unit an empty string as its responses until the player reports some.
    it('should start the player with empty data parts for a unit without responses', () => {
      const componentWithPrivates = component as {
        postMessageTarget: Window | undefined;
        playerApiVersion: number;
      };
      componentWithPrivates.playerApiVersion = 6;
      component.unitData.responses = '';
      const postMessageSpy = jest.spyOn(componentWithPrivates.postMessageTarget!, 'postMessage');

      component.postStore('test definition');

      expect(postMessageSpy.mock.calls[0][0]).toHaveProperty(['unitState', 'dataParts'], {});
    });
  });

  describe('sendChangeData()', () => {
    it('should keep the definition type that comes with a loaded definition', () => {
      component.unitData.definition = '';
      mockReviewBackendService.getUnitDefinition.mockReturnValue(of({
        definition: 'loaded definition',
        definitionType: 'aspect-unit-definition@4.12.0'
      }));
      const postStoreSpy = jest.spyOn(component, 'postStore');

      component.sendChangeData();

      expect(component.unitData.definitionType).toBe('aspect-unit-definition@4.12.0');
      expect(postStoreSpy).toHaveBeenCalledWith('loaded definition');
    });

    it('should not load the definition again for a unit shown before', () => {
      component.unitData.definition = 'shown before';
      const postStoreSpy = jest.spyOn(component, 'postStore');

      component.sendChangeData();

      expect(mockReviewBackendService.getUnitDefinition).not.toHaveBeenCalled();
      expect(postStoreSpy).toHaveBeenCalledWith('shown before');
    });

    // a player kept running for the unit before still showed it (#2003)
    it('should empty the player and say so when the definition could not be loaded', () => {
      component.unitData.definition = '';
      component.iFrameElement!.srcdoc = 'the player with the unit before';
      mockReviewBackendService.getUnitDefinition.mockReturnValue(of(null));
      const postStoreSpy = jest.spyOn(component, 'postStore');

      component.sendChangeData();

      expect(postStoreSpy).not.toHaveBeenCalled();
      expect(component.message).toBe('workspace.unit-definition-not-loaded');
      expect(component.iFrameElement!.srcdoc).toBe('');
    });
  });

  describe('onLoadUnitProperties()', () => {
    it('should drop the page list of the unit left behind', () => {
      component.setPageList(['p1', 'p2', 'p3'], 'p1');

      component.onLoadUnitProperties();

      expect(component.pageList).toEqual([]);
    });

    it.each([
      ['Test Unit', '1: unit-1 - Test Unit'],
      ['', '1: unit-1']
    ])('should head the unit with its position, its key and its name "%s"', (name, header) => {
      const properties: UnitPropertiesDto = {
        id: 1, key: 'unit-1', name, player: 'player-1'
      };
      mockReviewBackendService.getUnitProperties.mockReturnValue(of(properties));

      component.onLoadUnitProperties();

      expect(mockReviewService.setHeaderText).toHaveBeenCalledWith(header);
    });

    // The player and the header went on showing the unit before, while a comment went to the
    // unit the route names (#2003).
    it('should show neither the player nor the header of the unit before when the unit cannot be loaded', () => {
      component.unitData = { ...mockUnitData, name: 'Aufgabe 2' };
      component.iFrameElement!.srcdoc = 'the player with the unit before';
      mockReviewBackendService.getUnitProperties.mockReturnValue(of(null));

      component.onLoadUnitProperties();

      expect(component.message).toBe('workspace.unit-not-found');
      expect(component.iFrameElement!.srcdoc).toBe('');
      expect(mockReviewService.setHeaderText).toHaveBeenCalledWith('Aufgabe 2');
    });

    // The notice of the workspace sends to "Properties", which a review does not have (#2584).
    it.each([
      ['names no player', undefined],
      ['names a player that is not installed', 'player-2']
    ])('should say without pointing to the properties that a unit that %s cannot be shown', (_, player) => {
      component.iFrameElement!.srcdoc = 'the player with the unit before';
      mockReviewBackendService.getUnitProperties.mockReturnValue(of({ id: 1, key: 'unit-1', player }));

      component.onLoadUnitProperties();

      expect(component.message).toBe('review.no-player');
      expect(component.iFrameElement!.srcdoc).toBe('');
    });
  });

  describe('following the route', () => {
    const reviewUnits = (count: number): UnitData[] => Array.from({ length: count }, (_, i) => ({
      databaseId: 100 + i,
      sequenceId: i,
      playerId: '',
      responses: {},
      definition: '',
      name: ''
    }));

    // The route is followed from the task after the view is there. In the test, no player reports
    // ready, so the unit asked for stays the one being loaded.
    const followRoute = (params: Subject<{ u: string }>): void => {
      mockActivatedRoute.params = params.asObservable();
      component.ngAfterViewInit();
      tick();
    };

    it('should load the review first when a unit is opened by its link', fakeAsync(() => {
      mockReviewService.units = [];
      mockReviewService.loadReviewData.mockImplementation(() => {
        mockReviewService.units = reviewUnits(3);
        return of(undefined);
      });
      const params = new Subject<{ u: string }>();
      followRoute(params);

      params.next({ u: '2' });
      tick();

      expect(mockReviewService.loadReviewData).toHaveBeenCalled();
      expect(mockReviewBackendService.getUnitProperties).toHaveBeenCalledWith(123, 102);
    }));

    it('should not load the review again when paging to another unit', fakeAsync(() => {
      mockReviewService.units = reviewUnits(3);
      const params = new Subject<{ u: string }>();
      followRoute(params);

      params.next({ u: '1' });
      tick();

      expect(mockReviewService.loadReviewData).not.toHaveBeenCalled();
      expect(mockReviewBackendService.getUnitProperties).toHaveBeenCalledWith(123, 101);
    }));

    it('should not let a late answer for the unit left behind replace the unit chosen after it', fakeAsync(() => {
      mockReviewService.units = reviewUnits(3);
      const lateProperties = new Subject<UnitPropertiesDto | null>();
      mockReviewBackendService.getUnitProperties.mockImplementation((_, unitId) => (
        unitId === 100 ? lateProperties.asObservable() : of({ id: unitId, key: 'second' })));
      const params = new BehaviorSubject({ u: '0' });
      followRoute(params);

      params.next({ u: '1' });
      tick();
      lateProperties.next({ id: 100, key: 'first' });

      expect(mockReviewService.setHeaderText).toHaveBeenLastCalledWith('2: second');
    }));
  });

  describe('page navigation (#1800)', () => {
    const renderWith = (pageNaviButtons?: string): HTMLElement => {
      mockReviewService.bookletConfig = { pagingMode: 'separate', pageNaviButtons };
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };

    it('should be shown when pageNaviButtons is not set, as its default SEPARATE_BOTTOM', () => {
      const element = renderWith(undefined);

      expect(element.querySelector('studio-lite-page-navigation')).not.toBeNull();
      expect(element.querySelector('.unit-host.with-footer')).not.toBeNull();
    });

    it('should be shown when pageNaviButtons is left empty in the review settings', () => {
      expect(renderWith('').querySelector('studio-lite-page-navigation')).not.toBeNull();
    });

    it('should be shown when pageNaviButtons is SEPARATE_BOTTOM', () => {
      expect(renderWith('SEPARATE_BOTTOM').querySelector('studio-lite-page-navigation')).not.toBeNull();
    });

    it('should be hidden when pageNaviButtons is OFF', () => {
      const element = renderWith('OFF');

      expect(element.querySelector('studio-lite-page-navigation')).toBeNull();
      expect(element.querySelector('.unit-host.with-footer')).toBeNull();
    });
  });

  describe('handleWidgetCall', () => {
    it('loads widgets when none are cached', fakeAsync(() => {
      mockModuleService.widgets = {} as ModuleService['widgets'];

      const calcWidget = {
        key: 'calc@1.0',
        metadata: { model: 'CALC', type: 'WIDGET' }
      } as VeronaModuleClass;

      (mockModuleService.loadWidgets as jest.Mock).mockImplementation(
        () => {
          mockModuleService.widgets = { 'calc@1.0': calcWidget } as ModuleService['widgets'];
          return Promise.resolve();
        }
      );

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
        callId: 'c1',
        widgetType: 'CALC',
        parameters: [{ key: 'K', value: 'v' }],
        state: 's'
      });

      tick();

      expect(mockModuleService.loadWidgets).toHaveBeenCalled();
      expect(mockModuleService.getModuleHtml).toHaveBeenCalledWith(calcWidget);
    }));

    it('skips loadWidgets when widgets are already cached', fakeAsync(() => {
      const calcWidget = {
        key: 'calc@1.0',
        metadata: { model: 'CALC', type: 'WIDGET' }
      } as VeronaModuleClass;
      mockModuleService.widgets = { 'calc@1.0': calcWidget } as ModuleService['widgets'];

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

      expect(mockModuleService.loadWidgets).not.toHaveBeenCalled();
      expect(mockModuleService.getModuleHtml).toHaveBeenCalledWith(calcWidget);
    }));

    it('warns when no matching widget is found', fakeAsync(() => {
      mockModuleService.widgets = {} as ModuleService['widgets'];
      (mockModuleService.loadWidgets as jest.Mock).mockResolvedValue(undefined);

      component.handleWidgetCall({
        callId: 'c3',
        widgetType: 'NONEXISTENT'
      });

      tick();

      expect(mockSnackBar.open).toHaveBeenCalled();
      expect(mockModuleService.getModuleHtml).not.toHaveBeenCalled();
    }));

    it('opens overlay with correct inputs', fakeAsync(() => {
      const calcWidget = {
        key: 'calc@1.0',
        metadata: { model: 'CALC', type: 'WIDGET' }
      } as VeronaModuleClass;
      mockModuleService.widgets = { 'calc@1.0': calcWidget } as ModuleService['widgets'];

      const fakeInstance = {
        widgetHtml: '',
        widgetCallData: undefined as unknown,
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
      component.postMessageTarget = playerTarget as never;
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
});
