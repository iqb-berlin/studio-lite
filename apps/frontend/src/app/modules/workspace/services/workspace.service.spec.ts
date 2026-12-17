import { TestBed } from '@angular/core/testing';
import {
  computed, Signal, signal, WritableSignal
} from '@angular/core';
import {
  map, of, Subject, timer
} from 'rxjs';
import {
  UnitInListDto,
  UnitPropertiesDto,
  WorkspaceGroupFullDto,
  AuthDataDto
} from '@studio-lite-lib/api-dto';
import { AbstractControl } from '@angular/forms';
import { AccessLevel } from '@studio-lite/shared-code';
import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import { WorkspaceService } from './workspace.service';
import { FAILED_UNIT_LIST, WorkspaceBackendService } from './workspace-backend.service';
import { AppService } from '../../../services/app.service';
import { RichNoteTagsService } from './rich-note-tags.service';
import { UnitStoresService } from './unit-stores.service';
import { UnitPropertiesStore } from '../classes/unit-properties-store';
import { UnitMetadataStore } from '../classes/unit-metadata-store';
import { UnitDefinitionStore } from '../classes/unit-definition-store';
import { UnitSchemeStore } from '../classes/unit-scheme-store';
import { AliasId } from '../../metadata/models/alias-id.interface';
import { WorkspaceAccessLevelService } from '../../../services/workspace-access-level.service';

