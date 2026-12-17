import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTableModule } from '@angular/material/table';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { Component } from '@angular/core';
import { provideHttpClient, HttpParams } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { UnitInListDto, UnitLockDto } from '@studio-lite-lib/api-dto';
import { environment } from '../../../../../environments/environment';
import { SelectUnitListComponent } from './select-unit-list.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';

describe('SelectUnitListComponent', () => {
  let component: SelectUnitListComponent;
  let fixture: ComponentFixture<SelectUnitListComponent>;
  let backendServiceMock: jest.Mocked<WorkspaceBackendService>;

  @Component({ selector: 'studio-lite-search-filter', template: '', standalone: false })
  class MockSearchFilterComponent {
    value: string = '';
  }

  const createUnits = (): UnitInListDto[] => ([
    {
      id: 1, key: 'U1', name: 'Unit 1', groupName: 'G1'
    },
    {
      id: 2, key: 'U2', name: 'Unit 2', groupName: 'G1'
    },
    {
      id: 3, key: 'U3', name: 'Unit 3', groupName: 'G2'
    }
  ]);

  beforeEach(async () => {
    backendServiceMock = {
      getUnitList: jest.fn().mockReturnValue(of(createUnits()))
    } as unknown as jest.Mocked<WorkspaceBackendService>;

    await TestBed.configureTestingModule({
      declarations: [
        MockSearchFilterComponent
      ],
      imports: [
        MatTooltipModule,
        MatTableModule,
        MatIconModule,
        MatCheckboxModule,
        MatInputModule,
        MatFormFieldModule,
        TranslateModule.forRoot()
      ],
      providers: [
        provideHttpClient(),
        {
          provide: WorkspaceBackendService,
          useValue: backendServiceMock
        },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }]
    }).compileComponents();

    fixture = TestBed.createComponent(SelectUnitListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should update unit list and set initial selection', () => {
    component.initialSelection = [2];
    component.queryParams = new HttpParams();

    const emitSpy = jest.spyOn(component.selectionChanged, 'emit');

    component.updateUnitList(10);

    expect(backendServiceMock.getUnitList).toHaveBeenCalledWith(10, component.queryParams);
    expect(component.objectsDatasource.data.length).toBe(3);
    expect(component.selectedUnitIds).toEqual([2]);
    expect(emitSpy).toHaveBeenCalledWith([2]);
  });

  it.each([
    ['all units', createUnits(), [1, 2, 3]],
    ['that there are none', [], []]
  ])('should choose all from the start where asked to, and report %s', (_, units, chosen) => {
    backendServiceMock.getUnitList.mockReturnValue(of(units));
    component.initiallyAll = true;
    const emitSpy = jest.spyOn(component.selectionChanged, 'emit');

    component.updateUnitList(10);

    expect(component.selectedUnitIds).toEqual(chosen);
    expect(emitSpy.mock.calls).toEqual([[chosen]]);
  });

  describe('when the units of the workspace change while the list is shown', () => {
    const imported = { id: 4, key: 'U4' } as UnitInListDto;
    const change = (units: UnitInListDto[]) => {
      fixture.componentRef.setInput('current-units', units);
      fixture.detectChanges();
    };
    let emitSpy: jest.SpyInstance;

    beforeEach(() => {
      fixture.componentRef.setInput('initially-all', true);
      fixture.componentRef.setInput('workspace', 10);
      fixture.detectChanges();
      emitSpy = jest.spyOn(component.selectionChanged, 'emit');
    });

    it('should choose the new ones as well where all were chosen', () => {
      change([...createUnits(), imported]);

      expect(emitSpy.mock.calls).toEqual([[[1, 2, 3, 4]]]);
      expect(backendServiceMock.getUnitList).toHaveBeenCalledTimes(1);
    });

    it('should keep the choice of some, without those that are gone', () => {
      component.selectedUnitIds = [1, 2];

      change([...createUnits().slice(1), imported]);

      expect(component.objectsDatasource.data.map(unit => unit.id)).toEqual([2, 3, 4]);
      expect(emitSpy.mock.calls).toEqual([[[2]]]);
    });

    it('should report nothing where the same units are chosen', () => {
      change(createUnits());

      expect(emitSpy).not.toHaveBeenCalled();
    });

    it('should choose a new one as well where all are chosen again after one was deleted', () => {
      change(createUnits().slice(1));

      change([...createUnits().slice(1), imported]);

      expect(component.selectedUnitIds).toEqual([2, 3, 4]);
    });

    it('should show the units that came anew while it still loaded its own', () => {
      const own = new Subject<UnitInListDto[]>();
      change(createUnits());
      backendServiceMock.getUnitList.mockReturnValue(own);
      component.updateUnitList(10);

      change([...createUnits(), imported]);
      own.next(createUnits());

      expect(component.objectsDatasource.data.map(unit => unit.id)).toEqual([1, 2, 3, 4]);
    });

    it('should show a unit chosen before it came among those chosen only, beside one unticked meanwhile', () => {
      component.offerSelectedOnly = true;
      component.selectedUnitIds = [1, 2];
      component.tableSelectionCheckboxes.deselect(component.objectsDatasource.data[1]);

      component.tick([1, 4]);
      change([...createUnits(), imported]);

      expect(component.selectedUnitIds).toEqual([1, 4]);
      expect(component.objectsDatasource.filteredData.map(unit => unit.id)).toEqual([1, 2, 4]);
    });
  });

  // The group or review chosen as its tab opens can be there before the units
  it('ticks a selection set before the units have arrived once they are there', () => {
    const units = new Subject<UnitInListDto[]>();
    backendServiceMock.getUnitList.mockReturnValue(units);
    component.updateUnitList(10);

    component.selectedUnitIds = [1, 3];
    units.next(createUnits());

    expect(component.selectedUnitIds).toEqual([1, 3]);
  });

  it('should apply filter to datasource', () => {
    component.filter = [1, 3];
    component.queryParams = new HttpParams();

    component.updateUnitList(10);

    expect(component.objectsDatasource.data.length).toBe(2);
  });

  // The copy dialog loads another workspace's units into the list; the term in the search field
  // stayed but no longer filtered (#2139)
  it('filters a list loaded anew by the term in the search field', () => {
    component.queryParams = new HttpParams();
    fixture.componentRef.setInput('workspace', 10);
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('studio-lite-search-filter input');
    input.value = 'u1';
    input.dispatchEvent(new KeyboardEvent('keyup'));

    component.updateUnitList(11);

    expect(component.objectsDatasource.filteredData.map(unit => unit.id)).toEqual([1]);
  });

  // What the header checkbox acts on, the units shown or all of them (#433)
  describe('scope of the header checkbox', () => {
    const element = (selector: string): HTMLElement => fixture.nativeElement.querySelector(selector);
    const headerCheckbox = (): HTMLInputElement => element(
      '[data-cy="selection-scope-toggle-all"] input'
    ) as HTMLInputElement;
    const rowCheckboxes = (): string => Array.from(fixture.nativeElement.querySelectorAll('mat-row mat-checkbox input'))
      .map(input => ((input as HTMLInputElement).checked ? 'x' : '-'))
      .join('');
    const click = (selector: string): void => {
      element(selector).click();
      fixture.detectChanges();
    };
    const showGroup = (group: string): void => {
      component.objectsDatasource.filter = group;
      fixture.detectChanges();
    };

    beforeEach(() => {
      fixture.componentRef.setInput('workspace', 10);
      fixture.detectChanges();
    });

    it('selects the units shown only, keeping the hidden ones as they are', () => {
      component.selectedUnitIds = [3];
      click('[data-cy="selection-scope-shown-only"] button');
      showGroup('g1');

      click('[data-cy="selection-scope-toggle-all"] input');

      expect(component.selectedUnitIds.sort()).toEqual([1, 2, 3]);
      expect(headerCheckbox().checked).toBe(true);
    });

    it('selects all units, the hidden ones as well, in the default scope', () => {
      showGroup('g1');

      click('[data-cy="selection-scope-toggle-all"] input');

      expect(component.selectedUnitIds.sort()).toEqual([1, 2, 3]);
    });

    it('names the selected units the filter hides and deselects them', () => {
      component.selectedUnitIds = [1, 3];
      showGroup('g1');
      expect(element('[data-cy="selection-scope-hidden"]').classList).not.toContain('hidden-part-placeholder');

      click('[data-cy="selection-scope-deselect-hidden"]');

      expect(component.selectedUnitIds).toEqual([1]);
      expect(element('[data-cy="selection-scope-hidden"]').classList).toContain('hidden-part-placeholder');
    });

    it('locks the header checkbox when the filter shows no unit to act on', () => {
      click('[data-cy="selection-scope-shown-only"] button');
      showGroup('nothing');

      expect(headerCheckbox().disabled).toBe(true);
    });

    // A selection replaced by another of the same size left the old rows ticked
    it('ticks the rows of a selection replaced by one of the same size', () => {
      component.selectedUnitIds = [1];
      fixture.detectChanges();

      component.selectedUnitIds = [2];
      fixture.detectChanges();

      expect(rowCheckboxes()).toBe('-x-');
    });

    it('offers neither scope nor header checkbox for a single unit', () => {
      fixture.componentRef.setInput('multiple', false);
      fixture.detectChanges();

      expect(element('mat-slide-toggle')).toBeNull();
      expect(element('mat-header-cell mat-checkbox')).toBeNull();
    });
  });

  // A review or a group of a hundred units shows the units it contains, not all of the workspace's
  it('leaves a unit of the initial selection out that the list does not offer', () => {
    const chosen = jest.fn();
    component.selectionChanged.subscribe(chosen);
    component.initialSelection = [1, 9];
    component.updateUnitList(10);

    component.tableSelectionCheckboxes.select(component.objectsDatasource.data[1]);

    expect(chosen).toHaveBeenLastCalledWith([1, 2]);
  });

  describe('only the units chosen', () => {
    const shownKeys = (): string[] => component.objectsDatasource.filteredData.map(unit => unit.key);
    const click = (selector: string): void => {
      (fixture.nativeElement.querySelector(selector) as HTMLElement).click();
      fixture.detectChanges();
    };

    beforeEach(() => {
      fixture.componentRef.setInput('offer-selected-only', true);
      fixture.componentRef.setInput('workspace', 10);
      fixture.detectChanges();
    });

    it('shows only the units of a selection set from outside, and all of them for an empty one', () => {
      component.selectedUnitIds = [1, 3];
      expect(shownKeys()).toEqual(['U1', 'U3']);

      component.selectedUnitIds = [2];
      expect(shownKeys()).toEqual(['U2']);

      component.selectedUnitIds = [];
      expect(shownKeys()).toEqual(['U1', 'U2', 'U3']);
    });

    it('keeps a unit unticked in view, though the selection comes back without it', () => {
      component.selectedUnitIds = [1, 3];
      fixture.detectChanges();

      click('[data-cy="workspace-select-unit-list-checkbox-U1"] input');
      // the review hands every tick back as its selection
      component.selectedUnitIds = [3];

      expect(component.selectedUnitIds).toEqual([3]);
      expect(shownKeys()).toEqual(['U1', 'U3']);
    });

    it('shows all units once switched off, and the units then ticked once switched on', () => {
      component.selectedUnitIds = [1, 3];
      fixture.detectChanges();
      click('[data-cy="workspace-select-unit-list-checkbox-U1"] input');

      click('[data-cy="selection-scope-selected-only"] button');
      expect(shownKeys()).toEqual(['U1', 'U2', 'U3']);

      click('[data-cy="selection-scope-selected-only"] button');
      expect(shownKeys()).toEqual(['U3']);
    });

    // saved without it, the review lost a unit that someone else had added to it
    it('keeps a unit chosen that it does not hold yet, and goes on showing all units', () => {
      const chosen = jest.fn();
      component.selectionChanged.subscribe(chosen);
      component.selectedUnitIds = [1, 9];
      fixture.detectChanges();
      click('[data-cy="selection-scope-selected-only"] button');

      click('[data-cy="workspace-select-unit-list-checkbox-U2"] input');
      // the review hands every tick back as its selection
      const [unitIds] = chosen.mock.lastCall;
      component.selectedUnitIds = unitIds;

      expect(unitIds).toEqual([1, 2, 9]);
      expect(shownKeys()).toEqual(['U1', 'U2', 'U3']);
    });

    it('offers no such switch where it is not asked for', () => {
      fixture.componentRef.setInput('offer-selected-only', false);
      fixture.detectChanges();

      component.selectedUnitIds = [1, 3];
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('[data-cy="selection-scope-selected-only"]')).toBeNull();
      expect(shownKeys()).toEqual(['U1', 'U2', 'U3']);
    });
  });

  describe('locked', () => {
    const checkboxInputs = (): HTMLInputElement[] => Array.from(
      fixture.nativeElement.querySelectorAll('mat-checkbox input[type="checkbox"]')
    );

    const render = (locked: boolean): void => {
      fixture.componentRef.setInput('workspace', 10);
      fixture.componentRef.setInput('locked', locked);
      fixture.detectChanges();
    };

    it('should leave all checkboxes enabled when not locked', () => {
      render(false);

      expect(checkboxInputs()).toHaveLength(4);
      expect(checkboxInputs().every(input => !input.disabled)).toBe(true);
    });

    it('should disable all checkboxes, the one selecting all as well', () => {
      render(true);

      expect(checkboxInputs()).toHaveLength(4);
      expect(checkboxInputs().every(input => input.disabled)).toBe(true);
    });
  });

  // The group management hides the group column, and lost the name with it (#2014)
  it.each([
    [false, ['U1', 'Unit 1']],
    [true, ['U1', 'Unit 1', 'G1']]
  ])('should show the name of each unit with show-groups %s', (showGroups, cells) => {
    fixture.componentRef.setInput('show-groups', showGroups);
    fixture.componentRef.setInput('workspace', 10);
    fixture.detectChanges();

    const firstRowCells: HTMLElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('mat-row:first-of-type mat-cell')
    );
    expect(firstRowCells.slice(1).map(cell => cell.textContent?.trim())).toEqual(cells);
  });

  // #2387: a unit another session edits must not be deleted, moved, submitted or returned
  describe('locks', () => {
    const lock = (unitId: number, ownSession: boolean): UnitLockDto => ({
      unitId, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession
    });
    const rows = (selector: string): boolean[] => Array.from(fixture.nativeElement.querySelectorAll('mat-row'))
      .map(row => !!(row as HTMLElement).querySelector(selector));

    beforeEach(() => {
      fixture.componentRef.setInput('workspace', 10);
      fixture.detectChanges();
    });

    it('marks a unit another session edits, not the one this session edits, and leaves it out of all', () => {
      fixture.componentRef.setInput('locks', [lock(2, false), lock(3, true)]);
      fixture.detectChanges();

      expect(rows('[data-cy="workspace-select-unit-list-lock"]')).toEqual([false, true, false]);
      expect(rows('mat-checkbox input:disabled')).toEqual([false, true, false]);

      (fixture.nativeElement.querySelector('[data-cy="selection-scope-toggle-all"] input') as HTMLElement).click();
      fixture.detectChanges();

      expect(component.selectedUnitIds).toEqual([1, 3]);
      expect(fixture.nativeElement.querySelector('[data-cy="selection-scope-toggle-all"] input').checked).toBe(true);
    });

    it('deselects a unit once another session edits it, and does not preselect it as the open unit', () => {
      component.selectedUnitIds = [1, 2];

      fixture.componentRef.setInput('locks', [lock(2, false)]);
      fixture.detectChanges();

      expect(component.selectedUnitIds).toEqual([1]);

      component.selectedUnitId = 2;
      component.updateUnitList(10);

      expect(component.selectedUnitIds).toEqual([]);
    });
  });

  it('should deselect disabled units', () => {
    component.queryParams = new HttpParams();
    component.updateUnitList(10);

    component.selectedUnitIds = [1, 2, 3];
    component.disabled = [2];

    expect(component.selectedUnitIds).toEqual([1, 3]);
  });

  it('should preselect the open unit', () => {
    component.selectedUnitId = 2;
    component.queryParams = new HttpParams();

    component.updateUnitList(10);

    expect(component.selectedUnitIds).toEqual([2]);
  });

  it.each([
    ['key', 'x9', [4]],
    ['name', 'nit 3', [3]],
    ['group', 'g2', [3]]
  ])('should filter the units by any part of their %s regardless of case', (_, filter, unitIds) => {
    backendServiceMock.getUnitList.mockReturnValue(of([...createUnits(), { id: 4, key: 'AB-X9' }]));
    component.queryParams = new HttpParams();
    component.updateUnitList(10);

    component.objectsDatasource.filter = filter;

    expect(component.objectsDatasource.filteredData.map(unit => unit.id)).toEqual(unitIds);
  });
});
