import { AccessLevel } from '@studio-lite/shared-code';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { NO_ERRORS_SCHEMA, signal, WritableSignal } from '@angular/core';
import { createMock } from '@golevelup/ts-jest';
import { of, BehaviorSubject, NEVER } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { UnitEditorComponent } from './unit-editor.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitStoresService } from '../../services/unit-stores.service';
import { ModuleService } from '../../../../services/module.service';
import { AppService } from '../../../../services/app.service';
import { UnitDefinitionStore } from '../../classes/unit-definition-store';
import { UnitLockService } from '../../services/unit-lock.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';
import { HeartbeatService } from '../../../../services/heartbeat.service';

describe('UnitEditorComponent', () => {
  let component: UnitEditorComponent;
  let fixture: ComponentFixture<UnitEditorComponent>;

  let backendServiceMock: jest.Mocked<WorkspaceBackendService>;
  let workspaceServiceMock: WorkspaceService;
  let settingsLoaded: WritableSignal<boolean>;
  let unitStoresMock: { definitionStore: jest.Mock; propertiesStore: jest.Mock; loadDefinitionStore: jest.Mock };
  let moduleServiceMock: ModuleService;
  let appServiceMock: AppService;
  let translateServiceMock: TranslateService;
  let unitLockMock: {
    editing: WritableSignal<boolean>; unitAccessLevel: WritableSignal<AccessLevel>; showReadOnlyChange: jest.Mock
  };

  beforeEach(async () => {
    backendServiceMock = {
      getDirectDownloadLink: jest.fn().mockReturnValue('link')
    } as unknown as jest.Mocked<WorkspaceBackendService>;

    settingsLoaded = signal(true);
    workspaceServiceMock = {
      selectedWorkspaceId: 1,
      settingsLoaded: settingsLoaded.asReadonly(),
      selectedUnit$: new BehaviorSubject<number>(1)
    } as unknown as WorkspaceService;

    unitStoresMock = {
      definitionStore: jest.fn().mockReturnValue({
        setData: jest.fn()
      } as unknown as UnitDefinitionStore),
      propertiesStore: jest.fn(),
      loadDefinitionStore: jest.fn()
    };

    moduleServiceMock = {
      players: {},
      editors: {},
      schemers: {},
      loadList: jest.fn().mockResolvedValue(undefined)
    } as unknown as ModuleService;

    appServiceMock = {
      postMessage$: of()
    } as unknown as AppService;

    translateServiceMock = {
      instant: jest.fn().mockReturnValue('')
    } as unknown as TranslateService;

    unitLockMock = { editing: signal(true), unitAccessLevel: signal(AccessLevel.Guest), showReadOnlyChange: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [
        MatSnackBarModule,
        TranslateModule.forRoot()
      ],
      providers: [
        provideHttpClient(),
        {
          provide: WorkspaceBackendService,
          useValue: backendServiceMock
        },
        {
          provide: WorkspaceService,
          useValue: workspaceServiceMock
        },
        {
          provide: UnitStoresService,
          useValue: unitStoresMock
        },
        {
          provide: ModuleService,
          useValue: moduleServiceMock
        },
        {
          provide: AppService,
          useValue: appServiceMock
        },
        {
          provide: TranslateService,
          useValue: translateServiceMock
        },
        {
          provide: UnitLockService,
          useValue: unitLockMock
        },
        {
          provide: HeartbeatService,
          useValue: createMock<HeartbeatService>()
        },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }],
      schemas: [NO_ERRORS_SCHEMA]
    })
      .overrideComponent(UnitEditorComponent, {
        set: { template: '<iframe #hostingIframe studioLiteTrackIframeActivity></iframe>' }
      })
      .compileComponents();

    fixture = TestBed.createComponent(UnitEditorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should handle data transfer messages for the current session', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    component.iFrameElement = frame;
    component.sessionId = 's1';

    const store = {
      setData: jest.fn()
    } as unknown as UnitDefinitionStore;
    unitStoresMock.definitionStore.mockReturnValue(store);

    const message = new MessageEvent('message', {
      data: {
        type: 'vo.FromAuthoringModule.DataTransfer',
        sessionId: 's1',
        variables: { v: 1 },
        unitDefinition: '<xml />'
      },
      source: frame.contentWindow as Window
    });

    component.handleIncomingMessage(message);

    expect(store.setData).toHaveBeenCalledWith({ v: 1 }, '<xml />');
  });

  it('should ignore messages from other sources', () => {
    const frame = document.createElement('iframe');
    const otherFrame = document.createElement('iframe');
    document.body.appendChild(frame);
    document.body.appendChild(otherFrame);
    component.iFrameElement = frame;
    component.sessionId = 's1';

    const store = {
      setData: jest.fn()
    } as unknown as UnitDefinitionStore;
    unitStoresMock.definitionStore.mockReturnValue(store);

    const message = new MessageEvent('message', {
      data: {
        type: 'vo.FromAuthoringModule.DataTransfer',
        sessionId: 's1',
        variables: { v: 1 },
        unitDefinition: '<xml />'
      },
      source: otherFrame.contentWindow as Window
    });

    component.handleIncomingMessage(message);

    expect(store.setData).not.toHaveBeenCalled();
  });

  // The module being replaced keeps its window: srcdoc navigation leaves contentWindow untouched, so
  // the source check passes for a message the outgoing editor sends while the next one is being
  // fetched. The session id is what rejects it, and a rebuild empties it.
  it('should ignore a definition change from the module being replaced', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    component.iFrameElement = frame;
    component.sessionId = '';

    const store = {
      setData: jest.fn()
    } as unknown as UnitDefinitionStore;
    unitStoresMock.definitionStore.mockReturnValue(store);

    const message = new MessageEvent('message', {
      data: {
        type: 'voeDefinitionChangedNotification',
        sessionId: 'session-of-the-old-module',
        variables: { v: 1 },
        unitDefinition: '<xml />'
      },
      source: frame.contentWindow as Window
    });

    component.handleIncomingMessage(message);

    expect(store.setData).not.toHaveBeenCalled();
  });

  // Editor spec 4.6 reports the format of the definition beside it (#1368).
  describe('unitDefinitionType in a definition change', () => {
    const notify = (extra: Record<string, unknown>) => {
      const frame = document.createElement('iframe');
      document.body.appendChild(frame);
      component.iFrameElement = frame;
      component.sessionId = 's1';
      component.editorApiVersion = 4;
      const store = { setData: jest.fn() } as unknown as UnitDefinitionStore;
      unitStoresMock.definitionStore.mockReturnValue(store);
      component.handleIncomingMessage(new MessageEvent('message', {
        data: {
          type: 'voeDefinitionChangedNotification',
          sessionId: 's1',
          variables: { v: 1 },
          unitDefinition: '<xml />',
          ...extra
        },
        source: frame.contentWindow as Window
      }));
      return store;
    };

    it('should hand the reported type to the store', () => {
      const store = notify({ unitDefinitionType: 'aspect-unit-definition@4.12.0' });

      expect(store.setData)
        .toHaveBeenCalledWith({ v: 1 }, '<xml />', 'aspect-unit-definition@4.12.0', expect.anything());
    });

    it('should hand on no type when the editor reports none', () => {
      const store = notify({});

      expect(store.setData).toHaveBeenCalledWith({ v: 1 }, '<xml />', undefined, expect.anything());
    });

    it('should ignore a type that is not a string', () => {
      const store = notify({ unitDefinitionType: { name: 'aspect' } });

      expect(store.setData).toHaveBeenCalledWith({ v: 1 }, '<xml />', undefined, expect.anything());
    });
  });

  // Editor spec 4.0 reports what the unit needs beside the definition (#1602).
  describe('dependencies in a definition change', () => {
    const notify = (editorApiVersion: number, extra: Record<string, unknown>) => {
      const frame = document.createElement('iframe');
      document.body.appendChild(frame);
      component.iFrameElement = frame;
      component.sessionId = 's1';
      component.editorApiVersion = editorApiVersion;
      const store = { setData: jest.fn() } as unknown as UnitDefinitionStore;
      unitStoresMock.definitionStore.mockReturnValue(store);
      component.handleIncomingMessage(new MessageEvent('message', {
        data: {
          type: 'voeDefinitionChangedNotification', sessionId: 's1', variables: [], ...extra
        },
        source: frame.contentWindow as Window
      }));
      return store;
    };

    it('should hand on the lists of an editor of spec 5.0', () => {
      const store = notify(5, {
        unitDefinition: '<xml />',
        dependenciesToPlay: [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }, { id: 'CALC', type: 'WIDGET' }],
        dependenciesToEdit: [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }]
      });

      expect(store.setData).toHaveBeenCalledWith([], '<xml />', undefined, {
        toPlay: [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }, { id: 'CALC', type: 'WIDGET' }],
        toEdit: [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }]
      });
    });

    it('should take the lower-case types of spec 4.0, and a missing list for none', () => {
      const store = notify(4, {
        unitDefinition: '<xml />',
        dependenciesToPlay: [{ id: 'GeoGebra.itcr.zip', type: 'file' }, { id: 'https://example.org', type: 'service' }]
      });

      expect(store.setData).toHaveBeenCalledWith([], '<xml />', undefined, {
        toPlay: [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }, { id: 'https://example.org', type: 'SERVICE' }],
        toEdit: []
      });
    });

    it('should report no lists for an editor below spec 4.0', () => {
      const store = notify(3, {
        unitDefinition: '<xml />',
        dependenciesToPlay: [{ id: 'GeoGebra.itcr.zip', type: 'file' }]
      });

      expect(store.setData).toHaveBeenCalledWith([], '<xml />', undefined, undefined);
    });

    it('should change nothing when the editor reports no definition', () => {
      const store = notify(5, {
        dependenciesToPlay: [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }],
        sharedParameters: []
      });

      expect(store.setData).not.toHaveBeenCalled();
    });
  });

  // Editor spec 4.0 dropped definitionReportPolicy, and EditorConfig is additionalProperties: false
  // from then on. Editors below that spec version default to 'on-demand' and would wait for a
  // voeGetDefinitionRequest that this app never sends, so they keep getting the property.
  describe('postStore', () => {
    const store = { getData: () => ({ definition: 'def' }) } as unknown as UnitDefinitionStore;

    const editorConfigOf = (target: { postMessage: jest.Mock }) => target.postMessage.mock
      .calls[0][0].editorConfig;

    it('should send definitionReportPolicy to editors below spec version 4', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.editorApiVersion = 3;

      component.postStore(store);

      expect(editorConfigOf(target)).toHaveProperty('definitionReportPolicy', 'eager');
    });

    it('should omit definitionReportPolicy from spec version 4 on', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.editorApiVersion = 4;

      component.postStore(store);

      expect(editorConfigOf(target)).not.toHaveProperty('definitionReportPolicy');
    });

    it('should keep definitionReportPolicy when the version could not be detected', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      // handleIncomingMessage falls back to 2 for an unreadable version -- the safe direction, and the
      // lowest value that still reaches this branch (1 takes the legacy DataTransfer path instead).
      component.editorApiVersion = 2;

      component.postStore(store);

      expect(editorConfigOf(target)).toHaveProperty('definitionReportPolicy', 'eager');
    });

    // Editor spec 5.0 writes the role in capitals (#2065).
    it.each([
      [4, AccessLevel.Commenter, 'commenter'],
      [5, AccessLevel.Commenter, 'COMMENTER'],
      [5, AccessLevel.Super, 'SUPER']
    ])('should give an editor of version %s the access level %s as the role %s', (version, accessLevel, role) => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.editorApiVersion = version;
      unitLockMock.unitAccessLevel.set(accessLevel);

      component.postStore(store);

      expect(editorConfigOf(target).role).toBe(role);
    });

    it('should send the definition type at the top level when it is known', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.editorApiVersion = 4;

      component.postStore({
        getData: () => ({ definition: 'def', definitionType: 'aspect-unit-definition@4.12.0' })
      } as unknown as UnitDefinitionStore);

      const message = target.postMessage.mock.calls[0][0];
      expect(message.unitDefinitionType).toBe('aspect-unit-definition@4.12.0');
      expect(message.editorConfig).not.toHaveProperty('unitDefinitionType');
    });

    it('should send no definition type when none is known', () => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.editorApiVersion = 4;

      component.postStore(store);

      expect(target.postMessage.mock.calls[0][0]).not.toHaveProperty('unitDefinitionType');
    });

    it.each([
      [1, 'vo.ToAuthoringModule.DataTransfer'],
      [4, 'voeStartCommand']
    ])('should start an editor of version %s on a unit without definition with an empty one', (version, type) => {
      const target = { postMessage: jest.fn() };
      component.postMessageTarget = target as never;
      component.editorApiVersion = version;

      component.postStore({ getData: () => ({}) } as unknown as UnitDefinitionStore);

      expect(target.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type, unitDefinition: '' }), '*');
    });
  });

  describe('the conversation with the editor', () => {
    let editorWindow: Window;
    let toEditor: jest.SpyInstance;
    let store: UnitDefinitionStore;

    const fromEditor = (data: object) => component
      .handleIncomingMessage(new MessageEvent('message', { data, source: editorWindow }));

    beforeEach(() => {
      const frame = document.createElement('iframe');
      document.body.appendChild(frame);
      component.iFrameElement = frame;
      editorWindow = frame.contentWindow as Window;
      toEditor = jest.spyOn(editorWindow, 'postMessage').mockImplementation();
      store = { setData: jest.fn(), getData: () => ({ definition: 'def' }) } as unknown as UnitDefinitionStore;
      unitStoresMock.definitionStore.mockReturnValue(store);
      unitStoresMock.loadDefinitionStore.mockReturnValue(of(store));
    });

    // the version the editor reports decides how it is talked to
    it.each([
      [
        'spec 4.0 in its metadata',
        { type: 'voeReadyNotification', metadata: { specVersion: '4.0' } },
        { type: 'voeStartCommand', editorConfig: expect.not.objectContaining({ definitionReportPolicy: 'eager' }) }
      ],
      [
        'API 1.1',
        { type: 'voeReadyNotification', apiVersion: '1.1.0' },
        { type: 'voeStartCommand', editorConfig: expect.objectContaining({ definitionReportPolicy: 'eager' }) }
      ],
      [
        'the ready notification of Verona 1',
        { type: 'vo.FromAuthoringModule.ReadyNotification' },
        { type: 'vo.ToAuthoringModule.DataTransfer' }
      ]
    ])('should start an editor that reports %s in its protocol', (_, ready, start) => {
      fromEditor(ready);

      expect(unitStoresMock.loadDefinitionStore).toHaveBeenCalledWith(1, 1);
      expect(toEditor).toHaveBeenCalledWith(
        expect.objectContaining({ ...start, sessionId: component.sessionId, unitDefinition: 'def' }),
        '*'
      );
      expect(component.sessionId).not.toBe('');
    });

    // Reading the version threw, and the editor never got its unit (#2007).
    it.each([
      ['no version', { type: 'voeReadyNotification' }],
      ['metadata without a spec version', { type: 'voeReadyNotification', metadata: {} }],
      ['a version without a digit', { type: 'voeReadyNotification', metadata: { specVersion: 'latest' } }]
    ])('should start an editor that reports %s as one of version 2', (_, ready) => {
      fromEditor(ready);

      expect(component.editorApiVersion).toBe(2);
      expect(toEditor).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'voeStartCommand',
          editorConfig: expect.objectContaining({ definitionReportPolicy: 'eager' })
        }),
        '*'
      );
    });

    // Ready before the workspace had arrived, the editor was started as a guest, or with the role of the
    // workspace before, and kept it until a reload (#2379).
    it('should wait for the workspace before it starts an editor with the user\'s role', () => {
      settingsLoaded.set(false);

      fromEditor({ type: 'voeReadyNotification', metadata: { specVersion: '4.0' } });
      fixture.detectChanges();
      expect(toEditor).not.toHaveBeenCalled();

      unitLockMock.unitAccessLevel.set(AccessLevel.Developer);
      settingsLoaded.set(true);
      fixture.detectChanges();

      expect(toEditor).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'voeStartCommand',
          editorConfig: expect.objectContaining({ role: 'developer' })
        }),
        '*'
      );
    });

    // A second ready notification, or a unit chosen while the first start waited: each start went out
    it('should start an editor only once when asked again while waiting for the workspace', () => {
      settingsLoaded.set(false);
      fromEditor({ type: 'voeReadyNotification', metadata: { specVersion: '4.0' } });
      fromEditor({ type: 'voeReadyNotification', metadata: { specVersion: '4.0' } });

      settingsLoaded.set(true);
      fixture.detectChanges();

      expect(toEditor.mock.calls.filter(([message]) => message.type === 'voeStartCommand')).toHaveLength(1);
    });

    // The editor kept for the next unit was started at once, without waiting for the workspace
    it('should wait for the workspace before it hands the next unit to the running editor', () => {
      const editorId = 'iqb-editor-aspect@2.4';
      moduleServiceMock.editors = { [editorId]: createMock<VeronaModuleClass>() };
      unitStoresMock.propertiesStore.mockReturnValue({ getData: () => ({ editor: editorId }) });
      workspaceServiceMock.loadUnitProperties = jest.fn(() => of(undefined));
      component.editorApiVersion = 4;
      component.lastVeronaModuleId = editorId;
      component.postMessageTarget = editorWindow;
      component.unitLoaded.next(true);
      // the running editor was started for editing, as the unit is edited (#87)
      (component as unknown as { startedForEditing: boolean }).startedForEditing = true;
      settingsLoaded.set(false);

      component.onSelectedUnitChange();
      fixture.detectChanges();
      expect(toEditor).not.toHaveBeenCalled();

      unitLockMock.unitAccessLevel.set(AccessLevel.Developer);
      settingsLoaded.set(true);
      fixture.detectChanges();

      expect(toEditor).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'voeStartCommand',
          editorConfig: expect.objectContaining({ role: 'developer' })
        }),
        '*'
      );
    });

    // The editor kept for the next unit is started under the session of that unit, so a change it still
    // reports under the session of the unit before is not written into the next one (#2172).
    it('should not take a change reported under the session of the unit before for the next unit', () => {
      fromEditor({ type: 'voeReadyNotification', metadata: { specVersion: '4.0' } });
      const sessionOfTheUnitBefore = component.sessionId;
      component.sendUnitDefinition(2);

      fromEditor({
        type: 'voeDefinitionChangedNotification',
        sessionId: sessionOfTheUnitBefore,
        variables: [],
        unitDefinition: 'the definition of the unit before'
      });

      expect(store.setData).not.toHaveBeenCalled();
    });

    // the definition stays as it is; saved, it would otherwise be lost
    it('should keep the definition when a change notification carries none', () => {
      component.sessionId = 's1';
      component.editorApiVersion = 4;

      fromEditor({ type: 'voeDefinitionChangedNotification', sessionId: 's1', variables: [] });

      expect(store.setData).not.toHaveBeenCalled();
    });

    it('should hand the shared parameters an editor reports to the next start', () => {
      component.sessionId = 's1';
      component.editorApiVersion = 4;
      fromEditor({
        type: 'voeDefinitionChangedNotification', sessionId: 's1', sharedParameters: [{ key: 'k', value: 'v' }]
      });

      component.postStore(store);

      expect(toEditor.mock.calls[0][0].editorConfig.sharedParameters).toEqual([{ key: 'k', value: 'v' }]);
    });

    it('should ask a Verona 1 editor for the definition it reports as changed', () => {
      component.sessionId = 's1';
      component.editorApiVersion = 1;

      fromEditor({ type: 'vo.FromAuthoringModule.ChangedNotification', sessionId: 's1' });

      expect(toEditor).toHaveBeenCalledWith({ type: 'vo.ToAuthoringModule.DataRequest', sessionId: 's1' }, '*');
    });

    it('should ignore a definition a Verona 1 editor of another session transfers', () => {
      component.sessionId = 's1';

      fromEditor({
        type: 'vo.FromAuthoringModule.DataTransfer', sessionId: 'old', variables: [], unitDefinition: '<xml />'
      });

      expect(store.setData).not.toHaveBeenCalled();
    });
  });

  // A unit opens for reading; whoever edits it holds its lock (#87).
  it('should not take a definition an editor reports for a unit only read', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    component.iFrameElement = frame;
    component.sessionId = 's1';
    const store = { setData: jest.fn() } as unknown as UnitDefinitionStore;
    unitStoresMock.definitionStore.mockReturnValue(store);
    unitLockMock.editing.set(false);

    component.handleIncomingMessage(new MessageEvent('message', {
      data: {
        type: 'voeDefinitionChangedNotification', sessionId: 's1', unitDefinition: 'def', variables: []
      },
      source: frame.contentWindow as Window
    }));

    expect(store.setData).not.toHaveBeenCalled();
  });

  // An editor without a reading mode of its own lets the user work on a unit only read, and the work is lost once
  // editing starts (#2443).
  describe('a change reported of a unit only read', () => {
    let editorWindow: Window;
    let store: UnitDefinitionStore;

    const input = () => editorWindow.dispatchEvent(new Event('mousedown'));
    const report = (data: object) => component.handleIncomingMessage(new MessageEvent('message', {
      data: { sessionId: 's1', ...data },
      source: editorWindow
    }));
    const reportDefinition = (unitDefinition: string) => report({
      type: 'voeDefinitionChangedNotification', unitDefinition, variables: []
    });
    const start = (editorApiVersion: number) => {
      component.editorApiVersion = editorApiVersion;
      component.postStore(store);
    };

    beforeEach(() => {
      const frame: HTMLIFrameElement = fixture.nativeElement.querySelector('iframe');
      editorWindow = frame.contentWindow as Window;
      jest.spyOn(editorWindow, 'postMessage').mockImplementation();
      component.postMessageTarget = editorWindow;
      component.sessionId = 's1';
      store = new UnitDefinitionStore(5, { definition: 'stored' });
      jest.spyOn(store, 'setData');
      unitStoresMock.definitionStore.mockReturnValue(store);
      unitLockMock.editing.set(false);
    });

    it('should tell that a change made in the editor is not saved', () => {
      start(5);
      input();

      reportDefinition('changed');

      expect(unitLockMock.showReadOnlyChange).toHaveBeenCalledTimes(1);
      expect(store.setData).not.toHaveBeenCalled();
    });

    it('should count only the input since the editor was started on the unit', () => {
      input();
      start(5);

      reportDefinition('changed');

      expect(unitLockMock.showReadOnlyChange).not.toHaveBeenCalled();
    });

    it('should tell nothing while the unit is edited', () => {
      unitLockMock.editing.set(true);
      start(5);
      input();

      reportDefinition('changed');

      expect(unitLockMock.showReadOnlyChange).not.toHaveBeenCalled();
      expect(store.setData).toHaveBeenCalled();
    });

    // The editor started for editing runs on until it is started anew for reading; what it reports meanwhile is
    // work of the editing, whose end the user is told of on its own (#2417)
    it('should tell nothing of a change the editor started for editing reports once the editing ended', () => {
      unitLockMock.editing.set(true);
      start(5);
      input();
      unitLockMock.editing.set(false);

      reportDefinition('changed');

      expect(unitLockMock.showReadOnlyChange).not.toHaveBeenCalled();
    });

    // the band would name the unit now open
    it('should tell nothing of a change reported once another unit is chosen, before the editor is started on it',
      () => {
        workspaceServiceMock.loadUnitProperties = jest.fn().mockReturnValue(NEVER);
        component.unitLoaded.next(true);
        start(5);
        input();
        component.onSelectedUnitChange();

        reportDefinition('changed');

        expect(unitLockMock.showReadOnlyChange).not.toHaveBeenCalled();
      });

    it('should tell nothing of a report without a definition', () => {
      start(5);
      input();

      report({ type: 'voeDefinitionChangedNotification', sharedParameters: [] });

      expect(unitLockMock.showReadOnlyChange).not.toHaveBeenCalled();
    });

    // An editor of Verona 1 reports only that the unit changed
    it('should tell a change an editor of Verona 1 reports', () => {
      start(1);
      input();

      report({ type: 'vo.FromAuthoringModule.ChangedNotification' });

      expect(unitLockMock.showReadOnlyChange).toHaveBeenCalledTimes(1);
    });
  });

  // The editor learns its role only when it starts (#87).
  it('should start the editor anew when editing the unit starts, and only then', () => {
    const build = jest.spyOn(component as unknown as { buildVeronaModule: () => void }, 'buildVeronaModule')
      .mockImplementation(() => {
        component.lastVeronaModuleId = 'editor@1';
        component.postMessageTarget = { postMessage: jest.fn() } as never;
      });
    jest.spyOn(component, 'getVeronaModuleId').mockReturnValue(of('editor@1'));
    jest.spyOn(component, 'sendUnitDefinition').mockImplementation(() => {});
    workspaceServiceMock.loadUnitProperties = jest.fn().mockReturnValue(of(undefined));
    component.unitLoaded.next(true);
    unitLockMock.editing.set(false);

    workspaceServiceMock.selectedUnit$.next(1);
    unitLockMock.editing.set(true);
    workspaceServiceMock.selectedUnit$.next(1);
    workspaceServiceMock.selectedUnit$.next(1);

    expect(build).toHaveBeenCalledTimes(2);
    expect(component.sendUnitDefinition).toHaveBeenCalledTimes(1);
  });

  it('should load the unit chosen while the one before is still loading', () => {
    workspaceServiceMock.loadUnitProperties = jest.fn().mockReturnValue(NEVER);
    component.unitLoaded.next(false);

    workspaceServiceMock.selectedUnit$.next(7);

    expect(workspaceServiceMock.loadUnitProperties).toHaveBeenCalledTimes(1);
  });
});
