import { Injectable, signal } from '@angular/core';

/**
 * Which units this tab edits (#2408). All tabs of a browser share one session, and with it the units the
 * server has locked for it; which tab edits which of them, the tabs tell each other through the browser's
 * own locks (Web Locks API). A tab holds the browser lock of every unit it edits, and the browser gives it
 * back when the tab is closed, reloaded or crashes.
 *
 * A browser edits one unit at a time, as it has one session (#2475): a tab that edits holds the browser's lock
 * of editing as well, and while it does, no other tab takes a unit. A private window has a storage of its own,
 * and so a session and browser locks of its own: it counts as a browser of its own.
 *
 * Browsers offer these locks only in a secure context. An installation served over plain HTTP has none:
 * there every tab gets every lock it asks for, and a tab that leaves a unit gives back its lock even while
 * another tab edits it -- as before, when that tab could no longer save either.
 */
@Injectable({
  providedIn: 'root'
})
export class TabLockService {
  private static readonly unitLockPrefix = 'studio-lite-unit-';
  private static readonly editingLockName = 'studio-lite-editing';
  // the units whose browser lock this tab holds, each with the call that gives it back
  private readonly giveBacks = new Map<number, () => void>();
  private readonly taking = new Map<number, Promise<boolean>>();
  // the call that gives back the lock of editing, while this tab holds it
  private editingGiveBack: (() => void) | null = null;
  private takingEditing: Promise<boolean> | null = null;
  // for each name, settles once the browser has let go of the lock this tab asked for last under it
  private readonly released = new Map<string, Promise<unknown>>();
  // the units whose lock this tab holds only to give back a lock no tab holds (#2414): no tab edits them
  private readonly unheld = new Set<number>();
  private readonly heldState = signal<ReadonlySet<number>>(new Set());
  /** The units whose lock this tab holds. */
  readonly held = this.heldState.asReadonly();

  /**
   * Takes the lock of the unit for this tab, unless another tab holds it or edits another unit (#2475). Answers
   * whether this tab holds it.
   */
  take(unitId: number): Promise<boolean> {
    if (this.giveBacks.has(unitId)) return Promise.resolve(true);
    const pending = this.taking.get(unitId);
    if (pending) return pending;
    const taken = this.takeEditing()
      .then(editing => (editing ? this.request(unitId) : false))
      .finally(() => {
        this.taking.delete(unitId);
        this.giveEditingIfUnused();
      });
    this.taking.set(unitId, taken);
    return taken;
  }

  /** Gives back the lock of the unit, if this tab holds it, and that of editing with the last one (#2475). */
  give(unitId: number): void {
    const giveBack = this.giveBacks.get(unitId);
    if (!giveBack) return;
    this.giveBacks.delete(unitId);
    this.heldState.set(new Set(this.giveBacks.keys()));
    giveBack();
    this.giveEditingIfUnused();
  }

  /**
   * The units other tabs of the browser hold the lock of (#2475): the unit another tab edits, to be named when this
   * one cannot edit. None if the browser does not say, or has no locks.
   */
  unitsHeldElsewhere(): Promise<number[]> {
    const locks = TabLockService.lockManager();
    if (!locks) return Promise.resolve([]);
    return locks.query()
      .then(snapshot => (snapshot.held ?? [])
        .map(lock => TabLockService.unitOfLockName(lock.name))
        .filter(unitId => unitId > 0 && !this.giveBacks.has(unitId) && !this.unheld.has(unitId)))
      .catch(() => []);
  }

  /** Whether the browser offers its locks here, so that a tab can tell which units the others edit. */
  static canTellTabsApart(): boolean {
    return !!TabLockService.lockManager();
  }

  /**
   * Runs the work while holding the lock of the unit, if no tab holds it, and answers with what the work
   * answers; with null, without running it, if a tab holds it or the browser has no locks. Meant for giving
   * back a lock that no tab holds (#2414): a tab that opens the unit meanwhile is told that another tab
   * edits it, and does not take the lock on the server just before it is given back.
   */
  whileUnheld<T>(unitId: number, work: () => Promise<T>): Promise<T | null> {
    const locks = TabLockService.lockManager();
    if (!locks || this.giveBacks.has(unitId)) return Promise.resolve(null);
    return new Promise<T | null>(answer => {
      let result: T | null = null;
      // the browser holds the lock until the work is done, and the answer comes once it is given back
      locks.request(TabLockService.lockName(unitId), { ifAvailable: true }, lock => {
        if (!lock) return undefined;
        this.unheld.add(unitId);
        return work()
          .then(done => { result = done; })
          .finally(() => this.unheld.delete(unitId));
      }).then(() => answer(result), () => answer(null));
    });
  }

