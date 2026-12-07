import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  BehaviorSubject, of, Subject, Subscription, take
} from 'rxjs';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitLockEndService } from './unit-lock-end.service';
import { HeartbeatService } from '../../../services/heartbeat.service';
import { UnitLockRefusal, WorkspaceBackendService } from './workspace-backend.service';
import { UnitLockService } from './unit-lock.service';
import { WorkspaceService } from './workspace.service';
import { UnitStoresService } from './unit-stores.service';
import { UnitLockDialogComponent } from '../components/unit-lock-dialog/unit-lock-dialog.component';

describe('UnitLockEndService', () => {
  const holder: UnitLockDto = {
    unitId: 7, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
  };
  let activityStatus: Subject<{ activePercentage: number; passivePercentage: number }>;
  let refusals: Subject<UnitLockRefusal>;
  let unitLock: { editing: WritableSignal<boolean>; release: jest.Mock; noteRefused: jest.Mock };
  let workspaceService: { selectedUnit$: BehaviorSubject<number>; saveUnitData: jest.Mock; showUnitAnew: jest.Mock };
  let changed: WritableSignal<boolean>;
  let dialogClosed: Subject<boolean>;
  let dialog: { open: jest.Mock };
  let watching: Subscription;

  const turnPassive = () => activityStatus.next({ activePercentage: 0, passivePercentage: 100 });
  const turnActive = () => activityStatus.next({ activePercentage: 100, passivePercentage: 100 });

  beforeEach(() => {
    activityStatus = new Subject();
    refusals = new Subject();
    unitLock = { editing: signal(true), release: jest.fn(() => of(true)), noteRefused: jest.fn() };
    workspaceService = {
      selectedUnit$: new BehaviorSubject(7),
      saveUnitData: jest.fn(() => Promise.resolve(true)),
      showUnitAnew: jest.fn()
    };
    changed = signal(false);
    dialogClosed = new Subject();
    // as a dialog's: closed once, and done
    dialog = { open: jest.fn(() => ({ afterClosed: () => dialogClosed.pipe(take(1)) })) };
    TestBed.configureTestingModule({
      providers: [
        { provide: HeartbeatService, useValue: { activityStatus$: activityStatus } },
        { provide: WorkspaceBackendService, useValue: { lockRefusals$: refusals } },
        { provide: UnitLockService, useValue: unitLock },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: UnitStoresService, useValue: { changed } },
        { provide: MatDialog, useValue: dialog }
      ]
    });
    watching = TestBed.inject(UnitLockEndService).watch().subscribe();
  });

  afterEach(() => watching.unsubscribe());

  const dialogData = () => dialog.open.mock.calls.map(([component, config]) => {
    expect(component).toBe(UnitLockDialogComponent);
    return config.data;
  });

  describe('when the session turns passive while the open unit is edited', () => {
    it('should give the lock back, show the unit for reading and say so', () => {
      turnPassive();

      expect(workspaceService.saveUnitData).not.toHaveBeenCalled();
      expect(unitLock.release).toHaveBeenCalledWith(7);
      expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
      expect(dialogData()).toEqual([{ reason: 'expired', saved: false }]);
    });

    it('should save what is unsaved before it gives the lock back', fakeAsync(() => {
      changed.set(true);

      turnPassive();
      flushMicrotasks();

      expect(workspaceService.saveUnitData).toHaveBeenCalled();
      expect(unitLock.release).toHaveBeenCalledWith(7);
      expect(dialogData()).toEqual([{ reason: 'expired', saved: true }]);
    }));

    // a refusal for the lock shows its own dialog; any other failure is in the error box
    it('should keep the lock and the changes when saving fails', fakeAsync(() => {
      changed.set(true);
      workspaceService.saveUnitData.mockResolvedValue(false);

      turnPassive();
      flushMicrotasks();

      expect(unitLock.release).not.toHaveBeenCalled();
      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
      expect(dialog.open).not.toHaveBeenCalled();
    }));

    it('should keep editing when giving the lock back fails', () => {
      unitLock.release.mockReturnValue(of(false));

      turnPassive();

      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
      expect(dialog.open).not.toHaveBeenCalled();
    });

    it('should end the editing once for each time the session turns passive', () => {
      turnPassive();
      dialogClosed.next(true);
      turnPassive();
      turnActive();
      turnPassive();

      expect(unitLock.release).toHaveBeenCalledTimes(2);
    });
  });

  it('should leave a unit that is only read as it is when the session turns passive', () => {
    unitLock.editing.set(false);

    turnPassive();

    expect(unitLock.release).not.toHaveBeenCalled();
    expect(dialog.open).not.toHaveBeenCalled();
  });

  describe('when the server refuses a change for the lock', () => {
    it('should note the holder at once, name it, and then show the unit as it is stored', () => {
      refusals.next({ unitId: 7, lock: holder });

      expect(unitLock.noteRefused).toHaveBeenCalledWith(7, holder);
      expect(dialogData()).toEqual([{ reason: 'lost', lock: holder }]);
      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();

      dialogClosed.next(true);

      expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
    });

    it('should show one dialog for refusals that come while it is open', () => {
      refusals.next({ unitId: 7, lock: holder });
      refusals.next({ unitId: 7 });

      expect(unitLock.noteRefused).toHaveBeenCalledTimes(2);
      expect(dialog.open).toHaveBeenCalledTimes(1);
    });
  });
});
