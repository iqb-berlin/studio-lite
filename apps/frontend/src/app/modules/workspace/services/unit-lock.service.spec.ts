import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { UnitLockService } from './unit-lock.service';
import { WorkspaceBackendService } from './workspace-backend.service';
import { WorkspaceService } from './workspace.service';

const lock = (unitId: number, ownSession: boolean): UnitLockDto => ({
  unitId, userName: ownSession ? 'me' : 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession
});

describe('UnitLockService', () => {
  let service: UnitLockService;
  let backend: DeepMocked<WorkspaceBackendService>;
  let selectedUnit$: BehaviorSubject<number>;
  let userAccessLevel: WritableSignal<AccessLevel>;
  let units: WritableSignal<object>;

  beforeEach(() => {
    backend = createMock<WorkspaceBackendService>();
    backend.unlockUnit.mockReturnValue(of(true));
    selectedUnit$ = new BehaviorSubject(7);
    userAccessLevel = signal(AccessLevel.Maintainer);
    units = signal({});
    const workspaceService = {
      selectedWorkspaceId: 4, selectedUnit$, userAccessLevel, units
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: WorkspaceBackendService, useValue: backend },
        { provide: WorkspaceService, useValue: workspaceService }
      ]
    });
    service = TestBed.inject(UnitLockService);
    TestBed.tick();
  });

  const loadUnitList = () => {
    units.set({});
    TestBed.tick();
  };

  const open = (unitId: number, locks: UnitLockDto[]) => {
    backend.getUnitLocks.mockReturnValue(of(locks));
    selectedUnit$.next(unitId);
    service.openUnit(unitId).subscribe();
  };

  it('should edit the open unit only while this session holds its lock', () => {
    open(7, [lock(7, false), lock(8, true)]);

    expect(service.editing()).toBe(false);
    expect(service.heldByOther()).toEqual(lock(7, false));

    open(8, [lock(7, false), lock(8, true)]);

    expect(service.editing()).toBe(true);
    expect(service.heldByOther()).toBeUndefined();
  });

  // The editor and the schemer have no reading mode of their own (#87).
  it('should show a unit only read with at most the access level of a commenter', () => {
    open(7, []);
    expect(service.unitAccessLevel()).toBe(AccessLevel.Commenter);

    open(7, [lock(7, true)]);
    expect(service.unitAccessLevel()).toBe(AccessLevel.Maintainer);

    userAccessLevel.set(AccessLevel.Guest);
    open(7, []);
    expect(service.unitAccessLevel()).toBe(AccessLevel.Guest);
  });

  it('should know whether the open unit is edited only once its locks have come', () => {
    const locks = new Subject<UnitLockDto[]>();
    backend.getUnitLocks.mockReturnValue(locks);

    service.openUnit(7).subscribe();

    expect(service.locksLoaded()).toBe(false);
    locks.next([lock(7, true)]);
    expect(service.locksLoaded()).toBe(true);
  });

  // #2385: asked for side by side, the list named the lock the server removed a moment later
  it('should give back the lock of the unit left, and ask for the locks only once that is answered', () => {
    open(7, [lock(7, true)]);
    const released = new Subject<boolean>();
    backend.unlockUnit.mockReturnValue(released);
    backend.getUnitLocks.mockClear();

    open(8, []);

    expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
    expect(backend.getUnitLocks).not.toHaveBeenCalled();
    expect(service.locksLoaded()).toBe(false);
    released.next(true);
    released.complete();
    expect(backend.getUnitLocks).toHaveBeenCalledTimes(1);
    expect(service.locksLoaded()).toBe(true);
  });

  // #2385: the workspace left and opened again at once, at the unit that was edited
  it('should ask for the locks only once the locks given back on leaving the workspace are answered', () => {
    open(7, [lock(7, true)]);
    const released = new Subject<boolean>();
    backend.unlockUnit.mockReturnValue(released);
    service.leaveWorkspace();
    backend.getUnitLocks.mockClear();

    open(7, []);

    expect(backend.getUnitLocks).not.toHaveBeenCalled();
    released.next(true);
    released.complete();
    expect(backend.getUnitLocks).toHaveBeenCalledTimes(1);
    expect(service.editing()).toBe(false);
  });

  it('should count a lock as held once it is granted, and name the holder when it is refused', () => {
    open(7, []);
    backend.lockUnit.mockReturnValue(of({ granted: true, lock: lock(7, true) }));

    service.acquire(7).subscribe();

    expect(service.editing()).toBe(true);

    open(8, []);
    backend.lockUnit.mockReturnValue(of({ granted: false, lock: lock(8, false) }));

    service.acquire(8).subscribe();

    expect(service.editing()).toBe(false);
    expect(service.heldByOther()?.userName).toBe('kim');
  });

  it('should give back at once a lock granted after its unit was left', () => {
    open(7, []);
    const granted = new Subject<{ granted: boolean; lock: UnitLockDto }>();
    backend.lockUnit.mockReturnValue(granted);
    const answers: unknown[] = [];
    service.acquire(7).subscribe(answer => answers.push(answer));

    open(8, []);
    granted.next({ granted: true, lock: lock(7, true) });

    expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
    expect(service.locks()).toEqual([]);
    expect(answers).toEqual([null]);
  });

  it('should give back only a lock this session holds', () => {
    open(7, [lock(7, false)]);

    service.release(7).subscribe();

    expect(backend.unlockUnit).not.toHaveBeenCalled();

    open(7, [lock(7, true)]);
    service.release(7).subscribe();

    expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
    expect(service.editing()).toBe(false);
  });

  it('should give back the own lock when the workspace is left', () => {
    open(7, [lock(7, true), lock(8, false)]);

    service.leaveWorkspace();

    expect(backend.unlockUnit).toHaveBeenCalledTimes(1);
    expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
    expect(service.locks()).toEqual([]);
  });

  // #2387: the unit list marks the units others edit
  it('should ask which units others edit with every load of the unit list, and keep its own lock', () => {
    open(7, [lock(7, true), lock(8, false)]);
    backend.getUnitLocks.mockReturnValue(of([lock(7, false), lock(9, false)]));

    loadUnitList();

    expect(service.locks()).toEqual([lock(7, true), lock(9, false)]);
    expect(service.editing()).toBe(true);
  });

  it('should drop the answer when a unit was opened while it was under way, or when it failed', () => {
    open(7, []);
    const answer = new Subject<UnitLockDto[]>();
    backend.getUnitLocks.mockReturnValue(answer);
    loadUnitList();

    open(8, [lock(8, true)]);
    answer.next([lock(9, false)]);

    expect(service.locks()).toEqual([lock(8, true)]);

    backend.getUnitLocks.mockReturnValue(of(null));
    loadUnitList();

    expect(service.locks()).toEqual([lock(8, true)]);
  });
});
