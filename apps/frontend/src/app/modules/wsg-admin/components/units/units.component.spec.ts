import {
  ComponentFixture, TestBed, fakeAsync, tick
} from '@angular/core/testing';
import {
  Component, Input, Output, EventEmitter
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { UnitInViewDto, UnitLockDto } from '@studio-lite-lib/api-dto';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { UNIT_LOCKS_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { AppService } from '../../../../services/app.service';
import { I18nService } from '../../../../services/i18n.service';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { BackendService } from '../../services/backend.service';
import { WsgAdminService } from '../../services/wsg-admin.service';
import { UnitsComponent } from './units.component';

@Component({ selector: 'studio-lite-search-filter', template: '', standalone: true })
class MockSearchFilterComponent {
  @Input() title!: string;
  @Output() query = new EventEmitter<string>();
}

describe('UnitsComponent', () => {
  let component: UnitsComponent;
  let fixture: ComponentFixture<UnitsComponent>;
  let mockBackendService: {
    getAllUnitsForGroup: jest.Mock;
    deleteWorkspaceUnit: jest.Mock;
    getUnitLocksForGroup: jest.Mock;
    revokeUnitLock: jest.Mock;
  };
  let mockWsgAdminService: {
    selectedWorkspaceGroupId: BehaviorSubject<number>;
  };
  let mockI18nService: unknown;
  let mockSnackBar: {
    open: jest.Mock;
  };
  let mockDialog: {
    open: jest.Mock;
  };
  let mockAppService: {
    dataLoading: boolean;
    authData: { userId: number };
  };

  beforeEach(async () => {
    mockBackendService = {
      getAllUnitsForGroup: jest.fn().mockReturnValue(of([])),
      deleteWorkspaceUnit: jest.fn().mockReturnValue(of(true)),
      getUnitLocksForGroup: jest.fn().mockReturnValue(of([])),
      revokeUnitLock: jest.fn().mockReturnValue(of('revoked'))
    };
    mockWsgAdminService = {
      selectedWorkspaceGroupId: new BehaviorSubject<number>(1)
    };
    mockI18nService = { dateTimeFormat: 'dd.MM.yyyy HH:mm' };
    mockSnackBar = {
      open: jest.fn()
    };
    mockDialog = {
      open: jest.fn().mockReturnValue({
        afterClosed: () => of(false)
      })
    };
    mockAppService = {
      dataLoading: false,
      authData: { userId: 5 }
    };

    await TestBed.configureTestingModule({
      imports: [
        UnitsComponent,
        TranslateModule.forRoot()
      ],
      providers: [
        provideRouter([]),
        { provide: BackendService, useValue: mockBackendService },
        { provide: WsgAdminService, useValue: mockWsgAdminService },
        { provide: I18nService, useValue: mockI18nService },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: MatDialog, useValue: mockDialog },
        { provide: AppService, useValue: mockAppService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: {} } }
        }
      ]
    })
      .overrideComponent(UnitsComponent, {
        remove: { imports: [SearchFilterComponent] },
        add: { imports: [MockSearchFilterComponent] }
      })
      .compileComponents();
  });

  // Created outside the async function, whose continuation runs outside the zones: the timers the component
  // sets would otherwise run in real time, out of the reach of fakeAsync.
  beforeEach(() => {
    fixture = TestBed.createComponent(UnitsComponent);
    component = fixture.componentInstance;
  });

  it('should update units', () => {
    const units = [{ id: 1, key: 'u1', name: 'unit1' }] as UnitInViewDto[];
    mockBackendService.getAllUnitsForGroup.mockReturnValue(of(units));

    const updateUnits = (component as unknown as { updateUnits: () => void }).updateUnits;
    updateUnits.call(component);

    expect(mockBackendService.getAllUnitsForGroup).toHaveBeenCalledWith(1);
    expect(component.dataSource.data).toEqual(units);
  });

  // as in the admin's list, and a dash for a unit without a definition (#2309)
  it('should show the size of each definition', () => {
    component.dataSource.data = [
      {
        id: 1, key: 'M1', workspaceId: 2, definitionSize: 1258291
      },
      {
        id: 2, key: 'M2', workspaceId: 2, definitionSize: null
      }
    ];
    fixture.detectChanges();

    const cells: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('td.cdk-column-definitionSize'));
    expect(cells.map(cell => cell.textContent?.trim())).toEqual(['1.2 MB', '-']);
  });

  // Switching to another tab cancelled the list, whose answer alone took the spinner down (#2105)
  it('should take the spinner down when the page is left while the list loads', fakeAsync(() => {
    mockBackendService.getAllUnitsForGroup.mockReturnValue(new Subject<UnitInViewDto[]>());
    component.ngOnInit();
    tick();
    expect(mockAppService.dataLoading).toBe(true);

    fixture.destroy();

    expect(mockAppService.dataLoading).toBe(false);
  }));

  it('should delete unit', () => {
    fixture.detectChanges();
    const unit = { id: 1, key: 'u1', workspaceId: 10 } as UnitInViewDto;

    mockDialog.open.mockReturnValue({
      afterClosed: () => of(true)
    });

    component.openDeleteDialog(unit);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockBackendService.deleteWorkspaceUnit).toHaveBeenCalledWith(10, 1);
    expect(mockSnackBar.open).toHaveBeenCalledWith('wsg-admin.unit-deleted', '', expect.anything());
  });

  // Esc, a click beside the dialog and navigation close it with undefined (#1844)
  it.each([false, undefined])('should not delete a unit when its confirmation closes with %s', result => {
    mockDialog.open.mockReturnValue({ afterClosed: () => of(result) });

    component.openDeleteDialog({ id: 1, key: 'u1', workspaceId: 10 });

    expect(mockBackendService.deleteWorkspaceUnit).not.toHaveBeenCalled();
  });

  it('should say when a unit could not be deleted and keep the list', () => {
    fixture.detectChanges();
    mockDialog.open.mockReturnValue({ afterClosed: () => of(true) });
    mockBackendService.deleteWorkspaceUnit.mockReturnValue(of(false));

    component.openDeleteDialog({ id: 1, key: 'u1', workspaceId: 10 });

    expect(mockSnackBar.open).toHaveBeenCalledWith('wsg-admin.unit-not-deleted', 'error', { duration: 3000 });
    expect(mockBackendService.getAllUnitsForGroup).not.toHaveBeenCalled();
    // someone may edit it since the locks were loaded, and the row then shows it (#2416)
    expect(mockBackendService.getUnitLocksForGroup).toHaveBeenCalledWith(1);
  });

  describe('the units someone edits (#2416)', () => {
    const lockOf = (unitId: number, acquiredAt: string, ownSession = false, userId = 2): UnitLockDto => ({
      unitId, userId, userName: 'Muster, Erika', acquiredAt: new Date(acquiredAt), ownSession
    });
    const units: UnitInViewDto[] = [1, 2, 3, 4].map(id => ({ id, key: `M${id}`, workspaceId: 10 }));

    // the admin's own lock as well, held in this browser (#2445)
    it('should offer to take a unit from whoever edits it, instead of deleting it', () => {
      component.dataSource.data = units.slice(0, 3);
      component.locks.set([lockOf(1, '2026-12-08T09:00:00Z'), lockOf(2, '2026-12-08T09:00:00Z', true, 5)]);
      fixture.detectChanges();

      const rows: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('tr.mat-mdc-row'));
      expect(rows.map(row => !!row.querySelector('[data-cy="wsg-admin-unit-lock"]'))).toEqual([true, true, false]);
      expect(rows.map(row => row.querySelector('[data-cy="wsg-admin-delete-unit"]')?.getAttribute('aria-disabled')))
        .toEqual(['true', 'true', null]);
    });

    // greyed out, but still showing why: the click must not reach the deletion (#2445)
    it.each([
      ['not ask', [lockOf(1, '2026-12-08T09:00:00Z')], 0],
      ['ask', [], 1]
    ])('should %s to delete a unit, as someone edits it or not', (_, locks, asked) => {
      component.dataSource.data = units.slice(0, 1);
      component.locks.set(locks);
      fixture.detectChanges();

      fixture.nativeElement.querySelector('[data-cy="wsg-admin-delete-unit"]').click();

      expect(mockDialog.open).toHaveBeenCalledTimes(asked);
    });

    // #2445
    it('should say whether another person edits the unit, or the admin in this or another browser', () => {
      component.dataSource.data = units.slice(0, 3);
      component.locks.set([
        lockOf(1, '2026-12-08T09:00:00Z'),
        lockOf(2, '2026-12-08T09:00:00Z', true, 5),
        lockOf(3, '2026-12-08T09:00:00Z', false, 5)
      ]);
      fixture.detectChanges();

      const tooltips = fixture.debugElement.queryAll(By.css('[data-cy="wsg-admin-unit-lock"]'))
        .map(mark => mark.injector.get(MatTooltip).message);
      expect(tooltips).toEqual([
        'unit-lock.held-by', 'wsg-admin.unit-lock-held-this-browser', 'wsg-admin.unit-lock-held-other-browser'
      ].map(held => `${held} wsg-admin.unit-lock-click-to-revoke`));
    });

    // #2445
    it('should ask the admin about their own editing in this browser before taking it', () => {
      component.dataSource.data = units.slice(0, 1);
      component.locks.set([lockOf(1, '2026-12-08T09:00:00Z', true, 5)]);
      fixture.detectChanges();

      fixture.nativeElement.querySelector('[data-cy="wsg-admin-unit-lock"]').click();

      expect(mockDialog.open.mock.calls[0][1].data.content)
        .toBe('wsg-admin.revoke-unit-lock-question-this-browser');
    });

    it('should sort the oldest lock first, the admin\'s own as well, and the units nobody edits last', () => {
      component.dataSource.data = [...units];
      component.locks.set([
        lockOf(2, '2026-12-08T10:00:00Z'),
        lockOf(3, '2026-12-08T08:00:00Z'),
        lockOf(4, '2026-12-08T07:00:00Z', true)
      ]);
      fixture.detectChanges();

      component.sort.sort({ id: 'lock', start: 'asc', disableClear: false });

      expect(component.dataSource.sortData([...units], component.sort).map(unit => unit.id))
        .toEqual([4, 3, 2, 1]);
    });

    const holder = { name: 'Muster, Erika', since: '08.12.2026 09:00' };
    const acquiredAt = new Date('2026-12-08T08:00:00.123Z');

    it('should take the lock the dialog named once asked, and show who edits what anew', () => {
      fixture.detectChanges();
      mockDialog.open.mockReturnValue({ afterClosed: () => of(true) });

      component.openRevokeDialog(units[0], holder, acquiredAt, 'other-person');

      expect(mockBackendService.revokeUnitLock).toHaveBeenCalledWith(1, 1, acquiredAt);
      expect(mockBackendService.getUnitLocksForGroup).toHaveBeenCalledWith(1);
      expect(mockSnackBar.open).toHaveBeenCalledWith('wsg-admin.unit-lock-revoked', '', { duration: 3000 });
    });

    // given back or taken by another session since the table was loaded (#2416)
    it('should show who edits the unit now, and say so, when the lock named is gone', () => {
      fixture.detectChanges();
      mockDialog.open.mockReturnValue({ afterClosed: () => of(true) });
      mockBackendService.revokeUnitLock.mockReturnValue(of('changed'));

      component.openRevokeDialog(units[0], holder, acquiredAt, 'other-person');

      expect(mockBackendService.getUnitLocksForGroup).toHaveBeenCalledWith(1);
      expect(mockSnackBar.open).toHaveBeenCalledWith('wsg-admin.unit-lock-changed', '', { duration: 5000 });
      expect(mockSnackBar.open).not.toHaveBeenCalledWith('wsg-admin.unit-lock-revoked', '', { duration: 3000 });
    });

    // Esc, a click beside the dialog and navigation close it with undefined (#1844)
    it.each([false, undefined])('should not take the unit when its confirmation closes with %s', result => {
      mockDialog.open.mockReturnValue({ afterClosed: () => of(result) });

      component.openRevokeDialog(units[0], holder, acquiredAt, 'other-person');

      expect(mockBackendService.revokeUnitLock).not.toHaveBeenCalled();
    });

    // a lock taken or given back after the table opened shows without loading the page anew
    describe('while the table is open (#2448)', () => {
      const keysShown = (): string[] => Array.from<HTMLElement>(
        fixture.nativeElement.querySelectorAll('td.cdk-column-key')
      ).map(cell => cell.textContent?.trim() || '');
      const lockMarks = (): boolean[] => Array.from<HTMLElement>(
        fixture.nativeElement.querySelectorAll('tr.mat-mdc-row')
      ).map(row => !!row.querySelector('[data-cy="wsg-admin-unit-lock"]'));
      const open = (shown: UnitInViewDto[], locks: UnitLockDto[]) => {
        mockBackendService.getAllUnitsForGroup.mockReturnValue(of(shown));
        mockBackendService.getUnitLocksForGroup.mockReturnValue(of(locks));
        fixture.detectChanges();
        tick();
        fixture.detectChanges();
      };

      beforeEach(() => {
        jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
      });

      afterEach(() => jest.restoreAllMocks());

      it('should show a lock taken since the table opened, a minute later', fakeAsync(() => {
        open(units.slice(0, 2), []);
        expect(lockMarks()).toEqual([false, false]);

        mockBackendService.getUnitLocksForGroup.mockReturnValue(of([lockOf(2, '2026-12-08T09:00:00Z')]));
        tick(UNIT_LOCKS_POLL_INTERVAL_MS);
        fixture.detectChanges();

        expect(lockMarks()).toEqual([false, true]);
        fixture.destroy();
      }));

      // a failure would otherwise offer to delete every unit someone edits
      it('should keep the locks shown when asking for them fails', fakeAsync(() => {
        open(units.slice(0, 2), [lockOf(1, '2026-12-08T09:00:00Z')]);

        mockBackendService.getUnitLocksForGroup.mockReturnValue(of(null));
        tick(UNIT_LOCKS_POLL_INTERVAL_MS);
        fixture.detectChanges();

        expect(lockMarks()).toEqual([true, false]);
        fixture.destroy();
      }));

      // rows moving by themselves would move under the pointer, as in the user list (ce597a6f6)
      it('should keep the rows in place when the minute\'s asking finds a lock, and move them after a click',
        fakeAsync(() => {
          open(units.slice(0, 3), []);
          component.sort.sort({ id: 'lock', start: 'asc', disableClear: false });
          fixture.detectChanges();
          expect(keysShown()).toEqual(['M1', 'M2', 'M3']);

          mockBackendService.getUnitLocksForGroup.mockReturnValue(of([lockOf(3, '2026-12-08T09:00:00Z')]));
          tick(UNIT_LOCKS_POLL_INTERVAL_MS);
          fixture.detectChanges();
          expect(lockMarks()).toEqual([false, false, true]);
          expect(keysShown()).toEqual(['M1', 'M2', 'M3']);

          mockDialog.open.mockReturnValue({ afterClosed: () => of(true) });
          mockBackendService.revokeUnitLock.mockReturnValue(of('changed'));
          component.openRevokeDialog(units[0], holder, acquiredAt, 'other-person');
          fixture.detectChanges();
          expect(keysShown()).toEqual(['M3', 'M1', 'M2']);
          fixture.destroy();
        }));

      it('should not show an answer that comes after the answer to a later question', fakeAsync(() => {
        open(units.slice(0, 2), []);
        const minutes = new Subject<UnitLockDto[] | null>();
        const afterRevoking = new Subject<UnitLockDto[] | null>();
        mockBackendService.getUnitLocksForGroup.mockReturnValueOnce(minutes).mockReturnValueOnce(afterRevoking);
        tick(UNIT_LOCKS_POLL_INTERVAL_MS);
        mockDialog.open.mockReturnValue({ afterClosed: () => of(true) });
        component.openRevokeDialog(units[0], holder, acquiredAt, 'other-person');

        afterRevoking.next([lockOf(2, '2026-12-08T09:00:00Z')]);
        minutes.next([lockOf(1, '2026-12-08T08:00:00Z')]);
        fixture.detectChanges();

        expect(lockMarks()).toEqual([false, true]);
        fixture.destroy();
      }));
    });
  });
});
