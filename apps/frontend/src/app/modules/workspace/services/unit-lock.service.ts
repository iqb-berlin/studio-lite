import {
  computed, Injectable, linkedSignal, signal
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  forkJoin, from, Observable, of, ReplaySubject, Subject
} from 'rxjs';
import {
  finalize, map, shareReplay, skip, switchMap, tap
} from 'rxjs/operators';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { AccessLevel, UNIT_LOCKS_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { UnitLockAnswer, UnitLockRefusal, WorkspaceBackendService } from './workspace-backend.service';
import { WorkspaceService } from './workspace.service';
import { TabLockService } from '../../../services/tab-lock.service';
import {
  ReadOnlyReason, UnitLockNotice, UnitLockNoticeService
} from '../../../services/unit-lock-notice.service';
import { everyWhileVisible } from '../../../utils/while-visible.utils';

/**
 * Another tab of the browser edits another unit (#2475): its key, empty if the open workspace holds no such unit or
 * the browser does not say which unit it is.
 */
export type OtherUnitInOtherTab = { otherTabUnitKey: string };

/**
 * The answer to asking for a unit's lock: the server's, or that another tab of the browser edits the unit (#2408), or
 * another unit (#2475).
 */
export type UnitEditAnswer = UnitLockAnswer | 'other-tab' | OtherUnitInOtherTab;

/**
 * Who edits which unit of the open workspace (#87): the locks as the server last named them, and from
 * them whether this session edits the open unit.
 *
 * A unit opens for reading. Whoever may write takes the lock to edit it, and gives it back when the
 * editing ends or the unit is left. The locks are asked for when a unit is opened, when the unit list is
 * loaded and when a list to choose units from opens, and every minute while the workspace is open (#2406).
 *
 * The tabs of a browser share the session and so its locks. Of these, a tab edits only the units whose
 * browser lock it holds as well (#2408): a unit another tab edits opens for reading, and leaving it gives
 * back nothing. And a browser edits one unit at a time (#2475): while one tab edits, the others do not.
 */
@Injectable({
  providedIn: 'root'
})
export class UnitLockService {
  private readonly locksState = signal<UnitLockDto[]>([]);
  readonly locks = this.locksState.asReadonly();
  private readonly locksLoadedState = signal(false);
  /**
   * Whether the locks of the open unit are known. Until then it is not known whether the session edits
   * it -- after a reload it may -- and "Bearbeiten" is not offered yet.
   */
  readonly locksLoaded = this.locksLoadedState.asReadonly();
  private readonly unitId = toSignal(this.workspaceService.selectedUnit$, { initialValue: 0 });
  // counts the units opened and the workspaces left, so that a lock granted after its unit was left is known
  private openings = 0;
  // the unit being opened or open, 0 once the workspace is left
  private openedUnitId = 0;
  // from the opening of a unit until the workspace is left
  private readonly workspaceOpen = signal(false);
  // the unit just created, which opens for editing (#2459); 0 for none
  private editOnOpening = 0;
  // locks given back whose answer has not come yet: until it has, the server may still list them (#2385)
  private releasing: Observable<boolean>[] = [];
  private readonly lostSubject = new Subject<UnitLockRefusal>();
  /**
   * The units this tab edited and learned it no longer holds, from asking for the locks (#2417): another
   * session took the unit once this one had been inactive, or the group admin took it (#2416). Named with
   * the session that holds it now, if any does.
   */
  readonly lost$ = this.lostSubject.asObservable();

  private readonly sessionHoldsOpenUnit = computed(() => this.locks()
    .some(lock => lock.unitId === this.unitId() && lock.ownSession));

  /** Whether this tab edits the open unit: its session holds the unit's lock, and no other tab edits it. */
  readonly editing = computed(() => this.sessionHoldsOpenUnit() && this.tabLocks.held().has(this.unitId()));

  /**
   * Whether this tab edits the unit shown, and that unit is still the one open (#2385). Once another unit is
   * being opened, the one shown has been left: its changes were saved or discarded on the way out, even while
   * its lock is still being given back.
   */
  editsShownUnit(): boolean {
    return this.editing() && this.openedUnitId === this.unitId();
  }

  /** Whether another tab of this browser edits the open unit (#2408): its session holds the lock, this tab does not. */
  readonly editedInOtherTab = computed(() => this.locksLoaded() &&
    this.sessionHoldsOpenUnit() && !this.tabLocks.held().has(this.unitId()));

  /** The lock another session holds on the open unit, if any. */
  readonly heldByOther = computed(() => this.locks()
    .find(lock => lock.unitId === this.unitId() && !lock.ownSession));

  /**
   * The unit this session edits while no unit is open, named by its key: its lock outlived the unit's page -- the
   * tab that edited it was closed and the workspace entered anew, or another tab edits it. Leaving a unit for the
   * workspace without one gives its lock back; entering the workspace gives back none, and the lock ends with the
   * session's inactivity, or is given back as forgotten (#2414, #2485). Nothing while the locks are asked for:
   * until they come, they may still name the unit just left.
   */
  readonly heldWhileNoneOpen = computed<{ unitId: number; unitKey: string } | null>(() => {
    if (this.unitId() > 0 || !this.locksLoaded()) return null;
    return this.locks()
      .filter(lock => lock.ownSession)
      .map(lock => ({ unitId: lock.unitId, unitKey: this.unitKey(lock.unitId) }))
      .find(held => held.unitKey) ?? null;
  });

  /**
   * The access level the open unit is shown with: the user's own while editing, otherwise at most
   * that of a commenter -- as the editor and the schemer are told, which have no reading mode of their own.
   */
  readonly unitAccessLevel = computed(() => {
    const accessLevel = this.workspaceService.userAccessLevel();
    return this.editing() || accessLevel < AccessLevel.Commenter ? accessLevel : AccessLevel.Commenter;
  });

  /** Why the open unit is only read, while this tab does not edit it: the bar above the unit list says it. */
  readonly readOnlyReason = computed<ReadOnlyReason>(() => {
    if (this.workspaceService.userAccessLevel() < AccessLevel.Developer) return 'no-access-level';
    if (this.editedInOtherTab()) return 'other-tab';
    return 'read-only';
  });

  private readonly isGroupAdmin = toSignal(this.workspaceService.isWorkspaceGroupAdmin$, { initialValue: false });

  // what the band says of the open unit by what is known of it now; nothing until the unit list names it, which
  // may come after the locks when the workspace is entered
  private readonly noticeOfOpenUnit = computed<UnitLockNotice | null>(() => {
    const unitId = this.unitId();
    const unitKey = this.unitKey(unitId);
    if (!(unitId > 0) || !unitKey || this.editing()) return null;
    const lock = this.heldByOther();
    const held: UnitLockNotice | null = lock ? {
      unitId, unitKey, lock, opened: 'held'
    } : null;
    if (this.workspaceService.userAccessLevel() < AccessLevel.Developer) return this.isGroupAdmin() ? held : null;
    return held ?? { unitId, unitKey, opened: this.editedInOtherTab() ? 'other-tab' : 'read-only' };
  });

  // while the locks of the next unit are asked for, the unit before is still shown, but whether another tab edits
  // it is not known meanwhile: the band says what it said. Nothing once the workspace is left: no unit is open,
  // and none would take "Bearbeiten"
  private readonly shownNotice = linkedSignal<UnitLockNotice | null | undefined, UnitLockNotice | null>({
    source: () => {
      if (!this.workspaceOpen()) return null;
      return this.locksLoaded() ? this.noticeOfOpenUnit() : undefined;
    },
    computation: (notice, previous) => (notice === undefined ? previous?.value ?? null : notice)
  });

  /**
   * What the band below the header says of the open unit, while it is only read to someone who may edit it (#2467):
   * whoever may write in the workspace and does not edit it here, and a group admin without write access while
   * another session holds it -- the notes are theirs to change until then. Who may only read, the bar tells.
   */
  readonly readOnlyNotice = this.shownNotice.asReadonly();

  constructor(
    private backendService: WorkspaceBackendService,
    private workspaceService: WorkspaceService,
    private tabLocks: TabLockService,
    private notice: UnitLockNoticeService
  ) {
    // with every load of the unit list, which marks the units others edit (#2387)
    toObservable(this.workspaceService.units)
      .pipe(skip(1))
      .subscribe(() => this.refreshLocks());
    this.notice.showForOpenUnit(this.readOnlyNotice);
  }

  /**
   * Opens a unit: gives back the lock of the unit left, if this tab edited it, and asks for the locks anew.
   * A unit whose lock the session still holds opens for editing again -- after a reload of the page, or once
   * the tab that edited it is closed --, unless another tab edits it (#2408).
   *
   * The locks are asked for once every lock given back has been answered. Asked for side by side, the
   * list could still name a lock the server removes a moment later, and a unit left and opened again at
   * once would open for editing without its lock: the server refuses every change then (#2384).
   *
   * A unit just created takes its lock first, and then opens as one whose lock the session holds (#2459).
   */
  openUnit(unitId: number): Observable<void> {
    this.openings += 1;
    this.workspaceOpen.set(true);
    this.openedUnitId = unitId;
    // 0 is the workspace without a unit, which has no lock to take
    const forEditing = unitId > 0 && this.editOnOpening === unitId;
    this.editOnOpening = 0;
    this.locksLoadedState.set(false);
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    this.giveBackLeft(workspaceId, this.locksState()
      .filter(lock => lock.ownSession && lock.unitId !== unitId)
      .map(lock => lock.unitId));
    const released = this.releasing.length ? forkJoin(this.releasing) : of([]);
    return released.pipe(
      // not granted, the unit opens for reading
      switchMap(() => (forEditing ? this.acquire(unitId) : of(null))),
      switchMap(() => this.backendService.getUnitLocks(workspaceId)),
      switchMap(locks => from(this.takeTabLock(unitId, locks)).pipe(
        switchMap(taken => (taken ? this.locksUnderTabLock(workspaceId, unitId) : of(locks)))
      )),
      map(locks => {
        // not known, the unit opens for reading
        this.locksState.set(locks ?? []);
        this.locksLoadedState.set(true);
        // until now, the band says what it said of the unit before, rather than going and coming back
        this.notice.unitOpened(unitId);
      })
    );
  }

  /**
   * Opens the unit for editing if it is the next one opened: a unit just created, which no one else can edit
   * yet (#2459). The next opening forgets it, whichever unit it opens. The opening takes the lock, not the
   * creating: on the way to the new unit the workspace is built anew, and the opening gives back every other
   * lock this tab holds, as it would one taken before. Leaving the workspace keeps the unit noted, since one
   * left for good forgets it at its next opening anyway.
   */
  editWhenOpened(unitId: number): void {
    this.editOnOpening = unitId;
  }

  /**
   * Asks anew which units other sessions edit (#2387), and which other tabs of the browser do (#2408).
   * A unit this tab edits that the answer no longer names as the session's own was taken from it: this tab
   * gives it up and reports it on {@link lost$}, at once rather than when it saves (#2417).
   *
   * An answer is dropped when the locks changed while it was under way -- a unit opened, a lock taken or
   * given back --, since it may be older than they are; and when the request failed. While a lock is being
   * given back, the answer may already miss it: no unit counts as lost then, and one this tab edits stays.
   */
  refreshLocks(): void {
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    if (!(workspaceId > 0)) return;
    const asked = this.locksState();
    const opening = this.openings;
    this.backendService.getUnitLocks(workspaceId)
      .subscribe(locks => {
        if (!locks || opening !== this.openings || this.locksState() !== asked) return;
        const editedHere = asked.filter(lock => lock.ownSession && this.tabLocks.held().has(lock.unitId));
        const lost = this.releasing.length ? [] : editedHere
          .filter(own => !locks.some(lock => lock.unitId === own.unitId && lock.ownSession));
        const kept = editedHere.filter(own => !lost.includes(own));
        this.locksState.set([
          ...kept,
          ...locks.filter(lock => !kept.some(own => own.unitId === lock.unitId))
        ]);
        lost.forEach(({ unitId }) => {
          this.tabLocks.give(unitId);
          this.lostSubject.next({ unitId, lock: locks.find(lock => lock.unitId === unitId) });
        });
      });
  }

  /**
   * Asks which units other sessions edit, every minute while the workspace is open and the tab is visible
   * (#2406): the lock in the unit list comes and goes without a click. A hidden tab does not ask, and asks
   * at once when it is shown again; the locks were just asked for when the workspace opened. The question
   * runs in the background, so an open tab keeps neither its session nor its lock alive by asking.
   */
  pollLocks(): Observable<void> {
    return everyWhileVisible(UNIT_LOCKS_POLL_INTERVAL_MS).pipe(map(() => this.refreshLocks()));
  }

  /**
   * Asks for the lock of the unit: first this tab's, then the server's. Granted, it counts as held; refused
   * by the server, the holder is noted; held by another tab, or another tab edits another unit, the server is not
   * asked, and the answer names the unit that tab edits (#2408, #2475). A lock granted
   * only after the unit was left is given back at once and answered with null: held unseen, it would keep
   * everyone else from the unit for as long as this session stays active. Unless the unit is open again by
   * then: it is no longer unseen, and the unit may already show it.
   *
   * The request is subscribed here, not by the caller: a caller that goes away with the unit would
   * only cancel the waiting for the answer, not the taking of the lock on the server.
   */
  acquire(unitId: number): Observable<UnitEditAnswer> {
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    const opening = this.openings;
    const answer$ = new ReplaySubject<UnitEditAnswer>(1);
    const answer = (value: UnitEditAnswer) => {
      answer$.next(value);
      answer$.complete();
    };
    this.tabLocks.take(unitId).then(taken => {
      if (opening !== this.openings) {
        if (taken) this.tabLocks.give(unitId);
        answer(null);
      } else if (!taken) {
        this.tabLocks.unitsHeldElsewhere().then(elsewhere => {
          answer(opening === this.openings ? this.otherTabAnswer(unitId, elsewhere) : null);
        });
      } else {
        this.backendService.lockUnit(workspaceId, unitId).subscribe(serverAnswer => {
          if (opening !== this.openings) {
            if (serverAnswer?.granted && this.openedUnitId === unitId && this.tabLocks.held().has(unitId)) {
              // left and opened again meanwhile: it may have opened for editing with this very lock (#2385).
              // Without this tab's lock, it was given back on leaving, and the server's with it.
              this.replaceLock(unitId, serverAnswer.lock);
            } else if (serverAnswer?.granted) {
              this.leave(workspaceId, unitId).subscribe();
            } else {
              this.tabLocks.give(unitId);
            }
            answer(null);
          } else {
            if (serverAnswer) this.replaceLock(unitId, serverAnswer.lock);
            if (!serverAnswer?.granted) this.tabLocks.give(unitId);
            answer(serverAnswer);
          }
        });
      }
    });
    return answer$.asObservable();
  }

  /** The key of a unit of the open workspace, as the unit list names it; empty for a unit it does not hold. */
  unitKey(unitId: number): string {
    return Object.values(this.workspaceService.units()).flat().find(unit => unit.id === unitId)?.key ?? '';
  }

  /**
   * Which unit another tab edits, as the browser names the units other tabs hold (#2475): this one, or another,
   * named by its key if the open workspace holds it.
   */
  private otherTabAnswer(unitId: number, elsewhere: number[]): UnitEditAnswer {
    if (elsewhere.includes(unitId)) return 'other-tab';
    return { otherTabUnitKey: elsewhere.map(other => this.unitKey(other)).find(key => key) ?? '' };
  }

  /**
   * Says in the band below the header that a change made in the open unit is not saved, and why: the unit is only
   * read (#2443). The editor and the schemer report it, which take no change of a unit only read. It takes the place
   * of the band that says the unit is only read (#2467). A band that says the unit's editing was taken from this tab
   * stays: it says as much, and that the work before is lost too (#2417).
   */
  showReadOnlyChange(): void {
    const unitId = this.unitId();
    const shown = this.notice.notice();
    if (shown && !shown.readOnly && !shown.opened && shown.unitId === unitId) return;
    this.notice.show({ unitId, unitKey: this.unitKey(unitId), readOnly: this.readOnlyReason() });
  }

  /** Gives back the lock of the unit, if this tab edits it. */
  release(unitId: number): Observable<boolean> {
    if (!this.locksState().some(lock => lock.unitId === unitId && lock.ownSession) ||
      !this.tabLocks.held().has(unitId)) return of(true);
    return this.giveBack(this.workspaceService.selectedWorkspaceId, unitId).pipe(
      tap(released => {
        if (!released) return;
        this.replaceLock(unitId, undefined);
        this.tabLocks.give(unitId);
      })
    );
  }

  /**
   * Notes that the server refused a change of the unit for its lock (#2386): this session holds it no
   * longer, and the session named holds it now, if any does.
   */
  noteRefused(unitId: number, holder: UnitLockDto | undefined): void {
    this.replaceLock(unitId, holder);
    this.tabLocks.give(unitId);
  }

  /**
   * Leaves the workspace: gives back the locks this tab edits in it, and those no tab edits any longer,
   * and forgets the others.
   */
  leaveWorkspace(): void {
    this.openings += 1;
    this.openedUnitId = 0;
    this.workspaceOpen.set(false);
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    this.giveBackLeft(workspaceId, this.locksState()
      .filter(lock => lock.ownSession)
      .map(lock => lock.unitId));
    this.locksState.set([]);
    this.locksLoadedState.set(false);
  }

  /**
   * Gives back the locks of the units left, but not those another tab edits (#2408): given back, its
   * changes could no longer be saved. Those whose tab is gone -- closed, or crashed -- go as well.
   *
   * Noted as underway at once, before the browser has said which tabs edit what: a unit left and opened
   * again at once would otherwise ask for the locks before its own was given back (#2385).
   */
  private giveBackLeft(workspaceId: number, unitIds: number[]): void {
    if (!unitIds.length) return;
    this.underway(from(this.tabLocks.heldElsewhere(unitIds)).pipe(
      switchMap(editedElsewhere => {
        const left = unitIds.filter(unitId => !editedElsewhere.has(unitId));
        return left.length ? forkJoin(left.map(unitId => this.leave(workspaceId, unitId))) : of([]);
      }),
      map(() => true)
    ));
  }

  /**
   * Takes this tab's lock of the unit opened if the session holds its lock: it was edited before the page
   * was reloaded, or in a tab closed since. If another tab holds it, the unit opens for reading (#2408).
   */
  private takeTabLock(unitId: number, locks: UnitLockDto[] | null): Promise<boolean> {
    if (!locks?.some(lock => lock.unitId === unitId && lock.ownSession)) return Promise.resolve(false);
    return this.tabLocks.take(unitId).then(taken => {
      if (!taken || this.openedUnitId === unitId) return taken;
      // another unit was opened meanwhile
      this.tabLocks.give(unitId);
      return false;
    });
  }

  /**
   * The locks asked for again once this tab holds the unit's browser lock. Until it did, another tab may have given
   * back the session's lock as forgotten, under that very browser lock (#2414): the answer before would name a lock
   * that is gone. Without it now, or with the unit left before the answer came, this tab gives its lock back, and the
   * unit opens for reading.
   */
  private locksUnderTabLock(workspaceId: number, unitId: number): Observable<UnitLockDto[] | null> {
    let held = false;
    return this.backendService.getUnitLocks(workspaceId).pipe(
      tap(locks => {
        held = !!locks?.some(lock => lock.unitId === unitId && lock.ownSession);
      }),
      finalize(() => {
        if (!held || this.openedUnitId !== unitId) this.tabLocks.give(unitId);
      })
    );
  }

  /**
   * Gives back the lock of a unit left, and this tab's lock once the server has answered: until then, another
   * tab could take the unit and lose it at once.
   */
  private leave(workspaceId: number, unitId: number): Observable<boolean> {
    return this.giveBack(workspaceId, unitId)
      .pipe(finalize(() => this.tabLocks.give(unitId)));
  }

  /** Gives the lock back on the server, whether or not anyone waits for the answer. */
  private giveBack(workspaceId: number, unitId: number): Observable<boolean> {
    return this.underway(this.backendService.unlockUnit(workspaceId, unitId));
  }

  /** Runs a giving back, whether or not anyone waits for its answer, and notes it as underway until it has come. */
  private underway(givingBack: Observable<boolean>): Observable<boolean> {
    const answer$: Observable<boolean> = givingBack.pipe(
      finalize(() => {
        this.releasing = this.releasing.filter(other => other !== answer$);
      }),
      shareReplay(1)
    );
    this.releasing = [...this.releasing, answer$];
    answer$.subscribe();
    return answer$;
  }

  private replaceLock(unitId: number, lock: UnitLockDto | undefined): void {
    this.locksState.update(locks => [
      ...locks.filter(other => other.unitId !== unitId),
      ...(lock ? [lock] : [])
    ]);
  }
}
