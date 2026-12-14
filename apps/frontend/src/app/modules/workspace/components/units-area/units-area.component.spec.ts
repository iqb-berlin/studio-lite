/* eslint-disable max-classes-per-file */
import { AccessLevel } from '@studio-lite/shared-code';
import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import {
  Component, Input, signal, WritableSignal
} from '@angular/core';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { TranslateModule } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import {
  ActivatedRoute, Event, NavigationEnd, Params, Router, RouterLink
} from '@angular/router';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { UnitsAreaComponent } from './units-area.component';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';
import { ReadOnlyReason, UnitLockNoticeService } from '../../../../services/unit-lock-notice.service';
import { UnitLockEndService } from '../../services/unit-lock-end.service';
import { UnitEditStartService } from '../../services/unit-edit-start.service';
import { UnitSelectionComponent } from '../unit-selection/unit-selection.component';
import { UnitSaveButtonComponent } from '../unit-save-button/unit-save-button.component';
import { UnitEditModeComponent } from '../unit-edit-mode/unit-edit-mode.component';
import { AddUnitButtonComponent } from '../add-unit-button/add-unit-button.component';
import { DeleteUnitButtonComponent } from '../delete-unit-button/delete-unit-button.component';
import { EditUnitButtonComponent } from '../edit-unit-button/edit-unit-button.component';
import { UpdateUnitsButtonComponent } from '../update-units-button/update-units-button.component';
import { UNIT_ROUTE_PATH } from '../../services/routing-helper.service';

/** The route below the workspace's: a unit's, or one of the workspace's own tabs. */
type ChildRoute = { routeConfig: { path: string }; params: Params };

