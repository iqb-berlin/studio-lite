import {
  ComponentFixture, fakeAsync, flush, TestBed
} from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatSelect, MatSelectModule } from '@angular/material/select';

import { MatFormFieldModule } from '@angular/material/form-field';
import { By } from '@angular/platform-browser';
import { SelectModuleComponent } from './select-module.component';
import { VeronaModuleClass } from '../../models/verona-module.class';

const createModule = (
  id: string, name: string, version: string, isStable: boolean
): VeronaModuleClass => new VeronaModuleClass({
  key: id,
  sortKey: id,
  metadata: {
    id: id,
    name: name,
    version: version,
    specVersion: '1.0',
    isStable: isStable,
    label: name,
    description: ''
  },
  fileSize: 100,
  fileDateTime: 123456789
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any);

describe('SelectModuleComponent', () => {
  let component: SelectModuleComponent;
  let fixture: ComponentFixture<SelectModuleComponent>;

  const mockModules: { [key: string]: VeronaModuleClass } = {
    'mod-1': createModule('mod-1', 'Module One', '1.0.0', true),
    'mod-2': createModule('mod-2', 'Module Two', '2.0.0beta', false),
    'mod-3': createModule('mod-3', 'Module Three', '3.0.0', true),
    'mod-3.1': createModule('mod-3@1.1', 'Module Three', '1.1.0', true)
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        FormsModule,
        ReactiveFormsModule,
        MatSelectModule,
        MatFormFieldModule,
        SelectModuleComponent,
        TranslateModule.forRoot()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(SelectModuleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('Inputs', () => {
    it('should set moduleList from modules input', () => {
      component.modules = mockModules;
      expect(component.moduleList.length).toBe(4);
      expect(component.hasListEntries).toBe(true);
    });

    it('should filter stable modules when stableOnly is true', () => {
      component.modules = mockModules;
      component.stableOnly = true;
      // mod-2 is unstable
      expect(component.moduleList.find(m => m.key === 'mod-2')).toBeUndefined();
      expect(component.moduleList.length).toBe(3);
    });

    it('should show unstable selected module even if stableOnly is true', () => {
      component.modules = mockModules;
      component.selectedModuleId = 'mod-2'; // pre-select unstable
      component.stableOnly = true;
      expect(component.moduleList.find(m => m.key === 'mod-2')).toBeDefined();
    });

    // #2001: the unit properties set the module of the unit only after the list and stableOnly
    it('should keep an unstable module in the list when it is selected after stableOnly is set', () => {
      component.modules = mockModules;
      component.stableOnly = true;
      component.value = 'mod-2';

      expect(component.moduleList.find(m => m.key === 'mod-2')).toBeDefined();
      expect(component.isValid).toBe(true);
      expect(component.moduleSubstitute).toBe('');
      expect(component.moduleForm.get('moduleSelector')?.value).toBe('mod-2');
    });

    it('should update selection when value input changes', () => {
      component.modules = mockModules;
      component.value = 'mod-1';
      fixture.detectChanges();
      expect(component.moduleForm.get('moduleSelector')?.value).toBe('mod-1');
      expect(component.isValid).toBe(true);
      expect(component.isEmpty).toBe(false);
    });
  });

  describe('Validation Logic', () => {
    beforeEach(() => {
      component.modules = mockModules;
    });

    it('should be invalid when selected module does not exist and no substitute found', () => {
      component.value = 'unknown-module';
      expect(component.isValid).toBe(false);
      expect(component.moduleSubstitute).toBe('');
    });

    it('should find substitute for older version', () => {
      component.modules = {
        'editor@1.1': createModule('editor@1.1', 'Editor', '1.1', true)
      };
      component.value = 'editor@1.0';

      expect(component.isValid).toBe(true);
      expect(component.moduleSubstitute).toContain('Editor 1.1');
      expect(component.moduleForm.get('moduleSelector')?.value).toBe('');
    });

    // #2336: the hints are about the version in the field, and they stood on after a choice
    it('should no longer call the module invalid once one is chosen', () => {
      component.value = 'unknown-module';
      component.moduleForm.setValue({ moduleSelector: 'mod-1' });

      expect(component.isValid).toBe(true);
    });

    it('should no longer name a substitute once a module is chosen', () => {
      component.modules = {
        'editor@1.1': createModule('editor@1.1', 'Editor', '1.1', true),
        'editor@1.2': createModule('editor@1.2', 'Editor', '1.2', true)
      };
      component.value = 'editor@1.0';
      component.moduleForm.setValue({ moduleSelector: 'editor@1.1' });

      expect(component.moduleSubstitute).toBe('');
      expect(component.replacedKey()).toBe('');
    });
  });

  // A unit that is only read shows its modules without letting them be changed (#87).
  it('should let no module be chosen while disabled, and again once enabled', () => {
    component.disabled = true;
    expect(component.moduleForm.disabled).toBe(true);

    component.disabled = false;
    expect(component.moduleForm.enabled).toBe(true);
  });

  describe('Outputs', () => {
    it('should emit selectionChanged when form value changes', () => {
      jest.spyOn(component.selectionChanged, 'emit');
      component.modules = mockModules;
      component.moduleForm.setValue({ moduleSelector: 'mod-3' });
      expect(component.selectionChanged.emit).toHaveBeenCalledWith('mod-3');
    });
  });

  // what the unit properties offer (#2289); the inputs come in their order, the unit's module last (#2001)
  describe('the short list', () => {
    const players = (...minors: number[]) => Object.fromEntries(minors.map(minor => [
      `player@1.${minor}`, createModule(`player@1.${minor}`, 'Player', `1.${minor}.0`, true)
    ]));
    const offered = () => component.moduleList.map(m => m.key);
    const select = () => fixture.debugElement.query(By.directive(MatSelect)).componentInstance as MatSelect;
    const options = () => Array.from(document.querySelectorAll<HTMLElement>('.mat-mdc-select-panel mat-option'))
      .map(option => option.textContent?.replace(/\s+/g, ' ').trim());
    const open = () => {
      (fixture.debugElement.query(By.css('.mat-mdc-select-trigger')).nativeElement as HTMLElement).click();
      fixture.detectChanges();
    };
    // The list opens again in the next animation frame. The component's zone is not the test's, so
    // fakeAsync does not see the frame: the frames are collected here and run by nextFrame().
    let frames: FrameRequestCallback[] = [];
    beforeEach(() => {
      frames = [];
      jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => frames.push(callback));
    });
    afterEach(() => jest.restoreAllMocks());
    const nextFrame = () => {
      const due = frames;
      frames = [];
      due.forEach(callback => callback(0));
    };
    const settle = () => {
      fixture.detectChanges();
      flush();
      nextFrame();
      flush();
      fixture.detectChanges();
    };
    const choose = (text: string) => {
      Array.from(document.querySelectorAll<HTMLElement>('.mat-mdc-select-panel mat-option'))
        .find(option => option.textContent?.includes(text))?.click();
      settle();
    };
    const showUnit = (modules: Record<string, VeronaModuleClass>, unitKey: string, defaultKey = '') => {
      component.modules = modules;
      component.shortList = true;
      component.defaultKey = defaultKey;
      component.value = unitKey;
      fixture.detectChanges();
    };

    it('offers the newest version, the unit\'s and the default, marked, and an entry to show all', fakeAsync(() => {
      showUnit(players(0, 1, 2, 3), 'player@1.0', 'player@1.1');

      open();
      expect(options()).toEqual([
        'Player 1.0.0', 'Player 1.1.0 modules.is-default', 'Player 1.3.0', 'modules.show-all-versions'
      ]);
      flush();
    }));

    // a workspace that allows stable modules only may still have a pre-release as its default
    it('offers a pre-release default where only stable versions are offered', () => {
      component.stableOnly = true;
      showUnit({
        ...players(0, 1),
        'player@1.2.0-beta': createModule('player@1.2.0-beta', 'Player', '1.2.0-beta', false)
      }, 'player@1.0', 'player@1.2.0-beta');

      expect(offered()).toEqual(['player@1.0', 'player@1.1', 'player@1.2.0-beta']);
    });

    it('offers no entry to show all where it leaves nothing out', () => {
      showUnit(players(0, 1), 'player@1.0');

      expect(offered()).toEqual(['player@1.0', 'player@1.1']);
      expect(component.hiddenVersions()).toBe(false);
    });

    it('shows all versions on the entry without a choice, and opens the list again', fakeAsync(() => {
      showUnit(players(0, 1, 2), 'player@1.0');
      jest.spyOn(component.selectionChanged, 'emit');

      open();
      choose('modules.show-all-versions');

      expect(select().panelOpen).toBe(true);
      expect(options()).toEqual(['Player 1.0.0', 'Player 1.1.0', 'Player 1.2.0']);
      expect(component.moduleForm.get('moduleSelector')?.value).toBe('player@1.0');
      expect(component.selectionChanged.emit).not.toHaveBeenCalled();
      expect(component.isEmpty).toBe(false);
    }));

    // the field shows only what is offered: the version chosen has to stay, and so has the unit's, to go back to
    it('is short again once closed, with the version chosen and the unit\'s', fakeAsync(() => {
      showUnit(players(0, 1, 2, 3), 'player@1.0');
      jest.spyOn(component.selectionChanged, 'emit');
      open();
      choose('modules.show-all-versions');

      choose('Player 1.1.0');

      expect(component.selectionChanged.emit).toHaveBeenCalledWith('player@1.1');
      expect(offered()).toEqual(['player@1.0', 'player@1.1', 'player@1.3']);
      expect(component.hiddenVersions()).toBe(true);

      // back to the unit's version: the one chosen before is left out again
      open();
      choose('Player 1.0.0');
      expect(offered()).toEqual(['player@1.0', 'player@1.3']);
    }));

    // Tab picks the entry marked and closes, as a native select does; the focus then moves on
    it('stays closed and short where Tab picks the entry and the focus moves on', fakeAsync(() => {
      showUnit(players(0, 1, 2), 'player@1.0');
      jest.spyOn(component.selectionChanged, 'emit');
      open();
      const trigger = fixture.debugElement.query(By.css('mat-select')).nativeElement as HTMLElement;
      const press = (key: string, keyCode: number) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true });
        Object.defineProperty(event, 'keyCode', { value: keyCode });
        trigger.dispatchEvent(event);
        fixture.detectChanges();
      };

      // from the unit's version past the newest to the entry, then away; jsdom moves no focus on Tab
      press('ArrowDown', 40);
      press('ArrowDown', 40);
      press('Tab', 9);
      trigger.blur();
      settle();

      expect(select().panelOpen).toBe(false);
      expect(offered()).toEqual(['player@1.0', 'player@1.2']);
      expect(component.moduleForm.get('moduleSelector')?.value).toBe('player@1.0');
      expect(component.selectionChanged.emit).not.toHaveBeenCalled();
    }));

    // a new default saved in the settings meanwhile: the version chosen and not yet saved stays offered
    it('keeps offering the version chosen when the default changes', fakeAsync(() => {
      component.stableOnly = true;
      showUnit({
        ...players(0, 1, 3),
        'player@1.2.0-beta': createModule('player@1.2.0-beta', 'Player', '1.2.0-beta', false)
      }, 'player@1.1', 'player@1.2.0-beta');
      open();
      choose('Player 1.2.0-beta');

      component.defaultKey = 'player@1.3';
      fixture.detectChanges();

      expect(offered()).toEqual(['player@1.1', 'player@1.3', 'player@1.2.0-beta']);
    }));

    // stable modules only from now on, saved in the settings meanwhile: the field went back to the unit's version,
    // and the one chosen was saved
    it('keeps the version in the field when only stable modules are offered from now on (#2328)', fakeAsync(() => {
      showUnit({
        ...players(0, 1, 3),
        'player@1.2.0-beta': createModule('player@1.2.0-beta', 'Player', '1.2.0-beta', false)
      }, 'player@1.1');
      open();
      choose('modules.show-all-versions');
      choose('Player 1.2.0-beta');

      component.stableOnly = true;
      fixture.detectChanges();

      expect(component.moduleForm.get('moduleSelector')?.value).toBe('player@1.2.0-beta');
      expect(offered()).toContain('player@1.2.0-beta');
    }));

    // as after a load that failed: the list arrives again while a unit is open
    it('keeps the version in the field when the module list arrives again (#2328)', fakeAsync(() => {
      const modules = players(0, 1, 2);
      showUnit(modules, 'player@1.0');
      open();
      choose('Player 1.2.0');

      component.modules = { ...modules };
      fixture.detectChanges();

      expect(component.moduleForm.get('moduleSelector')?.value).toBe('player@1.2');
    }));

    it('is short again for the next unit', fakeAsync(() => {
      showUnit(players(0, 1, 2), 'player@1.0');
      open();
      choose('modules.show-all-versions');

      component.value = 'player@1.2';

      expect(offered()).toEqual(['player@1.2']);
      flush();
    }));

    // the closed list changes its value with the arrow keys: no closing follows to open it again after
    it('opens with all versions where an arrow key reaches the entry in the closed list', fakeAsync(() => {
      showUnit(players(0, 1), 'player@1.1');
      flush();
      const arrowDown = () => {
        const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true });
        Object.defineProperty(event, 'keyCode', { value: 40 });
        fixture.debugElement.query(By.css('mat-select')).nativeElement.dispatchEvent(event);
        fixture.detectChanges();
        flush();
        fixture.detectChanges();
      };

      // the first reaches the version in the form, the list never having been open; the second the entry
      arrowDown();
      arrowDown();

      expect(select().panelOpen).toBe(true);
      expect(options()).toEqual(['Player 1.0.0', 'Player 1.1.0']);
      expect(component.moduleForm.get('moduleSelector')?.value).toBe('player@1.1');
    }));

    // the substitute is found among all versions, and offered: the field shows it once chosen
    it('offers the version that stands in for a missing one', () => {
      showUnit({ ...players(1, 2), 'player@2.0': createModule('player@2.0', 'Player', '2.0.0', true) }, 'player@1.0');

      expect(component.moduleSubstitute).toBe('Player 1.2.0');
      expect(offered()).toEqual(['player@1.2', 'player@2.0']);
    });
  });

  describe('View', () => {
    it('should display warning if invalid', () => {
      component.modules = mockModules;
      component.value = 'invalid-mod';
      fixture.detectChanges();
      const warning = fixture.debugElement.query(By.css('.smaller-font'));
      expect(warning).toBeTruthy();
      expect(component.isValid).toBe(false);
    });
  });
});
