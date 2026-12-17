import { AccessLevel, byText } from '@studio-lite/shared-code';
import {
  BehaviorSubject, defaultIfEmpty, forkJoin, lastValueFrom, Observable, Subject
} from 'rxjs';
import {
  computed, EventEmitter, inject, Injectable, Output, signal
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { map } from 'rxjs/operators';
import {
  State,
  UnitInListDto,
  UnitMetadataValues,
  UnitPropertiesDto,
  WorkspaceSettingsDto,
  UnitRichNoteTagDto
} from '@studio-lite-lib/api-dto';
import { HttpParams } from '@angular/common/http';
import { FAILED_UNIT_LIST, WorkspaceBackendService } from './workspace-backend.service';
import { UnitPropertiesStore } from '../classes/unit-properties-store';
import { UnitMetadataStore } from '../classes/unit-metadata-store';
import { UnitSchemeStore } from '../classes/unit-scheme-store';
import { AppService } from '../../../services/app.service';
import { RichNoteTagsService } from './rich-note-tags.service';
import { UnitStoresService } from './unit-stores.service';
import { reconcileItemVariables } from '../utils/item-variables.utils';
import { isUnitKeyTaken, UNIT_KEY_PATTERN } from '../utils/unit-key.utils';
import { LastChange, UnitLastChanges } from '../models/unit-last-changes.interface';
import { MetadataProfileIds } from '../utils/metadata-profiles.utils';
import { WorkspaceAccessLevelService } from '../../../services/workspace-access-level.service';

/** A workspace units are submitted to, and its name. */
export interface DropBox {
  id: number;
  name: string;
}

/** The user and the workspace whose rights the service holds. */
export interface RightsHolder {
  userId: number;
  workspaceId: number;
}

/** The modules new units of the workspace start with, by the keys its settings store; empty for none. */
export interface DefaultModules {
  editor: string;
  player: string;
  schemer: string;
}

/** No one's: the service holds no rights from a workspace's data. */
export const NO_RIGHTS_HOLDER: RightsHolder = { userId: 0, workspaceId: 0 };

/**
 * The state of the workspace currently open: which unit is selected, what the user may do in it,
 * and what happens to the selected unit as a whole -- loading it, letting go of it, saving it.
 *
 * The unit's parts while they are being edited live in the stores of {@link UnitStoresService}:
 * a component that shows a unit reads from them and writes back into them, and only the save here
 * writes to the server. That is also why leaving a unit asks the stores whether anything is unsaved.
 */
@Injectable({
  providedIn: 'root'
})
export class WorkspaceService {
  groupId!: number;
  selectedWorkspaceId = 0;
  selectedWorkspaceName = '';
  selectedUnit$ = new BehaviorSubject<number>(0);
  private workspaceSettingsValue!: WorkspaceSettingsDto;
  // The tabs the workspace hides, for whoever derives from them: the settings arrive from the server
  // after the workspace is entered, and a unit may be shown before that (#2135).
  // the same tabs in another order are no change: the settings dialog appends what it hides
  private readonly hiddenRoutesState = signal<string[]>([], {
    equal: (a, b) => a.every(route => b.includes(route)) && b.every(route => a.includes(route))
  });

  readonly hiddenRoutes = this.hiddenRoutesState.asReadonly();
  /** Whether the units here are coded: a workspace that hides their tab "Kodierung" leaves out the coding report. */
  readonly codingShown = computed(() => !this.hiddenRoutes().includes('schemer'));
  // The metadata profiles the workspace assigns, for whoever derives from them, as the tabs it hides (#2235)
  private readonly metadataProfileIdsState = signal<MetadataProfileIds>({}, {
    equal: (a, b) => a.unit === b.unit && a.item === b.item
  });

  readonly metadataProfileIds = this.metadataProfileIdsState.asReadonly();
  // The modules the workspace starts new units with, for whoever shows them, as the tabs it hides
  private readonly defaultModulesState = signal<DefaultModules>({ editor: '', player: '', schemer: '' }, {
    equal: (a, b) => a.editor === b.editor && a.player === b.player && a.schemer === b.schemer
  });

  readonly defaultModules = this.defaultModulesState.asReadonly();
  // whether the settings are the workspace's stored ones, not the defaults it is entered with (#2135)
  private readonly settingsLoadedState = signal(false);
  readonly settingsLoaded = this.settingsLoadedState.asReadonly();
  // counts the settings set or changed, for whoever holds a copy of them: they are a plain object, changed in place
  private readonly settingsRevisionState = signal(0);
  readonly settingsRevision = this.settingsRevisionState.asReadonly();
  unitList: { [key: string]: UnitInListDto[] } = {};
  // the list again, for whoever derives from it: a computed cannot see the field replaced
  private readonly unitListState = signal<{ [key: string]: UnitInListDto[] }>({});
  readonly units = this.unitListState.asReadonly();
  // whether the units are the workspace's, not the empty list it is entered with, which looks like one without units
  private readonly unitListLoadedState = signal(false);
  readonly unitListLoaded = this.unitListLoadedState.asReadonly();
  private readonly unitListFailedState = signal(false);
  /** Whether the units could not be loaded when they were last asked for. */
  readonly unitListFailed = this.unitListFailedState.asReadonly();
  /**
   * The units of the workspace once they are there, for the pages that stay open while the list changes. In the order
   * the API sends them in, not by group: a review takes the order of its units from the list it chooses them in.
   */
  readonly currentUnits = computed(() => (
    this.unitListLoaded() ? Object.values(this.units()).flat().sort(byText(unit => unit.key)) : null
  ));

  private _isWorkspaceGroupAdmin = new BehaviorSubject<boolean>(false);
  private readonly accessLevelForAll = inject(WorkspaceAccessLevelService);
  private readonly workspaceGroupAdminState = signal(false);
  /** Whether the user administers the group of the workspace open last, as `isWorkspaceGroupAdmin`. */
  readonly workspaceGroupAdmin = this.workspaceGroupAdminState.asReadonly();
  private readonly userAccessLevelState = signal(AccessLevel.Guest);
  /**
   * The user's level in the workspace open last. Entering another one, or the same one as another user, sets it
   * to `Guest` until that one's data has arrived, and leaves it there if it does not; the same user entering
   * the same workspace again keeps it meanwhile.
   */
  readonly userAccessLevel = this.userAccessLevelState.asReadonly();
  private readonly rightsHeldForState = signal<RightsHolder>(NO_RIGHTS_HOLDER);
  /** Whose rights in which workspace `userAccessLevel` and `isWorkspaceGroupAdmin` hold; 0 for none. */
  readonly rightsHeldFor = this.rightsHeldForState.asReadonly();

  get isWorkspaceGroupAdmin(): boolean {
    return this._isWorkspaceGroupAdmin.getValue();
  }

  set isWorkspaceGroupAdmin(value: boolean) {
    this._isWorkspaceGroupAdmin.next(value);
    this.workspaceGroupAdminState.set(value);
  }

  get isWorkspaceGroupAdmin$(): Observable<boolean> {
    return this._isWorkspaceGroupAdmin.asObservable();
  }

  private readonly isWorkspaceGroupAdminNow = toSignal(this._isWorkspaceGroupAdmin, { requireSync: true });
  /**
   * Whether the user may make new unit groups: whoever manages the workspace and the admin of its group, as the
   * API has it (#2566). Everyone else who may change a unit picks one of the groups there are.
   */
  readonly mayManageUnitGroups = computed(
    () => this.userAccessLevel() >= AccessLevel.Maintainer || this.isWorkspaceGroupAdminNow()
  );

  private readonly lastChangesState = signal<UnitLastChanges>({});
  /** Who changed which part of the open unit when: as loaded, and as saved since. */
  readonly lastChanges = this.lastChangesState.asReadonly();
  isValidFormKey = new BehaviorSubject<boolean>(true);
  private readonly unitKeyRefusedState = signal(false);
  /**
   * Whether the key typed in the properties is one that must not be saved: another unit of the
   * workspace already carries it (#1842), it is longer than the database column holds (#2120), or it
   * is empty (#2127). Unlike a key that only breaks the format rules -- which units in use do, and must
   * stay savable -- it blocks saving, with the save button and in the dialog on leaving the unit.
   */
  readonly unitKeyRefused = this.unitKeyRefusedState.asReadonly();
  private readonly savingState = signal(false);
  /** Whether the open unit is being saved; no second save starts meanwhile (#1845). */
  readonly saving = this.savingState.asReadonly();
  private runningSave: Promise<boolean> | undefined;
  // saves of the workspace settings under way; they may overlap
  private readonly settingsSavesState = signal(0);
  /**
   * Whether the workspace settings are being saved. A workspace built meanwhile asks for its settings only
   * afterwards: asked for during the save, the server could answer with the ones before it (#2243).
   */
  readonly settingsSaving = computed(() => this.settingsSavesState() > 0);
  private readonly statesState = signal<State[]>([]);
  /** The states of the workspace group, in the order the group defines them. */
  readonly states = this.statesState.asReadonly();
  private readonly dropBoxState = signal<DropBox | null>(null);
  /** The workspace units from here are submitted to, if there is one the server accepts (#1805, #2232). */
  readonly dropBox = this.dropBoxState.asReadonly();
  hasDroppedUnits: boolean = false;
  private readonly workspaceGroupNameState = signal('');
  /** The name of the workspace group the workspace entered belongs to. */
  readonly workspaceGroupName = this.workspaceGroupNameState.asReadonly();
  private readonly pinnedTabState = signal<string | null>(null);
  /**
   * The tab pinned beside the last unit's. It is part of the unit's address, which the workspace's own tabs
   * do not carry: kept here, it rests while they are open and comes back with the next unit.
   */
  readonly pinnedTab = this.pinnedTabState.asReadonly();

  get richNoteTags(): UnitRichNoteTagDto[] {
    return this.richNoteTagsService.tags;
  }

  get richNoteTags$(): Observable<UnitRichNoteTagDto[]> {
    return this.richNoteTagsService.tags$;
  }

  @Output() onCommentsUpdated = new EventEmitter<void>();
  // a rich note added or deleted, for whoever tells whether the unit has any (#2135)
  private readonly richNotesChangedSubject = new Subject<void>();
  readonly richNotesChanged$ = this.richNotesChangedSubject.asObservable();
  // a unit group added, renamed or deleted, or units given another, for the unit list to show them
  private readonly unitGroupsChangedSubject = new Subject<void>();
  readonly unitGroupsChanged$ = this.unitGroupsChangedSubject.asObservable();
  @Output() unitMetadataReloaded = new EventEmitter<void>();

  get workspaceSettings(): WorkspaceSettingsDto {
    return this.workspaceSettingsValue;
  }

  set workspaceSettings(settings: WorkspaceSettingsDto) {
    this.workspaceSettingsValue = settings;
    this.settingsDerived();
  }

  /** Tells that a rich note of the unit was added or deleted. */
  notifyRichNotesChanged(): void {
    this.richNotesChangedSubject.next();
  }

  /** Tells that the unit groups changed, or which units belong to them. */
  notifyUnitGroupsChanged(): void {
    this.unitGroupsChangedSubject.next();
  }

  /** Marks the settings as the workspace's stored ones, or as the defaults it is entered with. */
  setSettingsLoaded(loaded: boolean): void {
    this.settingsLoadedState.set(loaded);
  }

  setRightsHeldFor(holder: RightsHolder): void {
    this.rightsHeldForState.set(holder);
  }

  setUserAccessLevel(level: AccessLevel): void {
    this.userAccessLevelState.set(level);
    this.accessLevelForAll.note(level);
  }

  /** Counts a save of the workspace settings as under way, until `endSettingsSave` ends it. */
  beginSettingsSave(): void {
    this.settingsSavesState.update(saves => saves + 1);
  }

  /** Ends a save begun with `beginSettingsSave`, whatever its outcome. */
  endSettingsSave(): void {
    this.settingsSavesState.update(saves => Math.max(0, saves - 1));
  }

  /** Changes the settings in place -- whoever holds them sees the change -- and what follows from them. */
  updateWorkspaceSettings(changes: Partial<WorkspaceSettingsDto>): void {
    Object.assign(this.workspaceSettingsValue, changes);
    this.settingsDerived();
  }

  // what the signals derived from the settings hold, after the settings were set or changed
  private settingsDerived(): void {
    const settings = this.workspaceSettingsValue;
    this.hiddenRoutesState.set(settings?.hiddenRoutes ?? []);
    // an empty id, as the settings store "none", is none
    this.metadataProfileIdsState.set({
      unit: settings?.unitMDProfile || undefined,
      item: settings?.itemMDProfile || undefined
    });
    this.defaultModulesState.set({
      editor: settings?.defaultEditor ?? '',
      player: settings?.defaultPlayer ?? '',
      schemer: settings?.defaultSchemer ?? ''
    });
    this.settingsRevisionState.update(revision => revision + 1);
  }

  constructor(
    private backendService: WorkspaceBackendService,
    private appService: AppService,
    private richNoteTagsService: RichNoteTagsService,
    private unitStores: UnitStoresService
  ) {
    this.unitStores.propertiesLoaded$.subscribe(unitData => this.setLastChanged(unitData));
    this.workspaceSettings = {
      defaultEditor: '',
      defaultPlayer: '',
      defaultSchemer: '',
      unitGroups: [],
      stableModulesOnly: true,
      itemMDProfile: '',
      unitMDProfile: ''
    };
  }

  static unitKeyPatternString(): string {
    return UNIT_KEY_PATTERN;
  }

  /** As the column the group goes into on each of its units holds; a longer one failed there (#2131) */
  static readonly unitGroupNameMaxLength = 50;

  /**
   * The list is asked for each time the key is checked rather than handed over once: `resetUnitList`
   * replaces the list object, so one taken when the form was built may be the empty list of a
   * workspace still loading, and no key would ever count as taken (#1842).
   */
  static unitKeyUniquenessValidator(
    unitId: number,
    unitList: () => { [key: string]: UnitInListDto[] }
  ): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (isUnitKeyTaken(control.value, unitId, unitList())) {
        return {
          keyNotUnique:
            'Der Kurzname muss eindeutig innerhalb des Arbeitsbereiches sein.'
        };
      }
      return null;
    };
  }

  resetUnitData(): void {
    this.lastChangesState.set({});
    // the key checks belong to the unit left; the next one is checked when its properties are shown
    this.isValidFormKey.next(true);
    this.unitKeyRefusedState.set(false);
    this.unitStores.reset();
  }

  /**
   * Shows the unit anew, as the server holds it, if it is still the one open: after its editing started
   * or ended (#87), with what was unsaved left behind.
   */
  showUnitAnew(unitId: number): void {
    if (this.selectedUnit$.getValue() !== unitId) return;
    this.resetUnitData();
    this.selectedUnit$.next(unitId);
  }

  setUnitKeyRefused(refused: boolean): void {
    this.unitKeyRefusedState.set(refused);
  }

  /** `loaded` is false for the empty list a workspace is entered with, and for one that could not be loaded. */
  resetUnitList(data: UnitInListDto[], loaded = data !== FAILED_UNIT_LIST) {
    this.unitList = {};
    const unitGroups = [...this.workspaceSettings.unitGroups || []];
    const usedUnitGroups: string[] = [];
    data.forEach(u => {
      const groupName = u.groupName ? u.groupName : '';
      if (groupName && !usedUnitGroups.includes(groupName)) {
        usedUnitGroups.push(groupName);
      }
      if (this.unitList[groupName]) {
        this.unitList[groupName].push(u);
      } else {
        this.unitList[groupName] = [u];
      }
    });
    const notUsedGroups = unitGroups.filter(g => !usedUnitGroups.includes(g));
    notUsedGroups.forEach(groupName => this.addEmptyUnitGroup(groupName));
    this.unitListState.set(this.unitList);
    this.unitListLoadedState.set(loaded);
    this.unitListFailedState.set(data === FAILED_UNIT_LIST);
  }

  private addEmptyUnitGroup(groupName: string) {
    if (!this.unitList[groupName]) {
      this.unitList[groupName] = [];
    }
  }

  setWorkspaceGroupStates(): void {
    if (this.groupId) {
      this.backendService
        .getWorkspaceGroupStates(this.groupId)
        .subscribe(res => {
          if (res.settings) {
            this.workspaceSettings.states = res.settings.states;
            this.statesState.set(res.settings.states || []);
            this.workspaceSettings.richNoteTags = res.settings.richNoteTags;
          }
        });
    }
  }

  loadUnitProperties(): Observable<UnitPropertiesStore | undefined> {
    return this.unitStores.loadPropertiesStore(this.selectedWorkspaceId, this.selectedUnit$.getValue());
  }

  /** Who changed which part of the unit when, as the server reports it with freshly loaded properties. */
  private setLastChanged(unitData: UnitPropertiesDto): void {
    const lastChange = (at: Date | undefined, user: string | undefined): LastChange | undefined => (
      at ? { at: new Date(at), user } : undefined);
    this.lastChangesState.set({
      metadata: lastChange(unitData.lastChangedMetadata, unitData.lastChangedMetadataUser),
      definition: lastChange(unitData.lastChangedDefinition, unitData.lastChangedDefinitionUser),
      scheme: lastChange(unitData.lastChangedScheme, unitData.lastChangedSchemeUser)
    });
  }

  /** The part was saved just now, by the user logged in -- or, not `dated`, it keeps no date, as on the server. */
  private setChangedNow(part: keyof UnitLastChanges, dated = true): void {
    this.lastChangesState.update(changes => ({
      ...changes,
      [part]: dated ? { at: new Date(), user: this.getDisplayUserName() } : undefined
    }));
  }

  /** Sets the drop box of the workspace entered, as the server names it. */
  setDropBox(id: number | null, name: string | undefined): void {
    this.dropBoxState.set(id ? { id, name: name ?? '' } : null);
  }

  setWorkspaceGroupName(name: string): void {
    this.workspaceGroupNameState.set(name);
  }

  setPinnedTab(tab: string | null): void {
    this.pinnedTabState.set(tab);
  }

  private getDisplayUserName(): string {
    return this.appService.authData.userLongName || this.appService.authData.userName;
  }

  /**
   * Saves the open unit. Asked again while a save is under way -- "save" in the dialog on leaving
   * the unit -- it does not start a second one beside it, which sent the same new items twice
   * (#1845). It waits for that save, and saves afterwards what was edited meanwhile and so was not
   * part of it.
   */
  saveUnitData(): Promise<boolean> {
    if (this.runningSave) {
      return this.runningSave.then(saved => (saved && this.unitStores.changed() ? this.saveUnitData() : saved));
    }
    this.savingState.set(true);
    this.runningSave = this.saveStores().finally(() => {
      this.runningSave = undefined;
      this.savingState.set(false);
    });
    return this.runningSave;
  }

  /**
   * Fulfilled once no save of the open unit is under way, whether it succeeded or failed; at once
   * when none is. Leaving the unit waits for it, so that it asks only about what is still unsaved
   * then (#2434). A save asked for meanwhile follows the running one directly (see saveUnitData) and
   * is waited for as well: the extra step lets that save start before the next look.
   */
  whenSaved(): Promise<void> {
    if (!this.runningSave) return Promise.resolve();
    return this.runningSave
      .then(() => undefined, () => undefined)
      .then(() => this.whenSaved());
  }

  /**
   * Sends what each store holds at the start and takes exactly that as saved: what is edited while
   * the requests are under way stays a change for the next save (#1845).
   */
  private async saveStores(): Promise<boolean> {
    let reloadUnitList = false;
    let saveOk = true;
    this.appService.dataLoading = true;
    // the unit and its stores as they are when the save starts; another unit may be opened meanwhile
    const unitId = this.selectedUnit$.getValue();
    const unitPropertiesStore = this.unitStores.propertiesStore();
    let unitMetadataStore = this.unitStores.metadataStore();
    const unitDefinitionStore = this.unitStores.definitionStore();
    let unitSchemeStore = this.unitStores.schemeStore();
    if (unitDefinitionStore?.isChanged() || unitSchemeStore?.isChanged()) {
      // loads the scheme and the metadata where no tab has yet: the save of the variables renames the
      // codings with them (#2135), and the items follow them (#1361, #2200)
      ({ unitSchemeStore, unitMetadataStore } = await this.reconcileItemVariables(unitId));
    }
    if (unitPropertiesStore && unitPropertiesStore.isChanged()) {
      const changedData = unitPropertiesStore.getChangedData();
      saveOk = await lastValueFrom(
        this.backendService.setUnitProperties(
          this.selectedWorkspaceId,
          changedData
        )
      );
      if (saveOk) {
        reloadUnitList = unitPropertiesStore.isKeyOrNameOrGroupOrStateChanged();
        unitPropertiesStore.applyChanges(changedData);
        this.setChangedNow('metadata');
      }
    }
    const sentMetadata = saveOk ? unitMetadataStore?.getChangedData() : undefined;
    if (unitMetadataStore && sentMetadata) {
      // to the unit the store was loaded for, which may no longer be the one open
      const storedMetadata = await lastValueFrom(
        this.backendService.setUnitMetadata(this.selectedWorkspaceId, unitMetadataStore.unitId, sentMetadata)
      );
      saveOk = !!storedMetadata;
      if (storedMetadata) this.applySavedMetadata(unitMetadataStore, sentMetadata, storedMetadata);
    }
    if (
      saveOk &&
      unitDefinitionStore &&
      unitDefinitionStore.isChanged()
    ) {
      const sentDefinition = unitDefinitionStore.getChangedData();
      saveOk = await lastValueFrom(
        this.backendService.setUnitDefinition(
          this.selectedWorkspaceId,
          unitId,
          sentDefinition
        )
      );
      if (saveOk) {
        // The server renamed and dropped codings with the variables; the scheme here has to follow (#2135).
        // First: a schemer open beside the editor sends the scheme again when the definition is applied,
        // and has to get it renamed -- else it reports the old names, and the next save writes them back.
        if (sentDefinition.variables) unitSchemeStore?.applyVariables(sentDefinition.variables);
        unitDefinitionStore.applyChanges(sentDefinition);
        // the server keeps the date only for a definition with content (#2261), not for variables saved alone (#2479)
        this.setChangedNow('definition', unitDefinitionStore.hasSavedDefinition());
      }
    }
    if (saveOk && unitSchemeStore && unitSchemeStore.isChanged()) {
      const sentScheme = unitSchemeStore.getChangedData();
      saveOk = await lastValueFrom(
        this.backendService.setUnitScheme(
          this.selectedWorkspaceId,
          unitId,
          sentScheme
        )
      );
      if (saveOk) {
        unitSchemeStore.applyChanges(sentScheme);
        this.setChangedNow('scheme');
      }
    }
    if (reloadUnitList) {
      let queryParams = new HttpParams();
      queryParams = queryParams
        .append('targetWorkspaceId', this.selectedWorkspaceId)
        .append('withLastSeenCommentTimeStamp', true);
      saveOk = await lastValueFrom(this.backendService.getUnitList(this.selectedWorkspaceId, queryParams)
        .pipe(
          map(uResponse => {
            this.resetUnitList(uResponse);
            this.appService.dataLoading = false;
            return true;
          })
        ));
    }
    this.appService.dataLoading = false;
    return saveOk;
  }

  /**
   * When the definition or the scheme is saved, the items' variables are brought in line with the
   * unit's variables in the same save: until now that happened only while the properties were open,
   * and the stored metadata kept an alias renamed or a variable removed elsewhere (#1361). It is done
   * only with the whole list -- the scheme loaded, the list not empty, the stores still this unit's --
   * since an incomplete list would remove assignments to variables that do exist.
   *
   * Answers the scheme and metadata stores it loaded for this, if there are any. Both are asked for in
   * one step, before anything is awaited: the stores are loaded for the generation of the unit open
   * when they are asked for, and asked for after a wait, those of the unit left would be put into the
   * place of the unit opened meanwhile -- its tab would show them, and its next save write them (#2200).
   */
  private async reconcileItemVariables(
    unitId: number
  ): Promise<{ unitSchemeStore: UnitSchemeStore | undefined; unitMetadataStore: UnitMetadataStore | undefined }> {
    const [unitSchemeStore, unitMetadataStore] = await lastValueFrom(forkJoin([
      this.unitStores.loadSchemeStore(this.selectedWorkspaceId, unitId).pipe(defaultIfEmpty(undefined)),
      this.unitStores.loadMetadataStore(this.selectedWorkspaceId, unitId).pipe(defaultIfEmpty(undefined))
    ]));
    const stores = { unitSchemeStore, unitMetadataStore };
    const variables = this.unitStores.variables();
    if (!unitSchemeStore || !unitMetadataStore || !variables.length) return stores;
    // the unit has been left meanwhile: the variables are already the next unit's
    if (this.unitStores.metadataStore() !== unitMetadataStore || unitMetadataStore.unitId !== unitId) return stores;
    const reconciled = reconcileItemVariables(unitMetadataStore.getData(), variables);
    if (reconciled) unitMetadataStore.setMetadata(reconciled);
    return stores;
  }

  /**
   * Takes the metadata as the server stored them: items that a save has just created get their uuid
   * there only, and named as new the next save would have the server delete and recreate them, links
   * and all (#1830). The form is told, via {@link unitMetadataReloaded}, only where it shows this
   * very store and the save created items; if the user has meanwhile moved to another unit, its form
   * is left alone.
   */
  private applySavedMetadata(
    unitMetadataStore: UnitMetadataStore,
    sent: UnitMetadataValues,
    stored: UnitMetadataValues
  ): void {
    unitMetadataStore.applySaved(sent, stored);
    this.setChangedNow('metadata');
    const createdItems = !!sent.items?.some(item => !item.uuid);
    if (createdItems && this.unitStores.metadataStore() === unitMetadataStore) this.unitMetadataReloaded.emit();
  }

  loadRichNoteTags(): void {
    this.richNoteTagsService.loadTags(this.groupId);
  }

  getRichNoteTagLabel(tagId: string): { lang: string, value: string }[] {
    return this.richNoteTagsService.getTagLabel(tagId);
  }
}
