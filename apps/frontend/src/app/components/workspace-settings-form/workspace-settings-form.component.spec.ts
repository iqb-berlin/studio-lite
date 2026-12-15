import {
  Component, Input, signal, WritableSignal
} from '@angular/core';
import {
  ComponentFixture, fakeAsync, flush, TestBed
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSelectModule } from '@angular/material/select';
import { of } from 'rxjs';
import { WorkspaceGroupFullDto, WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { WorkspaceSettingsFormComponent } from './workspace-settings-form.component';
import { BackendService } from '../../modules/admin/services/backend.service';
import { ModuleService } from '../../services/module.service';
import { SelectModuleComponent } from '../select-module/select-module.component';
import { VeronaModuleClass } from '../../models/verona-module.class';
import { MetadataBackendService } from '../../modules/metadata/services/metadata-backend.service';

@Component({
  selector: 'studio-lite-select-module',
  template: '',
  standalone: true
})
class MockSelectModuleComponent {
  @Input() modules: { [key: string]: VeronaModuleClass } = {};
  @Input() hidden: boolean = false;
  @Input() stableOnly: boolean = false;
  @Input() shortList: boolean = false;
  @Input() value: string = '';
  @Input() moduleType: string = '';
}

describe('WorkspaceSettingsFormComponent', () => {
  let component: WorkspaceSettingsFormComponent;
  let fixture: ComponentFixture<WorkspaceSettingsFormComponent>;
  let mockBackendService: Partial<BackendService>;
  let mockModuleService: Partial<ModuleService>;
  // whether all module lists are in, and how many loads have finished; loaded unless a test says otherwise
  let listLoaded: WritableSignal<boolean>;
  let listVersion: WritableSignal<number>;
  let mockMetadataBackendService: Partial<MetadataBackendService>;
  // the settings the form told, one per change
  let told: WorkspaceSettingsDto[];
  const toldLast = () => told[told.length - 1];

  const given = {
    settings: {
      defaultEditor: 'editor1',
      defaultSchemer: 'schemer1',
      defaultPlayer: 'player1',
      stableModulesOnly: false,
      states: [],
      unitMDProfile: 'profile1/unit.json',
      itemMDProfile: 'profile2/item.json'
    } as WorkspaceSettingsDto,
    selectedRow: {
      id: 1,
      groupId: 10,
      name: 'Workspace 1',
      unitsCount: 5
    }
  };

  // the form shown with the given settings; synchronous, so a fakeAsync test can show it again
  const createForm = (data: typeof given = given) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [
        MatFormFieldModule,
        MatInputModule,
        MatCheckboxModule,
        MatSelectModule,
        TranslateModule.forRoot(),
        WorkspaceSettingsFormComponent
      ],
      providers: [
        { provide: BackendService, useValue: mockBackendService },
        { provide: ModuleService, useValue: mockModuleService },
        { provide: MetadataBackendService, useValue: mockMetadataBackendService }
      ]
    }).overrideComponent(WorkspaceSettingsFormComponent, {
      remove: { imports: [SelectModuleComponent] },
      add: { imports: [MockSelectModuleComponent] }
    });

    fixture = TestBed.createComponent(WorkspaceSettingsFormComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('settings', data.settings);
    fixture.componentRef.setInput('groupId', data.selectedRow.groupId);
    told = [];
    component.settingsChange.subscribe(settings => told.push(settings));
    fixture.detectChanges();
  };

  beforeEach(() => {
    mockBackendService = {
      getWorkspaceGroupById: jest.fn().mockReturnValue(of({
        settings: {
          profiles: [
            { id: 'profile1/unit.json', label: 'Unit Profile 1' },
            { id: 'profile2/item.json', label: 'Item Profile 1' },
            { id: 'profile3/unit.json', label: 'Unit Profile 2' }
          ]
        }
      } as WorkspaceGroupFullDto))
    };

    listLoaded = signal(true);
    listVersion = signal(1);
    mockModuleService = {
      listLoaded: listLoaded.asReadonly(),
      listVersion: listVersion.asReadonly(),
      loadList: jest.fn().mockResolvedValue(undefined),
      editors: {},
      players: {},
      schemers: {}
    };
    // no profile loads, so that no languages stand behind the names shown (#2212)
    mockMetadataBackendService = {
      getMetadataProfile: jest.fn().mockReturnValue(of(false))
    };

    createForm();
  });

  it('should initialize profiles in ngOnInit', () => {
    expect(mockBackendService.getWorkspaceGroupById).toHaveBeenCalledWith(10);
    expect(component.unitMDProfiles.map(profile => profile.id)).toEqual(['profile1/unit.json', 'profile3/unit.json']);
    expect(component.itemMDProfiles.map(profile => profile.id)).toEqual(['profile2/item.json']);
  });

  describe('the metadata profiles shown and saved (#2138)', () => {
    // the text of the select, its white space collapsed as the browser shows it
    const shown = (select: 'unit' | 'item') => (fixture.debugElement
      .query(By.css(`[data-cy="edit-workspace-settings-select-${select}-profile"]`))
      .nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ').trim();

    // the stored profiles came with a request of the form's own; until it answered, none was shown
    it('shows the stored profiles as soon as the form is shown', fakeAsync(() => {
      flush();
      fixture.detectChanges();

      expect(shown('unit')).toBe('Unit Profile 1');
      expect(shown('item')).toBe('Item Profile 1');
    }));

    // the select writes into the settings the form tells; there is no second value to drift apart
    it('tells the profile it shows', fakeAsync(() => {
      (fixture.debugElement
        .query(By.css('[data-cy="edit-workspace-settings-select-unit-profile"] .mat-mdc-select-trigger'))
        .nativeElement as HTMLElement).click();
      fixture.detectChanges();
      (Array.from(document.querySelectorAll('[data-cy="edit-workspace-settings-unit-profile"]'))
        .find(option => option.textContent?.includes('Unit Profile 2')) as HTMLElement).click();
      fixture.detectChanges();
      flush();
      fixture.detectChanges();
      expect(shown('unit')).toBe('Unit Profile 2');

      expect(toldLast()).toEqual(expect.objectContaining({
        unitMDProfile: 'profile3/unit.json',
        itemMDProfile: 'profile2/item.json'
      }));
    }));

    // a group admin removed the profile from the group: shown, as it is what is saved -- clearing it
    // unasked would reclassify the metadata of every unit on the next save
    it('shows a stored profile the group no longer offers, marked, and keeps it unchanged', fakeAsync(() => {
      createForm({
        ...given,
        settings: { ...given.settings, unitMDProfile: 'profile9/unit.json' }
      });
      flush();
      fixture.detectChanges();

      expect(shown('unit')).toBe('profile9/unit.json metadata.profile-not-in-group');
      expect(told).toEqual([]);
      expect(component.edited()).toEqual(expect.objectContaining({ unitMDProfile: 'profile9/unit.json' }));
    }));

    // a click on another profile must not lose it: saving that one would reclassify every unit
    it('keeps a stored profile the group does not list to be chosen again', fakeAsync(() => {
      const choose = (selector: string, text: string) => {
        (fixture.debugElement
          .query(By.css('[data-cy="edit-workspace-settings-select-unit-profile"] .mat-mdc-select-trigger'))
          .nativeElement as HTMLElement).click();
        fixture.detectChanges();
        const option = Array.from(document.querySelectorAll<HTMLElement>(selector))
          .find(element => element.textContent?.includes(text));
        expect(option).toBeDefined();
        option?.click();
        fixture.detectChanges();
        flush();
        fixture.detectChanges();
      };
      createForm({
        ...given,
        settings: { ...given.settings, unitMDProfile: 'profile9/unit.json' }
      });
      flush();

      choose('[data-cy="edit-workspace-settings-unit-profile"]', 'Unit Profile 2');
      choose('[data-cy="edit-workspace-settings-unit-profile-not-in-group"]', 'profile9/unit.json');

      expect(shown('unit')).toBe('profile9/unit.json metadata.profile-not-in-group');
      expect(toldLast()).toEqual(expect.objectContaining({ unitMDProfile: 'profile9/unit.json' }));
    }));

    // an undefined key is dropped from the request, and the server keeps the stored profile
    it('removes a profile with the empty option', fakeAsync(() => {
      (fixture.debugElement
        .query(By.css('[data-cy="edit-workspace-settings-select-unit-profile"] .mat-mdc-select-trigger'))
        .nativeElement as HTMLElement).click();
      fixture.detectChanges();
      (document.querySelector('.mat-mdc-select-panel mat-option') as HTMLElement).click();
      fixture.detectChanges();
      flush();
      fixture.detectChanges();
      expect(shown('unit')).toBe('metadata.select-profile');

      expect(JSON.parse(JSON.stringify(toldLast()))).toEqual(expect.objectContaining({ unitMDProfile: null }));
    }));

    // the same profile in its other spelling (#1570)
    it('shows a stored profile the group lists in its other spelling as that one', fakeAsync(() => {
      mockBackendService.getWorkspaceGroupById = jest.fn().mockReturnValue(of({
        settings: { profiles: [{ id: 'https://w3id.org/iqb/p100/unit', label: 'Unit Profile 100' }] }
      } as WorkspaceGroupFullDto));
      createForm({
        ...given,
        settings: {
          ...given.settings,
          unitMDProfile: 'https://raw.githubusercontent.com/iqb-vocabs/p100/master/unit.json'
        }
      });
      flush();
      fixture.detectChanges();

      expect(shown('unit')).toBe('Unit Profile 100');
    }));
  });

  // Read from each profile of the group, so it follows a profile translated after it was chosen (#2212).
  it('reads the languages of every profile of the group from the profile itself', () => {
    const de = (value: string) => ({ lang: 'de', value });
    const en = (value: string) => ({ lang: 'en', value });
    // the other profiles could not be loaded
    (mockMetadataBackendService.getMetadataProfile as jest.Mock)
      .mockImplementation((url: string) => of(url === 'profile1/unit.json' ? {
        label: [de('Aufgabe'), en('Unit')],
        groups: [{ label: [], entries: [{ label: [de('Titel'), en('Title')] }] }]
      } : false));
    createForm();

    expect(mockMetadataBackendService.getMetadataProfile).toHaveBeenCalledWith('profile1/unit.json');
    expect(mockMetadataBackendService.getMetadataProfile).toHaveBeenCalledWith('profile2/item.json');
    // a profile that could not be loaded gets no languages, rather than an empty pair of brackets
    expect(component.profileLanguages()).toEqual({ 'profile1/unit.json': ['de', 'en'] });
  });

  // The checkbox below the default modules decides which versions they are chosen from, already
  // before it is saved; the lists offered betas whatever it said (#2313).
  it('offers the default modules in stable versions only while the checkbox is ticked', () => {
    const stableOnly = () => fixture.debugElement
      .queryAll(By.directive(MockSelectModuleComponent))
      .map(list => (list.componentInstance as MockSelectModuleComponent).stableOnly);
    createForm({ ...given, settings: { ...given.settings, stableModulesOnly: true } });
    expect(stableOnly()).toEqual([true, true, true]);

    (fixture.debugElement.query(By.css('[data-cy="edit-workspace-settings-stable-only"] input'))
      .nativeElement as HTMLInputElement).click();
    fixture.detectChanges();

    expect(component.edited().stableModulesOnly).toBe(false);
    expect(stableOnly()).toEqual([false, false, false]);
  });

  // The default modules were chosen from every installed version of every module (#2289)
  it('offers the default modules as short lists', () => {
    createForm();

    expect(fixture.debugElement
      .queryAll(By.directive(MockSelectModuleComponent))
      .map(list => (list.componentInstance as MockSelectModuleComponent).shortList)).toEqual([true, true, true]);
  });

  // A short list keeps the version it is given: given the one chosen, it dropped the saved default (#2289)
  it('gives the lists the saved defaults, while it saves the modules chosen', () => {
    const values = () => fixture.debugElement
      .queryAll(By.directive(MockSelectModuleComponent))
      .map(list => (list.componentInstance as MockSelectModuleComponent).value);
    createForm();

    component.selectModule('editor', 'editor2');
    component.selectModule('player', 'player2');
    component.selectModule('schemer', 'schemer2');
    fixture.detectChanges();

    expect(values()).toEqual(['editor1', 'player1', 'schemer1']);
    expect(component.edited()).toEqual(expect.objectContaining({
      defaultEditor: 'editor2', defaultPlayer: 'player2', defaultSchemer: 'schemer2'
    }));
  });

  // opened from the group administration, nothing may have loaded the modules yet (#2324)
  it('loads the module lists where none are loaded, and shows the selects once the load has finished', () => {
    const selects = () => fixture.debugElement.queryAll(By.directive(MockSelectModuleComponent)).length;
    listLoaded.set(false);
    listVersion.set(0);
    createForm();

    expect(mockModuleService.loadList).toHaveBeenCalledTimes(1);
    expect(selects()).toBe(0);

    listVersion.set(1);
    fixture.detectChanges();
    expect(selects()).toBe(3);
  });

  it('should update modules in selectModule', () => {
    component.selectModule('editor', 'new-editor');
    expect(component.edited().defaultEditor).toBe('new-editor');

    component.selectModule('schemer', 'new-schemer');
    expect(component.edited().defaultSchemer).toBe('new-schemer');

    component.selectModule('player', 'new-player');
    expect(component.edited().defaultPlayer).toBe('new-player');
  });

  // The field holds the module chosen in it, and its binding to the stored default, the same as before, did not set
  // it back: "Verwerfen" showed the module discarded, and a save after it kept the one stored.
  it('shows the stored default module again in its field when given the settings anew', () => {
    const editorSelect = fixture.debugElement.queryAll(By.directive(MockSelectModuleComponent))
      .map(select => select.componentInstance as MockSelectModuleComponent)
      .find(select => select.moduleType === 'editor') as MockSelectModuleComponent;
    editorSelect.value = 'editor2';
    component.selectModule('editor', 'editor2');

    fixture.componentRef.setInput('settings', { ...given.settings });
    fixture.detectChanges();

    expect(editorSelect.value).toBe('editor1');
  });

  // the settings page gives the settings anew to discard what was edited
  it('starts over from settings given anew', () => {
    component.selectModule('editor', 'editor2');

    fixture.componentRef.setInput('settings', { ...given.settings });
    fixture.detectChanges();

    expect(component.edited().defaultEditor).toBe('editor1');
  });

  describe('Route Visibility Configurations', () => {
    it('toggleRouteVisibility should create a new array reference when adding visibility back (isVisible=true)', () => {
      const initialHiddenRoutes = ['editor', 'preview'];
      component.edited.set({ ...component.edited(), hiddenRoutes: initialHiddenRoutes });
      component.toggleRouteVisibility('editor', true);
      expect(component.edited().hiddenRoutes).not.toContain('editor');
      expect(component.edited().hiddenRoutes).toContain('preview');
      expect(component.edited().hiddenRoutes).not.toBe(initialHiddenRoutes);
    });

    it('should hide a route of a workspace whose settings do not list hidden routes yet', () => {
      expect(component.edited().hiddenRoutes).toBeUndefined();

      component.toggleRouteVisibility('comments', false);

      expect(component.edited().hiddenRoutes).toEqual(['comments']);
    });

    it('toggleRouteVisibility should create a new array reference when hiding a route (isVisible=false)', () => {
      const initialHiddenRoutes = ['preview'];
      component.edited.set({ ...component.edited(), hiddenRoutes: initialHiddenRoutes });
      component.toggleRouteVisibility('editor', false);
      expect(component.edited().hiddenRoutes).toContain('editor');
      expect(component.edited().hiddenRoutes).toContain('preview');
      expect(component.edited().hiddenRoutes).not.toBe(initialHiddenRoutes);
    });
  });
});
