import { TabLockService } from './tab-lock.service';

/** The browser's locks, which all tabs of the browser share (#2408). */
class FakeLockManager {
  private readonly held = new Set<string>();
  queryFails = false;
  requestFails = false;

  request(name: string, options: LockOptions, callback: (lock: Lock | null) => unknown): Promise<unknown> {
    if (this.requestFails) return Promise.reject(new DOMException('denied', 'SecurityError'));
    if (this.held.has(name)) return Promise.resolve(callback(null));
    this.held.add(name);
    return Promise.resolve(callback({ name, mode: 'exclusive' }))
      .finally(() => this.held.delete(name));
  }

  query(): Promise<LockManagerSnapshot> {
    if (this.queryFails) return Promise.reject(new Error('no answer'));
    return Promise.resolve({ held: [...this.held].map(name => ({ name, mode: 'exclusive', clientId: '' })) });
  }
}

describe('TabLockService', () => {
  let browser: FakeLockManager;
  // two tabs of one browser
  let tab: TabLockService;
  let otherTab: TabLockService;

  beforeEach(() => {
    browser = new FakeLockManager();
    Object.defineProperty(navigator, 'locks', { value: browser, configurable: true });
    tab = new TabLockService();
    otherTab = new TabLockService();
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks');
  });

  it('should take the lock of a unit only while no other tab holds it', async () => {
    expect(await otherTab.take(7)).toBe(true);

    expect(await tab.take(7)).toBe(false);
    expect(tab.held().has(7)).toBe(false);

    otherTab.give(7);
    await Promise.resolve();

    expect(await tab.take(7)).toBe(true);
    expect(tab.held().has(7)).toBe(true);
  });

  it('should take a lock asked for twice at once only once, and answer both', async () => {
    expect(await Promise.all([tab.take(7), tab.take(7)])).toEqual([true, true]);
  });

  it('should name the units other tabs hold, not its own', async () => {
    await otherTab.take(9);
    await tab.take(7);

    expect(await tab.heldElsewhere([7, 8, 9])).toEqual(new Set([9]));
  });

  // given back by mistake, the unit could not be saved in the tab that edits it
  it('should name every unit not its own as held elsewhere when the browser cannot tell', async () => {
    await tab.take(7);
    browser.queryFails = true;

    expect(await tab.heldElsewhere([7, 8])).toEqual(new Set([8]));
  });

  it('should take a lock the browser refuses to give, as without the browser\'s locks', async () => {
    browser.requestFails = true;

    expect(await tab.take(7)).toBe(true);
    expect(tab.held().has(7)).toBe(true);
  });

  // served over plain HTTP, the browser has no locks: the tabs edit side by side, as before
  it('should take every lock, and name no unit as held elsewhere, without the browser\'s locks', async () => {
    Reflect.deleteProperty(navigator, 'locks');

    expect(await otherTab.take(7)).toBe(true);
    expect(await tab.take(7)).toBe(true);
    expect(await tab.heldElsewhere([7])).toEqual(new Set());
  });
});
