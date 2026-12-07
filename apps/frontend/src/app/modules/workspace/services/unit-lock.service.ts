import { computed, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  defer, EMPTY, forkJoin, fromEvent, Observable, of, ReplaySubject, timer
} from 'rxjs';
import {
  distinctUntilChanged, finalize, map, shareReplay, skip, startWith, switchMap, tap
} from 'rxjs/operators';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { AccessLevel, UNIT_LOCKS_POLL_INTERVAL_MS } from '@studio-lite/shared-code';
import { UnitLockAnswer, WorkspaceBackendService } from './workspace-backend.service';
import { WorkspaceService } from './workspace.service';

/**
 * Who edits which unit of the open workspace (#87): the locks as the server last named them, and from
 * them whether this session edits the open unit.
 *
 * A unit opens for reading. Whoever may write takes the lock to edit it, and gives it back when the
 * editing ends or the unit is left. The locks are asked for when a unit is opened, when the unit list is
 * loaded and when a list to choose units from opens, and every minute while the workspace is open (#2406).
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
  // locks given back whose answer has not come yet: until it has, the server may still list them (#2385)
  private releasing: Observable<boolean>[] = [];

  /** Whether this session holds the lock of the open unit, and so may change it. */
  readonly editing = computed(() => this.locks()
    .some(lock => lock.unitId === this.unitId() && lock.ownSession));

  /** The lock another session holds on the open unit, if any. */
  readonly heldByOther = computed(() => this.locks()
    .find(lock => lock.unitId === this.unitId() && !lock.ownSession));

  /**
   * The access level the open unit is shown with: the user's own while editing, otherwise at most
   * that of a commenter -- as the editor and the schemer are told, which have no reading mode of their own.
   */
  readonly unitAccessLevel = computed(() => {
    const accessLevel = this.workspaceService.userAccessLevel();
    return this.editing() || accessLevel < AccessLevel.Commenter ? accessLevel : AccessLevel.Commenter;
  });

  constructor(
    private backendService: WorkspaceBackendService,
    private workspaceService: WorkspaceService
  ) {
    // with every load of the unit list, which marks the units others edit (#2387)
    toObservable(this.workspaceService.units)
      .pipe(skip(1))
      .subscribe(() => this.refreshLocks());
  }

  /**
   * Opens a unit: gives back the lock of the unit left, if this session held it, and asks for the
   * locks anew. A unit whose lock the session still holds -- after a reload of the page -- opens for
   * editing again.
   *
   * The locks are asked for once every lock given back has been answered. Asked for side by side, the
   * list could still name a lock the server removes a moment later, and a unit left and opened again at
   * once would open for editing without its lock: the server refuses every change then (#2384).
   */
  openUnit(unitId: number): Observable<void> {
    this.openings += 1;
    this.locksLoadedState.set(false);
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    const left = this.locksState().find(lock => lock.ownSession && lock.unitId !== unitId);
    if (left) this.giveBack(workspaceId, left.unitId);
    const released = this.releasing.length ? forkJoin(this.releasing) : of([]);
    return released.pipe(
      switchMap(() => this.backendService.getUnitLocks(workspaceId)),
      map(locks => {
        // not known, the unit opens for reading
        this.locksState.set(locks ?? []);
        this.locksLoadedState.set(true);
      })
    );
  }

  /**
   * Asks anew which units other sessions edit (#2387). Whether this session edits a unit stays as taking,
   * giving back and opening have set it: a unit taken from it shows when it saves (#2386).
   *
   * An answer is dropped when the locks changed while it was under way -- a unit opened, a lock taken or
   * given back --, since it may be older than they are; and when the request failed. A lock of this session
   * it names is not taken from it, so a lock given back that it still names does no harm.
   */
  refreshLocks(): void {
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    if (!(workspaceId > 0)) return;
    const asked = this.locksState();
    const opening = this.openings;
    this.backendService.getUnitLocks(workspaceId)
      .subscribe(locks => {
        if (!locks || opening !== this.openings || this.locksState() !== asked) return;
        const own = asked.filter(lock => lock.ownSession);
        this.locksState.set([
          ...own,
          ...locks.filter(lock => !lock.ownSession && !own.some(ownLock => ownLock.unitId === lock.unitId))
        ]);
      });
  }

  /**
   * Asks which units other sessions edit, every minute while the workspace is open and the tab is visible
   * (#2406): the lock in the unit list comes and goes without a click. A hidden tab does not ask, and asks
   * at once when it is shown again; the locks were just asked for when the workspace opened. The question
   * runs in the background, so an open tab keeps neither its session nor its lock alive by asking.
   */
  pollLocks(): Observable<void> {
    return defer(() => fromEvent(document, 'visibilitychange').pipe(
      map(() => document.visibilityState === 'visible'),
      startWith(document.visibilityState === 'visible'),
      distinctUntilChanged(),
      switchMap((visible, index) => {
        if (!visible) return EMPTY;
        return timer(index === 0 ? UNIT_LOCKS_POLL_INTERVAL_MS : 0, UNIT_LOCKS_POLL_INTERVAL_MS);
      }),
      map(() => this.refreshLocks())
    ));
  }

  /**
   * Asks for the lock of the unit. Granted, it counts as held; refused, the holder is noted. A lock
   * granted only after the unit was left is given back at once and answered with null: held unseen,
   * it would keep everyone else from the unit for as long as this session stays active.
   *
   * The request is subscribed here, not by the caller: a caller that goes away with the unit would
   * only cancel the waiting for the answer, not the taking of the lock on the server.
   */
  acquire(unitId: number): Observable<UnitLockAnswer> {
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    const opening = this.openings;
    const answer$ = new ReplaySubject<UnitLockAnswer>(1);
    this.backendService.lockUnit(workspaceId, unitId).subscribe(answer => {
      if (opening !== this.openings) {
        if (answer?.granted) this.giveBack(workspaceId, unitId);
        answer$.next(null);
      } else {
        if (answer) this.replaceLock(unitId, answer.lock);
        answer$.next(answer);
      }
      answer$.complete();
    });
    return answer$.asObservable();
  }

  /** Gives back the lock of the unit, if this session holds it. */
  release(unitId: number): Observable<boolean> {
    if (!this.locksState().some(lock => lock.unitId === unitId && lock.ownSession)) return of(true);
    return this.giveBack(this.workspaceService.selectedWorkspaceId, unitId).pipe(
      tap(released => {
        if (released) this.replaceLock(unitId, undefined);
      })
    );
  }

  /**
   * Notes that the server refused a change of the unit for its lock (#2386): this session holds it no
   * longer, and the session named holds it now, if any does.
   */
  noteRefused(unitId: number, holder: UnitLockDto | undefined): void {
    this.replaceLock(unitId, holder);
  }

  /** Leaves the workspace: gives back the lock this session holds in it and forgets the others. */
  leaveWorkspace(): void {
    this.openings += 1;
    const workspaceId = this.workspaceService.selectedWorkspaceId;
    this.locksState()
      .filter(lock => lock.ownSession)
      .forEach(lock => this.giveBack(workspaceId, lock.unitId));
    this.locksState.set([]);
    this.locksLoadedState.set(false);
  }

  /**
   * Gives the lock back on the server, whether or not anyone waits for the answer, and notes it as
   * underway until the answer has come.
   */
  private giveBack(workspaceId: number, unitId: number): Observable<boolean> {
    const answer$: Observable<boolean> = this.backendService.unlockUnit(workspaceId, unitId).pipe(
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
