import { TabLockService } from './tab-lock.service';

/** The browser's locks, which all tabs of the browser share (#2408). */
class FakeLockManager {
  private readonly held = new Set<string>();
  queryFails = false;
  requestFails = false;
  // as a browser may: lets go of a lock only in a later task, and only then answers the request
  slowRelease = false;

  request(name: string, options: LockOptions, callback: (lock: Lock | null) => unknown): Promise<unknown> {
    if (this.requestFails) return Promise.reject(new DOMException('denied', 'SecurityError'));
    if (this.held.has(name)) return Promise.resolve(callback(null));
    this.held.add(name);
    const result = Promise.resolve(callback({ name, mode: 'exclusive' }));
    if (!this.slowRelease) return result.finally(() => this.held.delete(name));
    return result.then(value => new Promise(released => {
      setTimeout(() => {
        this.held.delete(name);
        released(value);
      });
    }));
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
    await tab.take(7);
    // another tab holds a unit while it gives back a lock no tab holds (#2414)
    let finish = (): void => {};
    const working = otherTab.whileUnheld(9, () => new Promise<void>(done => { finish = done; }));

    expect(await tab.heldElsewhere([7, 8, 9])).toEqual(new Set([9]));
    expect(await tab.unitsHeldElsewhere()).toEqual([9]);
    finish();
    await working;
  });

  // a browser edits one unit at a time, as it has one session
  it('should take no unit while another tab edits one, and take it once that tab is done (#2475)', async () => {
    expect(await otherTab.take(7)).toBe(true);

    expect(await tab.take(8)).toBe(false);
    expect(tab.held().has(8)).toBe(false);

    otherTab.give(7);
    await Promise.resolve();

    expect(await tab.take(8)).toBe(true);
  });

  // a unit just created is taken while the one left is still being given back (#2459)
  it('should take another unit while it edits one itself (#2475)', async () => {
    await tab.take(7);

    expect(await tab.take(8)).toBe(true);
  });

  // the browser lets go of a lock only after a while
  it('should take another unit right after giving back the last one (#2475)', async () => {
    await tab.take(7);

    tab.give(7);

    expect(await tab.take(8)).toBe(true);
  });

  it('should take a unit again right after giving it back while it edits another one (#2475)', async () => {
    browser.slowRelease = true;
    await tab.take(7);
    await tab.take(8);

    tab.give(7);

    expect(await tab.take(7)).toBe(true);
  });

  // a lock it holds only to give back the unit's on the server is no editing (#2414)
  it('should not name a unit as held elsewhere that it holds itself only to give it back (#2475)', async () => {
    let finish = (): void => {};
    const working = tab.whileUnheld(9, () => new Promise<void>(done => { finish = done; }));
    await Promise.resolve();

    expect(await tab.unitsHeldElsewhere()).toEqual([]);
    finish();
    await working;
  });

  it('should leave the editing to other tabs when it did not get the unit it asked for (#2475)', async () => {
    let finish = (): void => {};
    const working = otherTab.whileUnheld(7, () => new Promise<void>(done => { finish = done; }));

    expect(await tab.take(7)).toBe(false);
    await Promise.resolve();

    expect(await otherTab.take(8)).toBe(true);
    finish();
    await working;
  });

  // given back by mistake, the unit could not be saved in the tab that edits it
  it('should name every unit not its own as held elsewhere when the browser cannot tell', async () => {
    await tab.take(7);
    browser.queryFails = true;

    expect(await tab.heldElsewhere([7, 8])).toEqual(new Set([8]));
    expect(await tab.unitsHeldElsewhere()).toEqual([]);
  });

  it('should take a lock the browser refuses to give, as without the browser\'s locks', async () => {
    browser.requestFails = true;

    expect(await tab.take(7)).toBe(true);
    expect(tab.held().has(7)).toBe(true);
  });

  // Without them a lock no tab seems to hold may well be edited in one, and is not to be given back (#2414).
  it('should tell whether the browser offers its locks', () => {
    expect(TabLockService.canTellTabsApart()).toBe(true);
    Reflect.deleteProperty(navigator, 'locks');
    expect(TabLockService.canTellTabsApart()).toBe(false);
  });

  // A lock no tab holds is given back under the browser's lock: a tab opening the unit at that moment
  // would otherwise confirm the lock on the server just before it is gone (#2414).
  describe('work on a unit no tab holds', () => {
    it('should hold the unit for the work, so that no tab takes it meanwhile', async () => {
      let finish = (): void => {};
      const working = tab.whileUnheld(7, () => new Promise<string>(done => { finish = () => done('given back'); }));

      expect(await otherTab.take(7)).toBe(false);
      finish();
      expect(await working).toBe('given back');
      expect(await otherTab.take(7)).toBe(true);
    });

    it('should not do the work while a tab holds the unit, nor without the browser\'s locks', async () => {
      const work = jest.fn(() => Promise.resolve('given back'));
      await otherTab.take(7);

      expect(await tab.whileUnheld(7, work)).toBeNull();
      Reflect.deleteProperty(navigator, 'locks');
      expect(await tab.whileUnheld(8, work)).toBeNull();
      expect(work).not.toHaveBeenCalled();
    });
  });

  // served over plain HTTP, the browser has no locks: the tabs edit side by side, as before
  it('should take every lock, and name no unit as held elsewhere, without the browser\'s locks', async () => {
    Reflect.deleteProperty(navigator, 'locks');

    expect(await otherTab.take(7)).toBe(true);
    expect(await tab.take(7)).toBe(true);
    expect(await tab.heldElsewhere([7])).toEqual(new Set());
  });
});