  /**
   * Which of the units another tab holds. If the browser's answer fails, all of them: a lock given back by
   * mistake would keep the tab that edits the unit from saving it, while one kept by mistake is only
   * given back later. Without the browser's locks, none: no tab can tell what another edits, and one kept
   * for an unknown tab would stay until the session ends.
   */
  heldElsewhere(unitIds: number[]): Promise<ReadonlySet<number>> {
    const others = unitIds.filter(unitId => !this.giveBacks.has(unitId));
    const locks = TabLockService.lockManager();
    if (!locks || !others.length) return Promise.resolve(new Set());
    return locks.query()
      .then(snapshot => {
        const names = new Set((snapshot.held ?? []).map(lock => lock.name));
        return new Set(others.filter(unitId => names.has(TabLockService.lockName(unitId))));
      })
      .catch(() => new Set(others));
  }

  private request(unitId: number): Promise<boolean> {
    const locks = TabLockService.lockManager();
    if (!locks) {
      this.hold(unitId, () => {});
      return Promise.resolve(true);
    }
    return new Promise<boolean>(answer => {
      this.requestOnceReleased(locks, TabLockService.lockName(unitId), lock => {
        if (!lock) {
          answer(false);
          return undefined;
        }
        // the browser holds the lock until this promise is resolved
        return new Promise<void>(giveBack => {
          this.hold(unitId, giveBack);
          answer(true);
        });
      }).catch(() => {
        // refused for this page, the locks cannot tell the tabs apart: as without them
        this.hold(unitId, () => {});
        answer(true);
      });
    });
  }

  /**
   * Takes the browser's lock of editing for this tab, unless another tab holds it: that one edits a unit (#2475).
   * Without the browser's locks, or refused them for this page, every tab edits, as before.
   */
  private takeEditing(): Promise<boolean> {
    if (this.editingGiveBack) return Promise.resolve(true);
    if (this.takingEditing) return this.takingEditing;
    const locks = TabLockService.lockManager();
    if (!locks) return Promise.resolve(true);
    this.takingEditing = new Promise<boolean>(answer => {
      this.requestOnceReleased(locks, TabLockService.editingLockName, lock => {
        if (!lock) {
          answer(false);
          return undefined;
        }
        // the browser holds the lock until this promise is resolved
        return new Promise<void>(giveBack => {
          this.editingGiveBack = giveBack;
          answer(true);
        });
      }).catch(() => answer(true));
    }).finally(() => {
      this.takingEditing = null;
    });
    return this.takingEditing;
  }

  /**
   * Asks for the lock, if available, once the browser has let go of the one this tab asked for last under its name:
   * given back just now, the browser may still hold it, and asked for before, it would seem another tab's (#2475).
   */
  private requestOnceReleased(
    locks: LockManager,
    name: string,
    callback: (lock: Lock | null) => Promise<void> | undefined
  ): Promise<unknown> {
    const asked = (this.released.get(name) ?? Promise.resolve())
      .then(() => locks.request(name, { ifAvailable: true }, callback));
    const settled = asked.catch(() => undefined).finally(() => {
      if (this.released.get(name) === settled) this.released.delete(name);
    });
    this.released.set(name, settled);
    return asked;
  }

  // the lock of editing goes with the last unit this tab gives back, or did not get
  private giveEditingIfUnused(): void {
    if (!this.editingGiveBack || this.giveBacks.size || this.taking.size) return;
    const giveBack = this.editingGiveBack;
    this.editingGiveBack = null;
    giveBack();
  }

  private hold(unitId: number, giveBack: () => void): void {
    this.giveBacks.set(unitId, giveBack);
    this.heldState.set(new Set(this.giveBacks.keys()));
  }

  private static lockName(unitId: number): string {
    return `${TabLockService.unitLockPrefix}${unitId}`;
  }

  // the unit a lock of the browser is named for; 0 for another lock
  private static unitOfLockName(name: string | undefined): number {
    if (!name?.startsWith(TabLockService.unitLockPrefix)) return 0;
    return Number(name.slice(TabLockService.unitLockPrefix.length)) || 0;
  }

  // absent outside a secure context
  private static lockManager(): LockManager | undefined {
    return 'locks' in navigator ? navigator.locks : undefined;
  }
}
