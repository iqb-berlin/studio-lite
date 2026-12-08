import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { delay, of, Subject } from 'rxjs';
import { UNIT_LOCKS_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { ForgottenUnitLocksService } from './forgotten-unit-locks.service';
import { AppService } from './app.service';
import { BackendService } from './backend.service';
import { TabLockService } from './tab-lock.service';

// A tab closed while it edits, or one whose giving back failed, leaves a lock that would count for as long
// as the session is active elsewhere in the studio (#2414).
describe('ForgottenUnitLocksService', () => {
  let appService: { authData: { userId: number }, authDataChanged: Subject<unknown> };
  let backend: { getOwnUnitLocks: jest.Mock, releaseOwnUnitLock: jest.Mock };
  let tabLocks: { held: WritableSignal<ReadonlySet<number>>, heldElsewhere: jest.Mock, whileUnheld: jest.Mock };
  let canTellTabsApart: jest.SpyInstance;
  let visibility: DocumentVisibilityState;

  const showTab = (state: DocumentVisibilityState) => {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const watch = () => TestBed.inject(ForgottenUnitLocksService).watch().subscribe();
  const nextMinute = () => tick(UNIT_LOCKS_POLL_INTERVAL_MS);

  beforeEach(() => {
    appService = { authData: { userId: 1 }, authDataChanged: new Subject() };
    backend = {
      getOwnUnitLocks: jest.fn(() => of([7])),
      releaseOwnUnitLock: jest.fn(() => of(true))
    };
    tabLocks = {
      held: signal(new Set()),
      heldElsewhere: jest.fn(() => Promise.resolve(new Set())),
      whileUnheld: jest.fn((unitId: number, work: () => Promise<unknown>) => work())
    };
    canTellTabsApart = jest.spyOn(TabLockService, 'canTellTabsApart').mockReturnValue(true);
    visibility = 'visible';
    jest.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    TestBed.configureTestingModule({
      providers: [
        { provide: AppService, useValue: appService },
        { provide: BackendService, useValue: backend },
        { provide: TabLockService, useValue: tabLocks }
      ]
    });
  });

  afterEach(() => jest.restoreAllMocks());

  // A tab that is reloaded takes its locks again within that minute. The answer to the first asking may come
  // later than the one to the second: the second finding gives the lock back all the same (#2414).
  it('should give back a lock no tab held at two askings in a row, not when it is first found', fakeAsync(() => {
    backend.getOwnUnitLocks.mockReturnValueOnce(of([7]).pipe(delay(200)));
    const watching = watch();
    tick(200);
    expect(backend.getOwnUnitLocks).toHaveBeenCalledTimes(1);
    expect(backend.releaseOwnUnitLock).not.toHaveBeenCalled();

    tick(UNIT_LOCKS_POLL_INTERVAL_MS - 200);
    expect(backend.releaseOwnUnitLock).toHaveBeenCalledWith(7);
    watching.unsubscribe();
  }));

  // Found under the login before, a lock of the next one would be given back at its first finding (#2414)
  it('should count the findings anew once the login changes', fakeAsync(() => {
    const watching = watch();
    tick();
    appService.authDataChanged.next({ userId: 1 });

    nextMinute();
    expect(backend.releaseOwnUnitLock).not.toHaveBeenCalled();

    nextMinute();
    expect(backend.releaseOwnUnitLock).toHaveBeenCalledWith(7);
    watching.unsubscribe();
  }));

  it('should keep the locks this tab or another one holds', fakeAsync(() => {
    backend.getOwnUnitLocks.mockReturnValue(of([7, 8]));
    tabLocks.held.set(new Set([7]));
    tabLocks.heldElsewhere.mockImplementation((unitIds: number[]) => Promise.resolve(
      new Set(unitIds.filter(unitId => unitId === 8))
    ));

    const watching = watch();
    tick();
    nextMinute();

    expect(backend.releaseOwnUnitLock).not.toHaveBeenCalled();
    watching.unsubscribe();
  }));

  it('should count the minute anew for a lock a tab has held meanwhile', fakeAsync(() => {
    const watching = watch();
    tick();
    tabLocks.heldElsewhere.mockResolvedValueOnce(new Set([7]));
    nextMinute();
    nextMinute();
    expect(backend.releaseOwnUnitLock).not.toHaveBeenCalled();

    nextMinute();
    expect(backend.releaseOwnUnitLock).toHaveBeenCalledWith(7);
    watching.unsubscribe();
  }));

  // a tab that opened the unit for editing at that moment holds its browser lock
  it('should not give back a lock a tab takes while it is being given back', fakeAsync(() => {
    tabLocks.whileUnheld.mockResolvedValue(null);

    const watching = watch();
    tick();
    nextMinute();

    expect(tabLocks.whileUnheld).toHaveBeenCalledWith(7, expect.any(Function));
    expect(backend.releaseOwnUnitLock).not.toHaveBeenCalled();
    watching.unsubscribe();
  }));

  it('should try again a minute later when giving back fails', fakeAsync(() => {
    backend.releaseOwnUnitLock.mockReturnValueOnce(of(false));

    const watching = watch();
    tick();
    nextMinute();
    nextMinute();

    expect(backend.releaseOwnUnitLock).toHaveBeenCalledTimes(2);
    watching.unsubscribe();
  }));

  // without the browser's locks no tab can tell whether another one edits the unit
  it('should give back nothing without the browser\'s locks, without a login, or without an answer', fakeAsync(() => {
    canTellTabsApart.mockReturnValue(false);
    let watching = watch();
    tick();
    nextMinute();
    expect(backend.getOwnUnitLocks).not.toHaveBeenCalled();
    watching.unsubscribe();

    canTellTabsApart.mockReturnValue(true);
    appService.authData = { userId: 0 };
    watching = watch();
    tick();
    nextMinute();
    expect(backend.getOwnUnitLocks).not.toHaveBeenCalled();
    watching.unsubscribe();

    appService.authData = { userId: 1 };
    backend.getOwnUnitLocks.mockReturnValue(of(null));
    watching = watch();
    tick();
    nextMinute();
    expect(backend.getOwnUnitLocks).toHaveBeenCalledTimes(2);
    expect(backend.releaseOwnUnitLock).not.toHaveBeenCalled();
    watching.unsubscribe();
  }));

  it('should not ask while the tab is hidden, and ask at once when it is shown again', fakeAsync(() => {
    const watching = watch();
    tick();
    showTab('hidden');
    nextMinute();
    expect(backend.getOwnUnitLocks).toHaveBeenCalledTimes(1);

    showTab('visible');
    tick();
    expect(backend.getOwnUnitLocks).toHaveBeenCalledTimes(2);
    expect(backend.releaseOwnUnitLock).toHaveBeenCalledWith(7);
    watching.unsubscribe();
  }));
});
