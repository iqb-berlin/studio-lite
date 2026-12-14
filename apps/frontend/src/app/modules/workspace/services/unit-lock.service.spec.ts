import { signal, WritableSignal } from '@angular/core';
import {
  fakeAsync, flushMicrotasks, TestBed, tick
} from '@angular/core/testing';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { AccessLevel, UNIT_LOCKS_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { UnitLockService } from './unit-lock.service';
import { UnitLockRefusal, WorkspaceBackendService } from './workspace-backend.service';
import { WorkspaceService } from './workspace.service';
import { TabLockService } from '../../../services/tab-lock.service';
import { UnitLockNoticeService } from '../../../services/unit-lock-notice.service';

/**
 * The browser lock of this tab, and the units other tabs of the browser edit (#2408); with `editingElsewhere`, another
 * tab edits, and this one takes no unit (#2475).
 */
class FakeTabLocks {
  private readonly heldState = signal<ReadonlySet<number>>(new Set());
  readonly held = this.heldState.asReadonly();
  readonly otherTabs = new Set<number>();
  editingElsewhere = false;

  take(unitId: number): Promise<boolean> {
    if (this.otherTabs.has(unitId) || this.editingElsewhere) return Promise.resolve(false);
    this.heldState.update(units => new Set([...units, unitId]));
    return Promise.resolve(true);
  }

  give(unitId: number): void {
    this.heldState.update(units => new Set([...units].filter(other => other !== unitId)));
  }

  heldElsewhere(unitIds: number[]): Promise<ReadonlySet<number>> {
    return Promise.resolve(new Set(unitIds.filter(unitId => this.otherTabs.has(unitId))));
  }

  unitsHeldElsewhere(): Promise<number[]> {
    return Promise.resolve([...this.otherTabs]);
  }
}

const lock = (unitId: number, ownSession: boolean): UnitLockDto => ({
  unitId,
  userId: ownSession ? 1 : 2,
  userName: ownSession ? 'me' : 'kim',
  acquiredAt: new Date('2026-12-07T11:00:00Z'),
  ownSession
});

describe('UnitLockService', () => {
  let service: UnitLockService;
  let backend: DeepMocked<WorkspaceBackendService>;
  let selectedUnit$: BehaviorSubject<number>;
  let userAccessLevel: WritableSignal<AccessLevel>;
  let units: WritableSignal<object>;
  let groupAdmin$: BehaviorSubject<boolean>;
  let tabLocks: FakeTabLocks;

  beforeEach(() => {
    tabLocks = new FakeTabLocks();
    backend = createMock<WorkspaceBackendService>();
    backend.unlockUnit.mockReturnValue(of(true));
    selectedUnit$ = new BehaviorSubject(7);
    userAccessLevel = signal(AccessLevel.Maintainer);
    units = signal({});
    groupAdmin$ = new BehaviorSubject(false);
    const workspaceService = {
      selectedWorkspaceId: 4, selectedUnit$, userAccessLevel, units, isWorkspaceGroupAdmin$: groupAdmin$
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: WorkspaceBackendService, useValue: backend },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: TabLockService, useValue: tabLocks }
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
    flushMicrotasks();
  };

  it('should edit the open unit only while this session holds its lock', fakeAsync(() => {
    open(7, [lock(7, false), lock(8, true)]);

    expect(service.editing()).toBe(false);
    expect(service.heldByOther()).toEqual(lock(7, false));

    open(8, [lock(7, false), lock(8, true)]);

    expect(service.editing()).toBe(true);
    expect(service.heldByOther()).toBeUndefined();
  }));

  // The editor and the schemer have no reading mode of their own (#87).
  it('should show a unit only read with at most the access level of a commenter', fakeAsync(() => {
    open(7, []);
    expect(service.unitAccessLevel()).toBe(AccessLevel.Commenter);

    open(7, [lock(7, true)]);
    expect(service.unitAccessLevel()).toBe(AccessLevel.Maintainer);

    userAccessLevel.set(AccessLevel.Guest);
    open(7, []);
    expect(service.unitAccessLevel()).toBe(AccessLevel.Guest);
  }));

  it('should know whether the open unit is edited only once its locks have come', fakeAsync(() => {
    const locks = new Subject<UnitLockDto[]>();
    // the session's lock is asked for again once this tab holds the unit's browser lock
    const again = new Subject<UnitLockDto[]>();
    backend.getUnitLocks.mockReturnValueOnce(locks).mockReturnValueOnce(again);

    service.openUnit(7).subscribe();
    flushMicrotasks();

    expect(service.locksLoaded()).toBe(false);
    locks.next([lock(7, true)]);
    flushMicrotasks();
    expect(service.locksLoaded()).toBe(false);
    again.next([lock(7, true)]);
    flushMicrotasks();
    expect(service.locksLoaded()).toBe(true);
    expect(service.editing()).toBe(true);
  }));

  // #2385: asked for side by side, the list named the lock the server removed a moment later
  it('should give back the lock of the unit left, and ask for the locks only once that is answered',
    fakeAsync(() => {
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
      flushMicrotasks();
      expect(backend.getUnitLocks).toHaveBeenCalledTimes(1);
      expect(service.locksLoaded()).toBe(true);
    }));

  // #2385: the workspace left and opened again at once, at the unit that was edited
  it('should ask for the locks only once the locks given back on leaving the workspace are answered',
    fakeAsync(() => {
      open(7, [lock(7, true)]);
      const released = new Subject<boolean>();
      backend.unlockUnit.mockReturnValue(released);
      service.leaveWorkspace();
      backend.getUnitLocks.mockClear();

      open(7, []);

      expect(backend.getUnitLocks).not.toHaveBeenCalled();
      released.next(true);
      released.complete();
      flushMicrotasks();
      expect(backend.getUnitLocks).toHaveBeenCalledTimes(1);
      expect(service.editing()).toBe(false);
    }));

  it('should count a lock as held once it is granted, and name the holder when it is refused', fakeAsync(() => {
    open(7, []);
    backend.lockUnit.mockReturnValue(of({ granted: true, lock: lock(7, true) }));

    service.acquire(7).subscribe();
    flushMicrotasks();

    expect(service.editing()).toBe(true);

    open(8, []);
    backend.lockUnit.mockReturnValue(of({ granted: false, lock: lock(8, false) }));

    service.acquire(8).subscribe();
    flushMicrotasks();

    expect(service.editing()).toBe(false);
    expect(service.heldByOther()?.userName).toBe('kim');
    expect(tabLocks.held().has(8)).toBe(false);
  }));

  it('should give back at once a lock granted after its unit was left', fakeAsync(() => {
    open(7, []);
    const granted = new Subject<{ granted: boolean; lock: UnitLockDto }>();
    backend.lockUnit.mockReturnValue(granted);
    const answers: unknown[] = [];
    service.acquire(7).subscribe(answer => answers.push(answer));
    flushMicrotasks();

    open(8, []);
    granted.next({ granted: true, lock: lock(7, true) });

    expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
    expect(service.locks()).toEqual([]);
    expect(answers).toEqual([null]);
    expect(tabLocks.held().has(7)).toBe(false);
  }));

  // #2385: given back, the unit open again would show as edited in another tab, and its changes go unasked
  it('should keep a lock granted late when its unit was left and opened again meanwhile', fakeAsync(() => {
    open(7, []);
    const granted = new Subject<{ granted: boolean; lock: UnitLockDto }>();
    backend.lockUnit.mockReturnValue(granted);
    const answers: unknown[] = [];
    service.acquire(7).subscribe(answer => answers.push(answer));
    flushMicrotasks();

    open(8, []);
    // the server has taken the lock, it has not answered yet
    open(7, [lock(7, true)]);
    granted.next({ granted: true, lock: lock(7, true) });

    expect(backend.unlockUnit).not.toHaveBeenCalled();
    expect(service.editing()).toBe(true);
    expect(service.editedInOtherTab()).toBe(false);
    expect(answers).toEqual([null]);
  }));

  // #2385: given back on leaving, the lock is no longer the session's, whatever the late answer says; taken for
  // its own, the unit open again would show as edited in another tab
  it('should not count a lock granted late as held once it was given back on leaving', fakeAsync(() => {
    open(7, []);
    const granted = new Subject<{ granted: boolean; lock: UnitLockDto }>();
    backend.lockUnit.mockReturnValue(granted);
    service.acquire(7).subscribe();
    flushMicrotasks();
    // the server names the lock before it has answered
    backend.getUnitLocks.mockReturnValue(of([lock(7, true)]));
    service.refreshLocks();

    open(8, []);
    open(7, []);
    granted.next({ granted: true, lock: lock(7, true) });
    flushMicrotasks();

    expect(service.editing()).toBe(false);
    expect(service.editedInOtherTab()).toBe(false);
  }));

  // #2385: changes discarded on leaving it would be offered for saving again
  it('should not count the unit shown as edited once the next one is being opened', fakeAsync(() => {
    open(7, []);
    backend.lockUnit.mockReturnValue(of({ granted: true, lock: lock(7, true) }));
    service.acquire(7).subscribe();
    flushMicrotasks();
    expect(service.editsShownUnit()).toBe(true);

    backend.unlockUnit.mockReturnValue(new Subject<boolean>());
    backend.getUnitLocks.mockReturnValue(of([]));
    // the unit shown changes only once the lock of the one left is given back
    service.openUnit(8).subscribe();
    flushMicrotasks();

    expect(service.editing()).toBe(true);
    expect(service.editsShownUnit()).toBe(false);
  }));

  it('should give back only a lock this session holds', fakeAsync(() => {
    open(7, [lock(7, false)]);

    service.release(7).subscribe();

    expect(backend.unlockUnit).not.toHaveBeenCalled();

    open(7, [lock(7, true)]);
    service.release(7).subscribe();

    expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
    expect(service.editing()).toBe(false);
  }));

  it('should give back the own lock when the workspace is left', fakeAsync(() => {
    open(7, [lock(7, true), lock(8, false)]);

    service.leaveWorkspace();
    flushMicrotasks();

    expect(backend.unlockUnit).toHaveBeenCalledTimes(1);
    expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
    expect(service.locks()).toEqual([]);
  }));

  describe('when a unit was just created (#2459)', () => {
    // the server names the lock once it was taken
    beforeEach(() => {
      let taken = false;
      backend.lockUnit.mockImplementation(() => {
        taken = true;
        return of({ granted: true, lock: lock(9, true) });
      });
      backend.getUnitLocks.mockImplementation(() => of(taken ? [lock(9, true)] : []));
    });

    const openUnit = (unitId: number) => {
      selectedUnit$.next(unitId);
      service.openUnit(unitId).subscribe();
      flushMicrotasks();
    };

    // Created from an open unit, the workspace is built anew on the way to the new one, and is left in between.
    it('should take its lock when it opens, and edit it, though the workspace was left in between', fakeAsync(() => {
      service.editWhenOpened(9);
      service.leaveWorkspace();

      openUnit(9);

      expect(backend.lockUnit).toHaveBeenCalledWith(4, 9);
      expect(service.editing()).toBe(true);
    }));

    it('should take no lock when another unit opens first, and none when it opens after that', fakeAsync(() => {
      service.editWhenOpened(9);

      openUnit(8);
      openUnit(9);

      expect(backend.lockUnit).not.toHaveBeenCalled();
      expect(service.editing()).toBe(false);
    }));

    // with none created, the workspace opened without a unit asked for the lock of unit 0, and showed its 404
    it('should take no lock when the workspace opens without a unit', fakeAsync(() => {
      openUnit(0);

      expect(backend.lockUnit).not.toHaveBeenCalled();
    }));
  });

  // #2387: the unit list marks the units others edit
  it('should ask which units others edit with every load of the unit list, and keep its own lock',
    fakeAsync(() => {
      open(7, [lock(7, true), lock(8, false)]);
      backend.getUnitLocks.mockReturnValue(of([lock(7, true), lock(9, false)]));

      loadUnitList();

      expect(service.locks()).toEqual([lock(7, true), lock(9, false)]);
      expect(service.editing()).toBe(true);
    }));

  // It used to learn so only when it saved, and what it had changed was lost by then (#2417).
  describe('when the unit this tab edits was taken from it', () => {
    let lost: UnitLockRefusal[];

    beforeEach(() => {
      lost = [];
      service.lost$.subscribe(loss => lost.push(loss));
    });

    it('should give it up and name the session that edits it now', fakeAsync(() => {
      open(7, [lock(7, true)]);
      backend.getUnitLocks.mockReturnValue(of([lock(7, false)]));

      loadUnitList();

      expect(service.editing()).toBe(false);
      expect(service.heldByOther()).toEqual(lock(7, false));
      expect(tabLocks.held().has(7)).toBe(false);
      expect(lost).toEqual([{ unitId: 7, lock: lock(7, false) }]);
    }));

    it('should give it up, naming none, when no session holds it any longer', fakeAsync(() => {
      open(7, [lock(7, true)]);
      backend.getUnitLocks.mockReturnValue(of([]));

      loadUnitList();

      expect(service.editing()).toBe(false);
      expect(lost).toEqual([{ unitId: 7, lock: undefined }]);
    }));

    it('should not count a lock as taken while it is being given back', fakeAsync(() => {
      open(7, [lock(7, true)]);
      const unlocked = new Subject<boolean>();
      backend.unlockUnit.mockReturnValue(unlocked);
      service.release(7).subscribe();
      backend.getUnitLocks.mockReturnValue(of([]));

      loadUnitList();

      expect(service.editing()).toBe(true);
      unlocked.next(true);
      unlocked.complete();
      expect(service.editing()).toBe(false);
      expect(lost).toEqual([]);
    }));

    it('should not count a lock as taken from an answer older than the unit opened', fakeAsync(() => {
      open(7, [lock(7, true)]);
      const answer = new Subject<UnitLockDto[]>();
      backend.getUnitLocks.mockReturnValue(answer);
      loadUnitList();

      open(7, [lock(7, true)]);
      answer.next([]);

      expect(service.editing()).toBe(true);
      expect(lost).toEqual([]);
    }));
  });

  it('should drop the answer when a unit was opened while it was under way, or when it failed', fakeAsync(() => {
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
  }));

  // #2408: the tabs of a browser share the session and its locks
  describe('in a browser with several tabs', () => {
    it('should open a unit another tab edits for reading, and for editing once that tab is gone', fakeAsync(() => {
      tabLocks.otherTabs.add(7);

      open(7, [lock(7, true)]);

      expect(service.editing()).toBe(false);
      expect(service.editedInOtherTab()).toBe(true);
      expect(service.unitAccessLevel()).toBe(AccessLevel.Commenter);

      tabLocks.otherTabs.clear();
      open(7, [lock(7, true)]);

      expect(service.editing()).toBe(true);
      expect(service.editedInOtherTab()).toBe(false);
    }));

    it('should give back, on leaving, the locks this tab edits and those no tab edits, not another tab\'s',
      fakeAsync(() => {
        tabLocks.otherTabs.add(9);
        open(7, [lock(7, true), lock(9, true), lock(10, true)]);

        open(8, []);

        expect(backend.unlockUnit.mock.calls).toEqual([[4, 7], [4, 10]]);
        expect(tabLocks.held().has(7)).toBe(false);

        backend.unlockUnit.mockClear();
        open(8, [lock(9, true)]);
        service.leaveWorkspace();
        flushMicrotasks();

        expect(backend.unlockUnit).not.toHaveBeenCalled();
      }));

    // #2385: the browser says only after a while which of the units left another tab edits
    it('should ask for the locks only once the units left are given back, however late the browser answers',
      fakeAsync(() => {
        open(7, [lock(7, true)]);
        let answerBrowser: (units: ReadonlySet<number>) => void = () => {};
        jest.spyOn(tabLocks, 'heldElsewhere').mockReturnValueOnce(new Promise(resolve => {
          answerBrowser = resolve;
        }));
        service.leaveWorkspace();
        backend.getUnitLocks.mockClear();

        open(7, []);

        expect(backend.getUnitLocks).not.toHaveBeenCalled();
        answerBrowser(new Set());
        flushMicrotasks();
        expect(backend.unlockUnit).toHaveBeenCalledWith(4, 7);
        expect(backend.getUnitLocks).toHaveBeenCalledTimes(1);
        expect(service.editing()).toBe(false);
      }));

    it('should give back a tab\'s lock taken only after another unit was opened', fakeAsync(() => {
      const take = tabLocks.take.bind(tabLocks);
      let grant: () => void = () => {};
      jest.spyOn(tabLocks, 'take').mockImplementationOnce(unitId => new Promise(resolve => {
        grant = () => resolve(take(unitId));
      }));
      open(7, [lock(7, true)]);
      open(8, []);

      grant();
      flushMicrotasks();

      expect(tabLocks.held().has(7)).toBe(false);
    }));

    // Another tab gives back a lock of the session that no tab holds, under the unit's browser lock (#2414). Given
    // back between the answer and this tab's lock, the unit opened for editing without the server's lock.
    it('should open a unit for reading whose lock was given back while this tab took its own', fakeAsync(() => {
      backend.getUnitLocks.mockReturnValueOnce(of([lock(7, true)])).mockReturnValueOnce(of([]));

      service.openUnit(7).subscribe();
      flushMicrotasks();

      expect(service.editing()).toBe(false);
      expect(tabLocks.held().has(7)).toBe(false);
    }));

    it('should not keep the tab\'s lock of a unit left while its locks are asked for again', fakeAsync(() => {
      backend.getUnitLocks.mockReturnValueOnce(of([lock(7, true)])).mockReturnValueOnce(new Subject());
      const opening = service.openUnit(7).subscribe();
      flushMicrotasks();

      // as the units area leaves a unit for the next
      opening.unsubscribe();
      open(8, []);

      expect(tabLocks.held().has(7)).toBe(false);
    }));

    it('should learn with each asking which units other tabs edit', fakeAsync(() => {
      tabLocks.otherTabs.add(7);
      open(7, [lock(7, true)]);
      backend.getUnitLocks.mockReturnValue(of([]));

      loadUnitList();

      expect(service.editedInOtherTab()).toBe(false);

      backend.getUnitLocks.mockReturnValue(of([lock(7, true)]));
      loadUnitList();

      expect(service.editedInOtherTab()).toBe(true);
    }));

    it('should not ask the server for a unit another tab edits', fakeAsync(() => {
      tabLocks.otherTabs.add(7);
      open(7, []);
      const answers: unknown[] = [];

      service.acquire(7).subscribe(answer => answers.push(answer));
      flushMicrotasks();

      expect(answers).toEqual(['other-tab']);
      expect(backend.lockUnit).not.toHaveBeenCalled();
    }));

    // a browser edits one unit at a time
    it('should not ask the server while another tab edits another unit, and name that one (#2475)', fakeAsync(() => {
      units.set({ '': [{ id: 7, key: 'M7' }, { id: 9, key: 'M9' }] });
      tabLocks.otherTabs.add(9);
      tabLocks.editingElsewhere = true;
      open(7, []);
      const answers: unknown[] = [];

      service.acquire(7).subscribe(answer => answers.push(answer));
      flushMicrotasks();

      expect(answers).toEqual([{ otherTabUnitKey: 'M9' }]);
      expect(backend.lockUnit).not.toHaveBeenCalled();
    }));

    // the unit of another workspace has no key here
    it('should name no unit when the one another tab edits is not in the workspace (#2475)', fakeAsync(() => {
      tabLocks.otherTabs.add(9);
      tabLocks.editingElsewhere = true;
      open(7, []);
      const answers: unknown[] = [];

      service.acquire(7).subscribe(answer => answers.push(answer));
      flushMicrotasks();

      expect(answers).toEqual([{ otherTabUnitKey: '' }]);
    }));

    // until the server has answered, another tab taking the unit would lose it at once
    it('should give back the tab\'s lock once the server has given back the unit\'s', fakeAsync(() => {
      open(7, [lock(7, true)]);
      const released = new Subject<boolean>();
      backend.unlockUnit.mockReturnValue(released);

      service.release(7).subscribe();

      expect(tabLocks.held().has(7)).toBe(true);
      released.next(true);
      released.complete();
      expect(tabLocks.held().has(7)).toBe(false);
    }));

    it('should give back the tab\'s lock of a unit taken by another session', fakeAsync(() => {
      open(7, [lock(7, true)]);

      service.noteRefused(7, lock(7, false));

      expect(tabLocks.held().has(7)).toBe(false);
    }));

    it('should not give back a lock another tab edits when asked to end the editing', fakeAsync(() => {
      tabLocks.otherTabs.add(7);
      open(7, [lock(7, true)]);

      service.release(7).subscribe();

      expect(backend.unlockUnit).not.toHaveBeenCalled();
    }));
  });

  // #2406: the lock in the unit list comes and goes without a click. When a hidden tab asks is everyWhileVisible's.
  describe('while the workspace is open', () => {
    beforeEach(() => {
      jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    });

    afterEach(() => jest.restoreAllMocks());

    it('should ask which units others edit every minute, not at once', fakeAsync(() => {
      open(7, [lock(7, true)]);
      backend.getUnitLocks.mockReturnValue(of([lock(7, true), lock(8, false)]));
      backend.getUnitLocks.mockClear();
      const polling = service.pollLocks().subscribe();

      tick(UNIT_LOCKS_POLL_INTERVAL_MS - 1);
      expect(backend.getUnitLocks).not.toHaveBeenCalled();
      tick(1);
      expect(service.locks()).toEqual([lock(7, true), lock(8, false)]);
      tick(UNIT_LOCKS_POLL_INTERVAL_MS);
      expect(backend.getUnitLocks).toHaveBeenCalledTimes(2);

      polling.unsubscribe();
      tick(UNIT_LOCKS_POLL_INTERVAL_MS);
      expect(backend.getUnitLocks).toHaveBeenCalledTimes(2);
    }));
  });

  // The bar above the unit list and the band below the header say why a unit is only read (#2443)
  describe('why the open unit is only read', () => {
    it.each([
      [AccessLevel.Commenter, true, 'no-access-level'],
      [AccessLevel.Developer, true, 'other-tab'],
      [AccessLevel.Developer, false, 'read-only']
    ])('should say for access level %s, the unit edited in another tab %s: %s',
      (level, inOtherTab, reason) => fakeAsync(() => {
        userAccessLevel.set(level);
        if (inOtherTab) tabLocks.otherTabs.add(7);

        open(7, inOtherTab ? [lock(7, true)] : []);

        expect(service.readOnlyReason()).toBe(reason);
      })());

    // in place of the band that says the unit is only read (#2467)
    it('should name the open unit and why it is only read in the band, when a change made in it is not saved',
      fakeAsync(() => {
        const notice = TestBed.inject(UnitLockNoticeService);
        open(7, []);
        units.set({ '': [{ id: 6, key: 'M6' }], 'Block 1': [{ id: 7, key: 'M7' }] });
        expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'read-only' });

        service.showReadOnlyChange();

        expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', readOnly: 'read-only' });
      }));

    // after a loss, the editor started anew for reading takes input still: the band of the loss stays (#2417)
    it('should leave the band that says the editing of the open unit was taken, and only of that one',
      fakeAsync(() => {
        const notice = TestBed.inject(UnitLockNoticeService);
        open(7, []);
        units.set({ '': [{ id: 6, key: 'M6' }], 'Block 1': [{ id: 7, key: 'M7' }] });
        notice.show({ unitId: 6, unitKey: 'M6' });

        service.showReadOnlyChange();

        expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', readOnly: 'read-only' });

        notice.show({ unitId: 7, unitKey: 'M7' });
        service.showReadOnlyChange();

        expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7' });
      }));
  });

  // In the workspace without a unit open, the bar above the unit list names the unit whose lock outlived its page
  // (#2485)
  describe('the unit the session edits while no unit is open', () => {
    beforeEach(() => {
      units.set({ '': [{ id: 7, key: 'M7' }, { id: 8, key: 'M8' }] });
    });

    it('should name the unit the session holds, by its key', fakeAsync(() => {
      open(0, [lock(8, false), lock(7, true)]);

      expect(service.heldWhileNoneOpen()).toEqual({ unitId: 7, unitKey: 'M7' });
    }));

    it('should name no unit another session holds', fakeAsync(() => {
      open(0, [lock(8, false)]);

      expect(service.heldWhileNoneOpen()).toBeNull();
    }));

    it('should name no unit while one is open', fakeAsync(() => {
      open(8, [lock(7, true)]);

      expect(service.heldWhileNoneOpen()).toBeNull();
    }));

    it('should name no unit while the locks are asked for, which may still name the unit just left', fakeAsync(() => {
      open(7, [lock(7, true)]);
      backend.unlockUnit.mockReturnValue(new Subject<boolean>());

      selectedUnit$.next(0);
      service.openUnit(0).subscribe();
      flushMicrotasks();

      expect(service.heldWhileNoneOpen()).toBeNull();
    }));
  });

  // On every page of a unit only read to someone who may edit it, the band below the header says so: the pages the
  // studio builds take no input then, and neither does a module that keeps to its reading mode (#2467)
  describe('what the band says of the unit opened', () => {
    let notice: UnitLockNoticeService;

    beforeEach(() => {
      notice = TestBed.inject(UnitLockNoticeService);
      units.set({ '': [{ id: 7, key: 'M7' }, { id: 8, key: 'M8' }] });
    });

    it.each<[string, AccessLevel, boolean, UnitLockDto[], object | null]>([
      ['no one edits it', AccessLevel.Developer, false, [], { opened: 'read-only' }],
      ['another session edits it', AccessLevel.Developer, false, [lock(7, false)],
        { opened: 'held', lock: lock(7, false) }],
      ['this tab edits it', AccessLevel.Developer, false, [lock(7, true)], null],
      ['only read is allowed', AccessLevel.Commenter, false, [lock(7, false)], null],
      // the notes are a group admin's to change, until another session holds the unit
      ['a group admin without write access may change the notes', AccessLevel.Commenter, true, [], null],
      ['another session keeps a group admin without write access from the notes', AccessLevel.Commenter, true,
        [lock(7, false)], { opened: 'held', lock: lock(7, false) }]
    ])('should say, when %s, what it says', (_, level, isGroupAdmin, locks, said) => fakeAsync(() => {
      userAccessLevel.set(level);
      groupAdmin$.next(isGroupAdmin);

      open(7, locks);

      expect(notice.notice()).toEqual(said && { unitId: 7, unitKey: 'M7', ...said });
    })());

    it('should say that another tab of the browser edits the unit', fakeAsync(() => {
      tabLocks.otherTabs.add(7);

      open(7, [lock(7, true)]);

      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'other-tab' });
    }));

    // after a reload, this tab may edit the unit: until its locks are known, it is not known that it is only read
    it('should say nothing of the first unit opened until its locks have come', fakeAsync(() => {
      const locks = new Subject<UnitLockDto[]>();
      backend.getUnitLocks.mockReturnValue(locks);

      service.openUnit(7).subscribe();
      flushMicrotasks();
      expect(notice.notice()).toBeNull();

      locks.next([]);
      flushMicrotasks();
      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'read-only' });
    }));

    // the band does not go and come back while the next unit is opened, which would move the page twice
    it('should say what it said of the unit before while the next one is being opened', fakeAsync(() => {
      open(7, [lock(8, false)]);
      // as the shell reads it
      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'read-only' });
      const locks = new Subject<UnitLockDto[]>();
      backend.getUnitLocks.mockReturnValue(locks);

      service.openUnit(8).subscribe(() => selectedUnit$.next(8));
      flushMicrotasks();
      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'read-only' });

      locks.next([lock(8, false)]);
      flushMicrotasks();
      expect(notice.notice()).toEqual({
        unitId: 8, unitKey: 'M8', opened: 'held', lock: lock(8, false)
      });
    }));

    // a unit another tab edits is not known as such while the next unit's locks are asked for
    it('should say what it said of a unit another tab edits while the next one is being opened', fakeAsync(() => {
      tabLocks.otherTabs.add(7);
      open(7, [lock(7, true)]);
      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'other-tab' });
      const locks = new Subject<UnitLockDto[]>();
      backend.getUnitLocks.mockReturnValue(locks);

      service.openUnit(8).subscribe(() => selectedUnit$.next(8));
      flushMicrotasks();

      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'other-tab' });
    }));

    // the unit list may come after the locks when the workspace is entered
    it('should say nothing of the unit opened until the unit list names it', fakeAsync(() => {
      units.set({});
      open(7, []);
      expect(notice.notice()).toBeNull();

      units.set({ '': [{ id: 7, key: 'M7' }] });

      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'read-only' });
    }));

    it('should say nothing once the workspace is left', fakeAsync(() => {
      open(7, []);
      // as the shell reads it
      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', opened: 'read-only' });

      service.leaveWorkspace();

      expect(notice.notice()).toBeNull();
    }));

    // the band of a change stays in all of the studio, but no unit is open to edit there
    it('should offer no editing once the workspace is left', fakeAsync(() => {
      open(7, []);
      service.showReadOnlyChange();
      expect(notice.editOffered()).toBe(true);

      service.leaveWorkspace();

      expect(notice.notice()).toEqual({ unitId: 7, unitKey: 'M7', readOnly: 'read-only' });
      expect(notice.editOffered()).toBe(false);
    }));
  });
});