describe('UnitsAreaComponent', () => {
  let fixture: ComponentFixture<UnitsAreaComponent>;
  let workspaceServiceMock: WorkspaceService;
  let userAccessLevel: WritableSignal<AccessLevel>;
  let routerEvents: Subject<Event>;
  let route: { snapshot: { firstChild: ChildRoute | null } };
  let unitLockMock: {
    openUnit: jest.Mock;
    leaveWorkspace: jest.Mock;
    pollLocks: () => Subject<void>;
    editing: WritableSignal<boolean>;
    readOnlyReason: WritableSignal<ReadOnlyReason>;
    locksLoaded: WritableSignal<boolean>;
    heldWhileNoneOpen: WritableSignal<{ unitId: number; unitKey: string } | null>;
  };
  let lockEnds: Subject<void>;
  let lockPolls: Subject<void>;
  let unitEditStart: { start: jest.Mock };

  @Component({ selector: 'studio-lite-unit-save-button', template: '', standalone: true })
  class MockUnitSaveButtonComponent {}
  @Component({ selector: 'studio-lite-unit-edit-mode', template: '', standalone: true })
  class MockUnitEditModeComponent {}
  @Component({ selector: 'studio-lite-update-units-button', template: '', standalone: true })
  class MockUpdateUnitsButtonComponent {}
  @Component({ selector: 'studio-lite-unit-selection', template: '', standalone: true })
  class MockUnitSelectionComponent {
    @Input() selectedUnitId!: number;
    @Input() navLinks!: string[];
    @Input() unitList!: UnitInListDto[];
    @Input() selectedRouterLink!: number;
    @Input() unitGroupList!: number;
  }
  @Component({ selector: 'studio-lite-add-unit-button', template: '', standalone: true })
  class MockAddUnitButtonComponent {
    @Input() disabled = false;
    @Input() navLinks!: string[];
    @Input() selectedRouterLink!: number;
    @Input() selectedUnitId!: number;
  }
  @Component({ selector: 'studio-lite-delete-unit-button', template: '', standalone: true })
  class MockDeleteUnitButtonComponent {
    @Input() disabled = false;
    @Input() navLinks!: string[];
    @Input() selectedRouterLink!: number;
    @Input() selectedUnitId!: number;
  }
  @Component({ selector: 'studio-lite-edit-unit-button', template: '', standalone: true })
  class MockEditUnitButtonComponent {
    @Input() navLinks!: string[];
    @Input() selectedRouterLink!: number;
  }

  beforeEach(async () => {
    routerEvents = new Subject<Event>();
    route = { snapshot: { firstChild: null } };
    lockEnds = new Subject<void>();
    lockPolls = new Subject<void>();
    unitEditStart = { start: jest.fn() };
    unitLockMock = {
      openUnit: jest.fn(() => of(undefined)),
      leaveWorkspace: jest.fn(),
      pollLocks: () => lockPolls,
      editing: signal(false),
      readOnlyReason: signal<ReadOnlyReason>('read-only'),
      locksLoaded: signal(true),
      heldWhileNoneOpen: signal<{ unitId: number; unitKey: string } | null>(null)
    };
    userAccessLevel = signal(AccessLevel.Guest);
    workspaceServiceMock = {
      userAccessLevel,
      resetUnitData: jest.fn(),
      selectedUnit$: new BehaviorSubject<number>(0)
    } as unknown as WorkspaceService;

    await TestBed.configureTestingModule({
      imports: [
        MatSnackBarModule,
        MatDialogModule,
        MatIconModule,
        TranslateModule.forRoot(),
        MockUnitSaveButtonComponent,
        MockUnitSelectionComponent,
        MockAddUnitButtonComponent,
        MockDeleteUnitButtonComponent,
        MockEditUnitButtonComponent,
        MockUpdateUnitsButtonComponent
      ],
      providers: [
        provideHttpClient(),
        {
          provide: WorkspaceService,
          useValue: workspaceServiceMock
        },
        {
          provide: Router,
          useValue: { events: routerEvents }
        },
        {
          provide: ActivatedRoute,
          useValue: route
        },
        {
          provide: UnitLockService,
          useValue: unitLockMock
        },
        {
          provide: UnitLockEndService,
          useValue: { watch: () => lockEnds }
        },
        {
          provide: UnitEditStartService,
          useValue: unitEditStart
        },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }]
    })
      .overrideComponent(UnitsAreaComponent, {
        remove: {
          imports: [UnitSelectionComponent, UnitSaveButtonComponent, UnitEditModeComponent, AddUnitButtonComponent,
            DeleteUnitButtonComponent, EditUnitButtonComponent, UpdateUnitsButtonComponent, RouterLink]
        },
        add: {
          imports: [MockUnitSelectionComponent, MockUnitSaveButtonComponent, MockUnitEditModeComponent,
            MockAddUnitButtonComponent, MockDeleteUnitButtonComponent, MockEditUnitButtonComponent,
            MockUpdateUnitsButtonComponent]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(UnitsAreaComponent);
    fixture.detectChanges();
  });

  const navigateTo = (child: ChildRoute): void => {
    route.snapshot.firstChild = child;
    routerEvents.next(new NavigationEnd(1, '', ''));
  };
  const unitRoute = (u: string): ChildRoute => ({ routeConfig: { path: UNIT_ROUTE_PATH }, params: { u } });
  const overviewRoute: ChildRoute = { routeConfig: { path: 'overview' }, params: {} };

  it('should update selected unit when the unit route changes', fakeAsync(() => {
    navigateTo(unitRoute('123'));
    tick();

    expect(workspaceServiceMock.resetUnitData).toHaveBeenCalled();
    expect(workspaceServiceMock.selectedUnit$.getValue()).toBe(123);
  }));

  it('should set selected unit to 0 if param is invalid', fakeAsync(() => {
    navigateTo(unitRoute('123'));
    navigateTo(unitRoute('abc'));
    tick();

    expect(workspaceServiceMock.selectedUnit$.getValue()).toBe(0);
  }));

  // The workspace stays when the overview is opened: no unit is open there, and the one before is left.
  it('should leave the unit for the workspace\'s own tabs', () => {
    navigateTo(unitRoute('7'));

    navigateTo(overviewRoute);

    expect(unitLockMock.openUnit).toHaveBeenLastCalledWith(0);
    expect(workspaceServiceMock.selectedUnit$.getValue()).toBe(0);
  });

  it('should open the unit once, whichever of its tabs is opened', () => {
    navigateTo(unitRoute('7'));
    navigateTo(unitRoute('7'));

    expect(unitLockMock.openUnit.mock.calls).toEqual([[0], [7]]);
  });

  // A unit opens for reading, or for editing when the session still holds its lock after a reload (#87).
  it('should show the unit once its locks are known, and only once', () => {
    const locks = new Subject<void>();
    unitLockMock.openUnit.mockReturnValue(locks);
    const shown: number[] = [];
    workspaceServiceMock.selectedUnit$.subscribe(unitId => shown.push(unitId));

    navigateTo(unitRoute('123'));

    expect(unitLockMock.openUnit).toHaveBeenCalledWith(123);
    expect(shown).toEqual([0]);
    locks.next();
    expect(shown).toEqual([0, 123]);
  });

  it('should watch for the end of the editing for as long as the workspace is open (#2386)', () => {
    expect(lockEnds.observed).toBe(true);

    fixture.destroy();

    expect(lockEnds.observed).toBe(false);
  });

  it('should ask which units others edit for as long as the workspace is open (#2406)', () => {
    expect(lockPolls.observed).toBe(true);

    fixture.destroy();

    expect(lockPolls.observed).toBe(false);
  });

  // The band below the header offers "Bearbeiten" while the unit opened is only read (#2467)
  it('should start the editing from the band for as long as the workspace is open', () => {
    const notice = TestBed.inject(UnitLockNoticeService);

    notice.askToEdit();
    expect(unitEditStart.start).toHaveBeenCalledTimes(1);

    fixture.destroy();
    notice.askToEdit();
    expect(unitEditStart.start).toHaveBeenCalledTimes(1);
  });

  // A unit opens for reading; whoever may write starts editing it from the bar (#87).
  describe('the bar above the list', () => {
    const bar = () => {
      fixture.detectChanges();
      const element: HTMLElement = fixture.nativeElement;
      return {
        hint: element.querySelector('[data-cy="units-area-no-access-level"]')?.textContent?.trim(),
        held: element.querySelector('[data-cy="units-area-held-unit"] .bar-hint-text')?.textContent?.trim(),
        noUnit: !!element.querySelector('[data-cy="units-area-no-unit"]'),
        save: !!element.querySelector('studio-lite-unit-save-button'),
        editMode: !!element.querySelector('studio-lite-unit-edit-mode')
      };
    };

    beforeEach(() => {
      workspaceServiceMock.selectedUnit$.next(5);
      fixture.componentInstance.unitOpen = true;
    });

    it.each([
      [AccessLevel.Commenter, false, 'no-access-level',
        {
          hint: 'access-rights.no-access-level', noUnit: false, save: false, editMode: false
        }],
      [AccessLevel.Developer, false, 'read-only',
        {
          hint: 'unit-lock.read-only', noUnit: false, save: false, editMode: true
        }],
      [AccessLevel.Developer, true, 'read-only',
        {
          hint: undefined, noUnit: false, save: true, editMode: true
        }]
    ] as const)('should show a user of access level %s, editing %s, %s: %j', (level, editing, reason, expected) => {
      userAccessLevel.set(level);
      unitLockMock.editing.set(editing);
      unitLockMock.readOnlyReason.set(reason);

      expect(bar()).toEqual(expected);
    });

    // #2408: the hint names the other tab, and "Bearbeiten" stays, for the time that tab is done
    it('should say that another tab edits the unit, and still offer editing', () => {
      userAccessLevel.set(AccessLevel.Developer);
      unitLockMock.readOnlyReason.set('other-tab');

      expect(bar()).toEqual({
        hint: 'unit-lock.other-tab', noUnit: false, save: false, editMode: true
      });
      expect(fixture.componentInstance.readOnlyHint().tooltip).toBe('unit-lock.other-tab-hint');
    });

    // beside the overview, "Nur lesen" named a unit that is not open; the bar says that none is, and so keeps
    // its height
    it('should offer no editing, say nothing of reading and say that no unit is open', () => {
      userAccessLevel.set(AccessLevel.Developer);
      workspaceServiceMock.selectedUnit$.next(0);
      fixture.componentInstance.unitOpen = false;

      expect(bar()).toEqual({
        hint: undefined, noUnit: true, save: false, editMode: false
      });
    });

    // left for the overview with its changes discarded, the unit is still edited until its lock is given back:
    // "Speichern" would have saved what was discarded
    it('should offer no saving once the unit is left, while its lock is still being given back', () => {
      userAccessLevel.set(AccessLevel.Developer);
      unitLockMock.editing.set(true);
      fixture.componentInstance.unitOpen = false;

      expect(bar().save).toBe(false);
    });

    // the lock outlived the unit's page, and others cannot edit the unit meanwhile
    it('should name the unit the session still edits while no unit is open, rather than that none is', () => {
      userAccessLevel.set(AccessLevel.Developer);
      workspaceServiceMock.selectedUnit$.next(0);
      fixture.componentInstance.unitOpen = false;
      unitLockMock.heldWhileNoneOpen.set({ unitId: 7, unitKey: 'EDIT1' });

      expect(bar()).toEqual({
        hint: undefined, held: 'unit-lock.held-here', noUnit: false, save: false, editMode: false
      });
    });

    it('should say that the user may not write while no unit is open', () => {
      userAccessLevel.set(AccessLevel.Commenter);
      unitLockMock.readOnlyReason.set('no-access-level');
      workspaceServiceMock.selectedUnit$.next(0);
      fixture.componentInstance.unitOpen = false;

      expect(bar()).toEqual({
        hint: 'access-rights.no-access-level', noUnit: false, save: false, editMode: false
      });
    });

    it('should offer editing only once the locks of the unit are known', () => {
      userAccessLevel.set(AccessLevel.Developer);
      unitLockMock.locksLoaded.set(false);

      expect(bar().editMode).toBe(false);
    });
  });
});