describe('WorkspaceService', () => {
  let service: WorkspaceService;
  let backendService: jest.Mocked<WorkspaceBackendService>;
  let appService: jest.Mocked<AppService>;
  let unitStores: {
    propertiesStore: WritableSignal<UnitPropertiesStore | undefined>;
    metadataStore: WritableSignal<UnitMetadataStore | undefined>;
    definitionStore: WritableSignal<UnitDefinitionStore | undefined>;
    schemeStore: WritableSignal<UnitSchemeStore | undefined>;
    changed: Signal<boolean>;
    variables: WritableSignal<AliasId[]>;
    propertiesLoaded$: Subject<UnitPropertiesDto>;
    loadPropertiesStore: jest.Mock;
    loadMetadataStore: jest.Mock;
    loadSchemeStore: jest.Mock;
    reset: jest.Mock;
  };

  const mockAuthData: AuthDataDto = {
    userId: 1,
    userName: 'testuser',
    userLongName: 'Test User',
    isAdmin: false,
    workspaces: [],
    reviews: []
  };

  beforeEach(() => {
    const backendServiceMock = {
      getWorkspaceGroupStates: jest.fn(),
      getUnitList: jest.fn(),
      getUnitProperties: jest.fn(),
      setUnitProperties: jest.fn(),
      getUnitMetadata: jest.fn(),
      setUnitMetadata: jest.fn(),
      setUnitDefinition: jest.fn(),
      setUnitScheme: jest.fn(),
      getUnitRichNoteTags: jest.fn()
    };

    const appServiceMock = {
      authData: mockAuthData,
      dataLoading: false
    };

    const richNoteTagsServiceMock = {
      tags: [],
      tags$: of([]),
      loadTags: jest.fn(),
      getTagLabel: jest.fn().mockReturnValue([])
    };

    const propertiesStore = signal<UnitPropertiesStore | undefined>(undefined);
    const metadataStore = signal<UnitMetadataStore | undefined>(undefined);
    const definitionStore = signal<UnitDefinitionStore | undefined>(undefined);
    const schemeStore = signal<UnitSchemeStore | undefined>(undefined);
    unitStores = {
      propertiesStore,
      metadataStore,
      definitionStore,
      schemeStore,
      // as in UnitStoresService
      changed: computed(() => !!(
        propertiesStore()?.changed() || metadataStore()?.changed() ||
        definitionStore()?.changed() || schemeStore()?.changed()
      )),
      variables: signal<AliasId[]>([]),
      propertiesLoaded$: new Subject<UnitPropertiesDto>(),
      loadPropertiesStore: jest.fn(),
      loadMetadataStore: jest.fn(() => of(metadataStore())),
      loadSchemeStore: jest.fn(() => of(schemeStore())),
      reset: jest.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        WorkspaceService,
        { provide: WorkspaceBackendService, useValue: backendServiceMock },
        { provide: AppService, useValue: appServiceMock },
        { provide: RichNoteTagsService, useValue: richNoteTagsServiceMock },
        { provide: UnitStoresService, useValue: unitStores }
      ]
    });

    service = TestBed.inject(WorkspaceService);
    backendService = TestBed.inject(WorkspaceBackendService) as jest.Mocked<WorkspaceBackendService>;
    appService = TestBed.inject(AppService) as jest.Mocked<AppService>;
  });

  describe('unitKeyUniquenessValidator', () => {
    const unitList: { [key: string]: UnitInListDto[] } = {
      Group1: [
        { id: 1, key: 'UNIT1', name: 'Unit 1' },
        { id: 2, key: 'UNIT2', name: 'Unit 2' }
      ],
      Group2: [
        { id: 3, key: 'UNIT3', name: 'Unit 3' }
      ]
    };

    it('should return null for unique key', () => {
      const validator = WorkspaceService.unitKeyUniquenessValidator(0, () => unitList);
      const control = { value: 'NEWUNIT' } as AbstractControl;
      const result = validator(control);
      expect(result).toBeNull();
    });

    // the workspace replaces its list object when it loads; one taken earlier was empty (#1842)
    it('should check against the list as it is when the key is checked', () => {
      let currentList: { [key: string]: UnitInListDto[] } = {};
      const validator = WorkspaceService.unitKeyUniquenessValidator(0, () => currentList);
      currentList = unitList;

      expect(validator({ value: 'UNIT3' } as AbstractControl)).not.toBeNull();
    });

    it('should return error for duplicate key (case insensitive)', () => {
      const validator = WorkspaceService.unitKeyUniquenessValidator(0, () => unitList);
      const control = { value: 'unit1' } as AbstractControl;
      const result = validator(control);
      expect(result).toEqual({
        keyNotUnique: 'Der Kurzname muss eindeutig innerhalb des Arbeitsbereiches sein.'
      });
    });

    it('should allow same key for same unit', () => {
      const validator = WorkspaceService.unitKeyUniquenessValidator(1, () => unitList);
      const control = { value: 'UNIT1' } as AbstractControl;
      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should trim whitespace when checking uniqueness', () => {
      const validator = WorkspaceService.unitKeyUniquenessValidator(0, () => unitList);
      const control = { value: '  UNIT2  ' } as AbstractControl;
      const result = validator(control);
      expect(result).not.toBeNull();
    });
  });

  // the help button in the header opens the workspace's chapter at the section for the role (#2524)
  it('should note the level in the workspace for what is on every page', () => {
    service.setUserAccessLevel(AccessLevel.Commenter);
    expect(TestBed.inject(WorkspaceAccessLevelService).accessLevel()).toBe(AccessLevel.Commenter);
  });

  // the settings arrive from the server after the workspace is entered; what derives from the hidden
  // tabs follows them (#2135)
  describe('hiddenRoutes', () => {
    it('follows the settings, set or changed in place', () => {
      expect(service.hiddenRoutes()).toEqual([]);

      service.workspaceSettings = { ...service.workspaceSettings, hiddenRoutes: ['notes'] };
      expect(service.hiddenRoutes()).toEqual(['notes']);

      const settings = service.workspaceSettings;
      service.updateWorkspaceSettings({ hiddenRoutes: ['comments', 'notes'] });
      expect(service.hiddenRoutes()).toEqual(['comments', 'notes']);
      // in place: whoever holds the settings sees the change
      expect(settings.hiddenRoutes).toEqual(['comments', 'notes']);
    });

    // the profiles as well, the empty id the settings store for none taken for none (#2235)
    it('gives the metadata profiles the settings assign, set or changed in place', () => {
      expect(service.metadataProfileIds()).toEqual({ unit: undefined, item: undefined });

      service.workspaceSettings = { ...service.workspaceSettings, unitMDProfile: 'https://w3id.org/iqb/p11/unit/' };
      expect(service.metadataProfileIds()).toEqual({ unit: 'https://w3id.org/iqb/p11/unit/', item: undefined });

      service.updateWorkspaceSettings({ unitMDProfile: '', itemMDProfile: 'https://w3id.org/iqb/p11/item/' });
      expect(service.metadataProfileIds()).toEqual({ unit: undefined, item: 'https://w3id.org/iqb/p11/item/' });
    });

    it('tells whether the units are coded: not where their tab "Kodierung" is hidden', () => {
      expect(service.codingShown()).toBe(true);

      service.updateWorkspaceSettings({ hiddenRoutes: ['notes', 'schemer'] });

      expect(service.codingShown()).toBe(false);
    });

    // the settings dialog appends what it hides; the same tabs are no change to whoever follows them
    it('takes the same tabs in another order for no change', () => {
      service.workspaceSettings = { ...service.workspaceSettings, hiddenRoutes: ['comments', 'notes'] };
      const before = service.hiddenRoutes();

      service.updateWorkspaceSettings({ hiddenRoutes: ['notes', 'comments'] });

      expect(service.hiddenRoutes()).toBe(before);
    });

    it('takes another tab hidden for a change, whatever the lists hold twice', () => {
      service.workspaceSettings = { ...service.workspaceSettings, hiddenRoutes: ['comments', 'comments'] };

      service.updateWorkspaceSettings({ hiddenRoutes: ['comments', 'notes'] });

      expect(service.hiddenRoutes()).toEqual(['comments', 'notes']);
    });
  });

  // A workspace built while the settings are saved asks for them only afterwards (#2243). Saves may
  // overlap: the first to end must not let it ask while another is still under way.
  it('counts the settings as being saved until the last of overlapping saves has ended', () => {
    service.beginSettingsSave();
    service.beginSettingsSave();
    service.endSettingsSave();
    expect(service.settingsSaving()).toBe(true);

    service.endSettingsSave();
    expect(service.settingsSaving()).toBe(false);
  });

  describe('resetUnitData', () => {
    it('should reset the timestamps and let go of the stores', () => {
      unitStores.propertiesLoaded$.next({
        id: 1, lastChangedMetadata: new Date(), lastChangedScheme: new Date(), lastChangedDefinition: new Date()
      });
      service.isValidFormKey.next(false);
      service.setUnitKeyRefused(true);

      service.resetUnitData();

      expect(service.isValidFormKey.value).toBe(true);
      expect(service.unitKeyRefused()).toBe(false);
      expect(service.lastChanges()).toEqual({});
      expect(unitStores.reset).toHaveBeenCalled();
    });
  });

  describe('showUnitAnew', () => {
    it('should drop what is unsaved and load the unit again', () => {
      service.selectedUnit$.next(7);
      const shown: number[] = [];
      service.selectedUnit$.subscribe(unitId => shown.push(unitId));

      service.showUnitAnew(7);

      expect(unitStores.reset).toHaveBeenCalled();
      expect(shown).toEqual([7, 7]);
    });

    // the editing of the unit left ends, and the unit open meanwhile stays as it is
    it('should leave another unit open meanwhile as it is', () => {
      service.selectedUnit$.next(8);
      const shown: number[] = [];
      service.selectedUnit$.subscribe(unitId => shown.push(unitId));

      service.showUnitAnew(7);

      expect(unitStores.reset).not.toHaveBeenCalled();
      expect(shown).toEqual([8]);
    });
  });

  describe('resetUnitList', () => {
    // a computed that derives from the list sees it only through the signal; the list may come after the unit
    it('hands the list it builds out as a signal as well (#1842)', () => {
      service.resetUnitList([{
        id: 1, key: 'u1', name: 'Unit 1', groupName: 'Group A'
      }]);

      expect(service.units()).toBe(service.unitList);
      expect(service.units()['Group A'][0].key).toBe('u1');
    });

    // taken for a workspace without units, it had the pages open drop what was chosen in them
    it('should hand out no units where the list could not be loaded, but an empty one of a workspace without', () => {
      service.resetUnitList(FAILED_UNIT_LIST);
      expect(service.currentUnits()).toBeNull();
      expect(service.unitListFailed()).toBe(true);

      service.resetUnitList([]);
      expect(service.currentUnits()).toEqual([]);
      expect(service.unitListFailed()).toBe(false);
    });

    // by group, the next tick in a review would have sent its units in another order
    it('should hand the units out in the order the API sends them in, whatever their groups', () => {
      service.resetUnitList([
        { id: 1, key: 'U1', groupName: 'Z' },
        { id: 2, key: 'U2', groupName: 'B' },
        { id: 3, key: 'U10', groupName: 'Z' }
      ]);

      expect(service.currentUnits()?.map(unit => unit.key)).toEqual(['U1', 'U2', 'U10']);
    });

    it('should organize units by group', () => {
      const units: UnitInListDto[] = [
        {
          id: 1, key: 'u1', name: 'Unit 1', groupName: 'Group A'
        },
        {
          id: 2, key: 'u2', name: 'Unit 2', groupName: 'Group A'
        },
        {
          id: 3, key: 'u3', name: 'Unit 3', groupName: 'Group B'
        }
      ];

      service.resetUnitList(units);

      expect(service.unitList['Group A']).toHaveLength(2);
      expect(service.unitList['Group B']).toHaveLength(1);
      expect(service.unitList['Group A'][0].id).toBe(1);
      expect(service.unitList['Group B'][0].id).toBe(3);
    });

    it('should handle units without group (empty string key)', () => {
      const units: UnitInListDto[] = [
        { id: 1, key: 'u1', name: 'Unit 1' },
        {
          id: 2, key: 'u2', name: 'Unit 2', groupName: ''
        }
      ];

      service.resetUnitList(units);

      expect(service.unitList['']).toHaveLength(2);
    });

    it('should create empty groups from workspace settings', () => {
      service.workspaceSettings.unitGroups = ['Empty Group 1', 'Empty Group 2'];
      const units: UnitInListDto[] = [];

      service.resetUnitList(units);

      expect(service.unitList['Empty Group 1']).toEqual([]);
      expect(service.unitList['Empty Group 2']).toEqual([]);
    });

    it('should not duplicate groups that have units', () => {
      service.workspaceSettings.unitGroups = ['Group A', 'Empty Group'];
      const units: UnitInListDto[] = [
        {
          id: 1, key: 'u1', name: 'Unit 1', groupName: 'Group A'
        }
      ];

      service.resetUnitList(units);

      expect(service.unitList['Group A']).toHaveLength(1);
      expect(service.unitList['Empty Group']).toEqual([]);
    });
  });

  // Who may make unit groups, as the API has it; everyone else saw the plus and got a 403 (#2566)
  describe('mayManageUnitGroups (#2566)', () => {
    it.each([
      ['a developer', AccessLevel.Developer, false, false],
      ['an admin of the workspace', AccessLevel.Super, false, true],
      ['a developer who is admin of the workspace group', AccessLevel.Developer, true, true]
    ])('should answer for %s', (_, level, groupAdmin, expected) => {
      service.setUserAccessLevel(level);
      service.isWorkspaceGroupAdmin = groupAdmin;

      expect(service.mayManageUnitGroups()).toBe(expected);
    });
  });

  describe('setWorkspaceGroupStates', () => {
    it('should fetch and set workspace group states and rich note tags', () => {
      const mockStates = [
        {
          id: 1, label: 'Draft', value: 'draft', color: '#cccccc'
        }
      ];
      const mockTags = [
        {
          id: 'tag1', label: [{ lang: 'de', value: 'Tag 1' }]
        }
      ];
      const mockResponse: WorkspaceGroupFullDto = {
        id: 1,
        name: 'Test Group',
        settings: {
          states: mockStates,
          defaultEditor: '',
          defaultPlayer: '',
          defaultSchemer: '',
          richNoteTags: mockTags
        }
      };

      service.groupId = 1;
      backendService.getWorkspaceGroupStates.mockReturnValue(of(mockResponse));

      service.setWorkspaceGroupStates();

      expect(backendService.getWorkspaceGroupStates).toHaveBeenCalledWith(1);
      expect(service.workspaceSettings.states).toEqual(mockStates);
      expect(service.states()).toEqual(mockStates);
      expect(service.workspaceSettings.richNoteTags).toEqual(mockTags);
    });

    it('should not fetch when groupId is not set', () => {
      service.groupId = 0;

      service.setWorkspaceGroupStates();

      expect(backendService.getWorkspaceGroupStates).not.toHaveBeenCalled();
    });

    it('should handle response without settings', () => {
      const mockResponse: WorkspaceGroupFullDto = {
        id: 1,
        name: 'Test Group'
      };

      service.groupId = 1;
      backendService.getWorkspaceGroupStates.mockReturnValue(of(mockResponse));

      service.setWorkspaceGroupStates();

      expect(service.states()).toEqual([]);
    });
  });

  describe('freshly loaded unit properties', () => {
    it('should take who changed which part when', () => {
      unitStores.propertiesLoaded$.next({
        id: 1,
        lastChangedMetadata: new Date('2024-01-01'),
        lastChangedMetadataUser: 'User 1',
        lastChangedDefinition: new Date('2024-01-02'),
        lastChangedDefinitionUser: 'User 2',
        lastChangedScheme: new Date('2024-01-03'),
        lastChangedSchemeUser: 'User 3'
      });

      expect(service.lastChanges()).toEqual({
        metadata: { at: new Date('2024-01-01'), user: 'User 1' },
        definition: { at: new Date('2024-01-02'), user: 'User 2' },
        scheme: { at: new Date('2024-01-03'), user: 'User 3' }
      });
    });

    it('should turn the dates the server sends as strings into dates', () => {
      const fromServer: UnitPropertiesDto = JSON.parse(
        '{ "id": 1, "lastChangedMetadata": "2024-01-01T00:00:00.000Z" }'
      );
      unitStores.propertiesLoaded$.next(fromServer);

      expect(service.lastChanges().metadata?.at).toEqual(new Date('2024-01-01'));
    });

    it('should forget the previous unit\'s timestamps when the server sends none', () => {
      unitStores.propertiesLoaded$.next({
        id: 1,
        lastChangedMetadata: new Date(),
        lastChangedMetadataUser: 'Someone',
        lastChangedDefinition: new Date(),
        lastChangedScheme: new Date()
      });

      unitStores.propertiesLoaded$.next({ id: 1 });

      expect(service.lastChanges()).toEqual({});
    });
  });

  describe('saveUnitData', () => {
    beforeEach(() => {
      service.selectedWorkspaceId = 1;
      service.selectedUnit$.next(1);
      appService.authData = {
        ...mockAuthData,
        userLongName: 'Test User'
      };
    });

    it('should save only changed metadata', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);

      backendService.setUnitProperties.mockReturnValue(of(true));
      backendService.getUnitList.mockReturnValue(of([]));

      const result = await service.saveUnitData();

      expect(result).toBe(true);
      expect(backendService.setUnitProperties).toHaveBeenCalled();
      expect(appService.dataLoading).toBe(false);
    });

    it('should save only changed definition', async () => {
      const definitionStore = new UnitDefinitionStore(1, { definition: 'old', variables: [] });
      definitionStore.setData([], 'new');
      unitStores.definitionStore.set(definitionStore);

      backendService.setUnitDefinition.mockReturnValue(of(true));

      const result = await service.saveUnitData();

      expect(result).toBe(true);
      expect(backendService.setUnitDefinition).toHaveBeenCalled();
    });

    // The server dates only a definition with content (#2261), not variables saved alone without one (#2479).
    it.each([
      ['date', 'd', true],
      ['leave undated', '', false]
    ])('should %s the change of the definition %p when only its variables are saved',
      async (_, definition, dated) => {
        const definitionStore = new UnitDefinitionStore(1, { definition, variables: [] });
        definitionStore.setData([{ id: 'v1' } as VariableInfo], definition);
        unitStores.definitionStore.set(definitionStore);
        backendService.setUnitDefinition.mockReturnValue(of(true));

        await service.saveUnitData();

        expect(backendService.setUnitDefinition.mock.calls[0][2]).toEqual({ variables: [{ id: 'v1' }] });
        expect(service.lastChanges().definition !== undefined).toBe(dated);
      });

    // what the editor reports while the save is under way is not saved, and dates nothing (#1845, #2479)
    it('should not date a definition the editor reports only while the variables are saved', async () => {
      const definitionStore = new UnitDefinitionStore(1, { definition: '', variables: [] });
      definitionStore.setData([{ id: 'v1' } as VariableInfo], '');
      unitStores.definitionStore.set(definitionStore);
      backendService.setUnitDefinition.mockImplementation(() => {
        definitionStore.setData([{ id: 'v1' } as VariableInfo], 'first');
        return of(true);
      });

      await service.saveUnitData();

      expect(service.lastChanges().definition).toBeUndefined();
      expect(definitionStore.getChangedData()).toEqual({ definition: 'first' });
    });

    it('should save only changed scheme', async () => {
      const schemeStore = new UnitSchemeStore(1, { scheme: 'old', schemeType: 'type' });
      schemeStore.setData('new', 'newType');
      unitStores.schemeStore.set(schemeStore);

      backendService.setUnitScheme.mockReturnValue(of(true));

      const result = await service.saveUnitData();

      expect(result).toBe(true);
      expect(backendService.setUnitScheme).toHaveBeenCalled();
    });

    it('should save all changed stores in order', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      const definitionStore = new UnitDefinitionStore(1, { definition: 'old', variables: [] });
      definitionStore.setData([], 'new');
      const schemeStore = new UnitSchemeStore(1, { scheme: 'old', schemeType: 'type' });
      schemeStore.setData('new', 'newType');

      unitStores.propertiesStore.set(propertiesStore);
      unitStores.definitionStore.set(definitionStore);
      unitStores.schemeStore.set(schemeStore);

      backendService.setUnitProperties.mockReturnValue(of(true));
      backendService.setUnitDefinition.mockReturnValue(of(true));
      backendService.setUnitScheme.mockReturnValue(of(true));
      backendService.getUnitList.mockReturnValue(of([]));

      const result = await service.saveUnitData();

      expect(result).toBe(true);
      expect(backendService.setUnitProperties).toHaveBeenCalled();
      expect(backendService.setUnitDefinition).toHaveBeenCalled();
      expect(backendService.setUnitScheme).toHaveBeenCalled();
    });

    it('should stop saving on first error', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      const definitionStore = new UnitDefinitionStore(1, { definition: 'old', variables: [] });
      definitionStore.setData([], 'new');

      unitStores.propertiesStore.set(propertiesStore);
      unitStores.definitionStore.set(definitionStore);

      backendService.setUnitProperties.mockReturnValue(of(false));

      const result = await service.saveUnitData();

      expect(result).toBe(false);
      expect(backendService.setUnitProperties).toHaveBeenCalled();
      expect(backendService.setUnitDefinition).not.toHaveBeenCalled();
    });

    it('should keep a definition the backend refuses unsaved and send no scheme after it', async () => {
      const definitionStore = new UnitDefinitionStore(1, { definition: 'old', variables: [] });
      definitionStore.setData([], 'new');
      const schemeStore = new UnitSchemeStore(1, { scheme: 'old', schemeType: 'type' });
      schemeStore.setData('new', 'newType');
      unitStores.definitionStore.set(definitionStore);
      unitStores.schemeStore.set(schemeStore);
      backendService.setUnitDefinition.mockReturnValue(of(false));

      const result = await service.saveUnitData();

      expect(result).toBe(false);
      expect(definitionStore.isChanged()).toBe(true);
      expect(service.lastChanges().definition).toBeUndefined();
      expect(backendService.setUnitScheme).not.toHaveBeenCalled();
    });

    // the server renames the codings with the variables; the scheme kept here named the old names (#2135)
    it('should take the scheme as the server stored it with the variables, and not send it back', async () => {
      const schemeOf = (alias: string): string => JSON.stringify({
        version: '3.0', variableCodings: [{ id: 'text_b', alias, sourceType: 'BASE_NO_VALUE' }]
      });
      const definitionStore = new UnitDefinitionStore(1, {
        definition: 'd', variables: [{ id: 'text_b', alias: 'text_1' } as VariableInfo]
      });
      definitionStore.setData([{ id: 'text_b', alias: 'text_2' } as VariableInfo], 'd');
      const schemeStore = new UnitSchemeStore(1, { scheme: schemeOf('text_1'), schemeType: 'type' });
      schemeStore.setData(schemeOf('text_1'), 'type');
      unitStores.definitionStore.set(definitionStore);
      unitStores.schemeStore.set(schemeStore);
      backendService.setUnitDefinition.mockReturnValue(of(true));

      await service.saveUnitData();

      expect(schemeStore.getData().scheme).toBe(schemeOf('text_2'));
      expect(backendService.setUnitScheme).not.toHaveBeenCalled();
    });

    // A coding edited, then an element renamed, then one save: the scheme as the schemer reported it
    // went to the server after the variables, and wrote the element's old name back (#2135).
    it('should send an edited scheme with the codings renamed as the server renamed the stored one', async () => {
      const schemeOf = (alias: string, label: string): string => JSON.stringify({
        version: '3.0',
        variableCodings: [{
          id: 'text_b', alias, label, sourceType: 'BASE'
        }]
      });
      const definitionStore = new UnitDefinitionStore(1, {
        definition: 'd', variables: [{ id: 'text_b', alias: 'text_1' } as VariableInfo]
      });
      definitionStore.setData([{ id: 'text_b', alias: 'text_2' } as VariableInfo], 'd');
      const schemeStore = new UnitSchemeStore(1, { scheme: schemeOf('text_1', ''), schemeType: 'type' });
      schemeStore.setData(schemeOf('text_1', 'edited'), 'type');
      unitStores.definitionStore.set(definitionStore);
      unitStores.schemeStore.set(schemeStore);
      backendService.setUnitDefinition.mockReturnValue(of(true));
      backendService.setUnitScheme.mockReturnValue(of(true));

      await service.saveUnitData();

      expect(backendService.setUnitScheme).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ scheme: schemeOf('text_2', 'edited') })
      );
    });

    // a schemer beside the editor sends the scheme again when the definition is applied
    it('should rename the scheme before the definition is applied, for whoever follows the definition', async () => {
      const schemeOf = (alias: string): string => JSON.stringify({
        version: '3.0', variableCodings: [{ id: 'text_b', alias, sourceType: 'BASE_NO_VALUE' }]
      });
      const definitionStore = new UnitDefinitionStore(1, {
        definition: 'd', variables: [{ id: 'text_b', alias: 'text_1' } as VariableInfo]
      });
      definitionStore.setData([{ id: 'text_b', alias: 'text_2' } as VariableInfo], 'd');
      const schemeStore = new UnitSchemeStore(1, { scheme: schemeOf('text_1'), schemeType: 'type' });
      unitStores.definitionStore.set(definitionStore);
      unitStores.schemeStore.set(schemeStore);
      backendService.setUnitDefinition.mockReturnValue(of(true));
      const schemesSentWithTheDefinition: string[] = [];
      definitionStore.dataChange.subscribe(() => schemesSentWithTheDefinition.push(schemeStore.getData().scheme));

      await service.saveUnitData();

      expect(schemesSentWithTheDefinition).toEqual([schemeOf('text_2')]);
    });

    it('should keep a scheme the backend refuses unsaved', async () => {
      const schemeStore = new UnitSchemeStore(1, { scheme: 'old', schemeType: 'type' });
      schemeStore.setData('new', 'newType');
      unitStores.schemeStore.set(schemeStore);
      backendService.setUnitScheme.mockReturnValue(of(false));

      const result = await service.saveUnitData();

      expect(result).toBe(false);
      expect(schemeStore.isChanged()).toBe(true);
      expect(service.lastChanges().scheme).toBeUndefined();
    });

    it('should reload unit list when key/name/group/state changed', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'old', name: 'Old' });
      propertiesStore.setBasicData('new', 'New', '', '', '', '', '');
      unitStores.propertiesStore.set(propertiesStore);

      backendService.setUnitProperties.mockReturnValue(of(true));
      backendService.getUnitList.mockReturnValue(of([
        { id: 1, key: 'new', name: 'New' }
      ]));

      const result = await service.saveUnitData();

      expect(result).toBe(true);
      expect(backendService.getUnitList).toHaveBeenCalled();
    });

    it('should set dataLoading flag during save', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);

      backendService.setUnitProperties.mockReturnValue(of(true));
      backendService.getUnitList.mockReturnValue(of([]));

      expect(appService.dataLoading).toBe(false);
      const promise = service.saveUnitData();
      expect(appService.dataLoading).toBe(true);
      await promise;
      expect(appService.dataLoading).toBe(false);
    });

    // the metadata go by a route of their own since they have a tab of their own (#2200)
    describe('of the metadata', () => {
      let metadataStore: UnitMetadataStore;
      let reloadSpy: jest.Mock;

      beforeEach(() => {
        metadataStore = new UnitMetadataStore(1, { items: [] });
        unitStores.metadataStore.set(metadataStore);
        reloadSpy = jest.fn();
        service.unitMetadataReloaded.subscribe(reloadSpy);
      });

      // #1830: items created by the save have their uuid on the server only
      it('should take them as stored, with the uuids of the items the save created, and tell the form', async () => {
        metadataStore.setMetadata({ items: [{ id: 'item1' }] });
        const stored = { items: [{ id: 'item1', uuid: 'uuid-1' }] };
        backendService.setUnitMetadata.mockReturnValue(of(stored));

        await expect(service.saveUnitData()).resolves.toBe(true);

        expect(backendService.setUnitMetadata).toHaveBeenCalledWith(1, 1, { items: [{ id: 'item1' }] });
        expect(backendService.setUnitProperties).not.toHaveBeenCalled();
        expect(metadataStore.getData()).toEqual(stored);
        expect(metadataStore.isChanged()).toBe(false);
        expect(reloadSpy).toHaveBeenCalledTimes(1);
      });

      it('should not tell the form when the save created no items', async () => {
        metadataStore = new UnitMetadataStore(1, { items: [{ id: 'item1', uuid: 'uuid-1' }] });
        unitStores.metadataStore.set(metadataStore);
        metadataStore.setMetadata({ items: [{ id: 'item2', uuid: 'uuid-1' }] });
        backendService.setUnitMetadata.mockReturnValue(of({ items: [{ id: 'item2', uuid: 'uuid-1' }] }));

        await service.saveUnitData();

        expect(reloadSpy).not.toHaveBeenCalled();
      });

      it('should keep them a change when the save fails', async () => {
        metadataStore.setMetadata({ items: [{ id: 'item1' }] });
        backendService.setUnitMetadata.mockReturnValue(of(null));

        await expect(service.saveUnitData()).resolves.toBe(false);

        expect(metadataStore.isChanged()).toBe(true);
      });

      // clicked through quickly: what is saved and what the server answers belong to the unit of the
      // store, not to the unit opened meanwhile, whose form is left alone
      it('should save them for their unit and hand the answer to their store when another unit is opened', async () => {
        const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
        propertiesStore.setPlayer('newPlayer');
        unitStores.propertiesStore.set(propertiesStore);
        metadataStore.setMetadata({ items: [{ id: 'item1' }] });
        const otherStore = new UnitMetadataStore(2, { items: [] });
        backendService.setUnitProperties.mockImplementation(() => {
          service.selectedUnit$.next(2);
          unitStores.metadataStore.set(otherStore);
          return of(true);
        });
        backendService.setUnitMetadata.mockReturnValue(of({ items: [{ id: 'item1', uuid: 'uuid-1' }] }));

        await service.saveUnitData();

        expect(backendService.setUnitMetadata).toHaveBeenCalledWith(1, 1, { items: [{ id: 'item1' }] });
        expect(metadataStore.getData()).toEqual({ items: [{ id: 'item1', uuid: 'uuid-1' }] });
        expect(otherStore.getData()).toEqual({ items: [] });
        expect(reloadSpy).not.toHaveBeenCalled();
      });
    });

    // #1845: the leave dialog's "save" must not send the same changes beside a running save
    it('should not start a second save beside one under way', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);
      const response = new Subject<boolean>();
      backendService.setUnitProperties.mockReturnValue(response);

      const first = service.saveUnitData();
      const second = service.saveUnitData();
      expect(service.saving()).toBe(true);
      response.next(true);
      response.complete();

      await expect(first).resolves.toBe(true);
      await expect(second).resolves.toBe(true);
      expect(backendService.setUnitProperties).toHaveBeenCalledTimes(1);
      expect(service.saving()).toBe(false);
    });

    it('should save what was edited during a save once it is done, when asked meanwhile', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);
      const firstResponse = new Subject<boolean>();
      backendService.setUnitProperties.mockReturnValueOnce(firstResponse).mockReturnValueOnce(of(true));

      const first = service.saveUnitData();
      propertiesStore.setEditor('newEditor');
      const second = service.saveUnitData();
      firstResponse.next(true);
      firstResponse.complete();
      await first;
      await expect(second).resolves.toBe(true);

      expect(backendService.setUnitProperties).toHaveBeenNthCalledWith(1, 1, { id: 1, player: 'newPlayer' });
      expect(backendService.setUnitProperties).toHaveBeenNthCalledWith(2, 1, { id: 1, editor: 'newEditor' });
      expect(propertiesStore.isChanged()).toBe(false);
    });

    it('should keep what was edited while the save was under way unsaved', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);
      const response = new Subject<boolean>();
      backendService.setUnitProperties.mockReturnValue(response);

      const save = service.saveUnitData();
      propertiesStore.setEditor('newEditor');
      response.next(true);
      response.complete();
      await save;

      expect(backendService.setUnitProperties).toHaveBeenCalledWith(1, { id: 1, player: 'newPlayer' });
      expect(propertiesStore.getChangedData()).toEqual({ id: 1, editor: 'newEditor' });
      expect(propertiesStore.getData().player).toBe('newPlayer');
    });

    // #2434: leaving the unit waits for the save; one asked for meanwhile follows it and is waited for as well
    it('should report saved only once a save asked for during the running one is done too', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);
      // answered as a server answers: after the code already waiting has run. Not fakeAsync: it does not
      // reach the native awaits of the save, which then never starts the second one
      const answer = () => timer(0).pipe(map(() => true));
      backendService.setUnitProperties.mockReturnValueOnce(answer()).mockReturnValueOnce(answer());

      service.saveUnitData();
      const savingWhenReported = service.whenSaved().then(() => service.saving());
      propertiesStore.setEditor('newEditor');
      service.saveUnitData();

      await expect(savingWhenReported).resolves.toBe(false);
      expect(backendService.setUnitProperties).toHaveBeenCalledTimes(2);
    });

    // #1361: a renamed alias or a removed variable reaches the items with the save of the definition
    describe('with items referring to the unit\'s variables', () => {
      const itemsMetadata = {
        items: [
          {
            id: 'A1', uuid: 'u1', variableReadOnlyId: 'text_1', variableId: 'old alias'
          },
          {
            id: 'A2', uuid: 'u2', variableReadOnlyId: 'gone', variableId: 'Gone'
          }
        ]
      };
      const inLine = {
        items: [
          {
            id: 'A1', uuid: 'u1', variableReadOnlyId: 'text_1', variableId: 'Antwort'
          },
          {
            id: 'A2', uuid: 'u2', variableReadOnlyId: null, variableId: null
          }
        ]
      };
      let metadataStore: UnitMetadataStore;
      const changedDefinition = (): UnitDefinitionStore => {
        const definitionStore = new UnitDefinitionStore(1, { definition: 'old', variables: [] });
        definitionStore.setData([], 'new');
        return definitionStore;
      };

      beforeEach(() => {
        metadataStore = new UnitMetadataStore(1, itemsMetadata);
        unitStores.metadataStore.set(metadataStore);
        unitStores.schemeStore.set(new UnitSchemeStore(1, { scheme: '{}', schemeType: 'iqb@3.4' }));
        unitStores.variables.set([{ id: 'text_1', alias: 'Antwort' }]);
        backendService.setUnitProperties.mockReturnValue(of(true));
        backendService.setUnitMetadata.mockImplementation((_, __, metadata) => of(metadata));
        backendService.setUnitDefinition.mockReturnValue(of(true));
      });

      it('should bring the items in line when the definition is saved', async () => {
        unitStores.definitionStore.set(changedDefinition());

        await service.saveUnitData();

        expect(backendService.setUnitMetadata).toHaveBeenCalledWith(1, 1, inLine);
      });

      it('should leave the items alone when neither definition nor scheme is saved', async () => {
        const propertiesStore = new UnitPropertiesStore({ id: 1 });
        propertiesStore.setPlayer('newPlayer');
        unitStores.propertiesStore.set(propertiesStore);

        await service.saveUnitData();

        expect(backendService.setUnitProperties).toHaveBeenCalledWith(1, { id: 1, player: 'newPlayer' });
        expect(backendService.setUnitMetadata).not.toHaveBeenCalled();
      });

      it('should leave the items alone without the whole list of variables', async () => {
        unitStores.definitionStore.set(changedDefinition());
        unitStores.variables.set([]);

        await service.saveUnitData();

        expect(backendService.setUnitMetadata).not.toHaveBeenCalled();
        expect(backendService.setUnitDefinition).toHaveBeenCalled();
      });

      it('should send no metadata when the items are in line already', async () => {
        unitStores.variables.set([{ id: 'text_1', alias: 'old alias' }, { id: 'gone', alias: 'Gone' }]);
        unitStores.definitionStore.set(changedDefinition());

        await service.saveUnitData();

        expect(backendService.setUnitMetadata).not.toHaveBeenCalled();
        expect(backendService.setUnitDefinition).toHaveBeenCalled();
      });

      // saved from the editor tab, before the coding was ever opened (#2135)
      it('should rename the codings of a scheme that is loaded only by the save', async () => {
        const schemeOf = (alias: string): string => JSON.stringify({
          version: '3.0', variableCodings: [{ id: 'text_1', alias, sourceType: 'BASE_NO_VALUE' }]
        });
        const definitionStore = new UnitDefinitionStore(1, { definition: 'd', variables: [] });
        definitionStore.setData([{ id: 'text_1', alias: 'Antwort' } as VariableInfo], 'd');
        unitStores.definitionStore.set(definitionStore);
        unitStores.schemeStore.set(undefined);
        const loaded = new UnitSchemeStore(1, { scheme: schemeOf('old alias'), schemeType: 'iqb@3.4' });
        unitStores.loadSchemeStore.mockImplementation(() => {
          unitStores.schemeStore.set(loaded);
          return of(loaded);
        });

        await service.saveUnitData();

        expect(loaded.getData().scheme).toBe(schemeOf('Antwort'));
      });

      // The metadata tab was never opened: the save loads them, and asks for them in the same step as
      // for the scheme, before anything is awaited -- asked for later, a unit opened meanwhile would get
      // the metadata of the one saved into its place (#2200).
      it('should load the metadata for the items with the scheme, before anything is awaited', async () => {
        unitStores.metadataStore.set(undefined);
        unitStores.definitionStore.set(changedDefinition());
        const loaded = new UnitMetadataStore(1, itemsMetadata);
        unitStores.loadMetadataStore.mockImplementation(() => {
          unitStores.metadataStore.set(loaded);
          return of(loaded);
        });

        const save = service.saveUnitData();
        expect(unitStores.loadSchemeStore).toHaveBeenCalledWith(1, 1);
        expect(unitStores.loadMetadataStore).toHaveBeenCalledWith(1, 1);
        await save;

        expect(backendService.setUnitMetadata).toHaveBeenCalledWith(1, 1, inLine);
      });

      it('should leave the items alone when another unit is opened while the stores load', async () => {
        unitStores.definitionStore.set(changedDefinition());
        const schemeStore = unitStores.schemeStore();
        unitStores.loadMetadataStore.mockReturnValue(of(metadataStore));
        unitStores.loadSchemeStore.mockImplementation(() => {
          unitStores.metadataStore.set(new UnitMetadataStore(2, {}));
          return of(schemeStore);
        });

        await service.saveUnitData();

        expect(metadataStore.isChanged()).toBe(false);
        expect(backendService.setUnitMetadata).not.toHaveBeenCalled();
      });
    });

    it('should save every part under the unit that was open when the save started', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      const definitionStore = new UnitDefinitionStore(1, { definition: 'old', variables: [] });
      definitionStore.setData([], 'new');
      unitStores.propertiesStore.set(propertiesStore);
      unitStores.definitionStore.set(definitionStore);

      backendService.setUnitProperties.mockImplementation(() => {
        // another unit is opened while the properties are on their way
        service.selectedUnit$.next(2);
        return of(true);
      });
      backendService.setUnitDefinition.mockReturnValue(of(true));

      await service.saveUnitData();

      expect(backendService.setUnitDefinition).toHaveBeenCalledWith(1, 1, { definition: 'new' });
    });

    it('should update lastChanged timestamps after successful save', async () => {
      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);

      backendService.setUnitProperties.mockReturnValue(of(true));
      backendService.getUnitList.mockReturnValue(of([]));

      const beforeSave = new Date();
      await service.saveUnitData();
      const afterSave = new Date();

      const change = service.lastChanges().metadata;
      expect(change?.at.getTime()).toBeGreaterThanOrEqual(beforeSave.getTime());
      expect(change?.at.getTime()).toBeLessThanOrEqual(afterSave.getTime());
      expect(change?.user).toBe('Test User');
    });

    it('should use userName when userLongName is not available', async () => {
      appService.authData = {
        ...mockAuthData,
        userName: 'testuser',
        userLongName: ''
      };

      const propertiesStore = new UnitPropertiesStore({ id: 1, key: 'test', name: 'Test' });
      propertiesStore.setPlayer('newPlayer');
      unitStores.propertiesStore.set(propertiesStore);

      backendService.setUnitProperties.mockReturnValue(of(true));
      backendService.getUnitList.mockReturnValue(of([]));

      await service.saveUnitData();

      expect(service.lastChanges().metadata?.user).toBe('testuser');
    });
  });
});
