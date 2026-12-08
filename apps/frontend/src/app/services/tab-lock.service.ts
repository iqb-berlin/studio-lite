import { Injectable, signal } from '@angular/core';

/**
 * Which units this tab edits (#2408). All tabs of a browser share one session, and with it the units the
 * server has locked for it; which tab edits which of them, the tabs tell each other through the browser's
 * own locks (Web Locks API). A tab holds the browser lock of every unit it edits, and the browser gives it
 * back when the tab is closed, reloaded or crashes.
 *
 * Browsers offer these locks only in a secure context. An installation served over plain HTTP has none:
 * there every tab gets every lock it asks for, and a tab that leaves a unit gives back its lock even while
 * another tab edits it -- as before, when that tab could no longer save either.
 */
@Injectable({
  providedIn: 'root'
})
export class TabLockService {
  // the units whose browser lock this tab holds, each with the call that gives it back
  private readonly giveBacks = new Map<number, () => void>();
  private readonly taking = new Map<number, Promise<boolean>>();
  private readonly heldState = signal<ReadonlySet<number>>(new Set());
  /** The units whose lock this tab holds. */
  readonly held = this.heldState.asReadonly();

  /** Takes the lock of the unit for this tab, unless another tab holds it. Answers whether this tab holds it. */
  take(unitId: number): Promise<boolean> {
    if (this.giveBacks.has(unitId)) return Promise.resolve(true);
    const pending = this.taking.get(unitId);
    if (pending) return pending;
    const taken = this.request(unitId)
      .finally(() => this.taking.delete(unitId));
    this.taking.set(unitId, taken);
    return taken;
  }

  /** Gives back the lock of the unit, if this tab holds it. */
  give(unitId: number): void {
    const giveBack = this.giveBacks.get(unitId);
    if (!giveBack) return;
    this.giveBacks.delete(unitId);
    this.heldState.set(new Set(this.giveBacks.keys()));
    giveBack();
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
      locks.request(TabLockService.lockName(unitId), { ifAvailable: true }, lock => (
        lock ? work().then(done => { result = done; }) : undefined
      )).then(() => answer(result), () => answer(null));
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
      locks.request(TabLockService.lockName(unitId), { ifAvailable: true }, lock => {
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

  private hold(unitId: number, giveBack: () => void): void {
    this.giveBacks.set(unitId, giveBack);
    this.heldState.set(new Set(this.giveBacks.keys()));
  }

  private static lockName(unitId: number): string {
    return `studio-lite-unit-${unitId}`;
  }

  // absent outside a secure context
  private static lockManager(): LockManager | undefined {
    return 'locks' in navigator ? navigator.locks : undefined;
  }
}
