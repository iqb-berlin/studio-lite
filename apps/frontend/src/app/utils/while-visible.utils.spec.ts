import { fakeAsync, tick } from '@angular/core/testing';
import { everyWhileVisible } from './while-visible.utils';

describe('everyWhileVisible (#2448)', () => {
  const INTERVAL = 60 * 1000;
  let visibility: DocumentVisibilityState;
  let count: number;

  const show = (state: DocumentVisibilityState) => {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const subscribe = () => everyWhileVisible(INTERVAL).subscribe(() => {
    count += 1;
  });

  beforeEach(() => {
    visibility = 'visible';
    count = 0;
    jest.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  });

  afterEach(() => jest.restoreAllMocks());

  it('should emit every interval, the first time an interval after it is subscribed to', fakeAsync(() => {
    const ticks = subscribe();

    tick(INTERVAL - 1);
    expect(count).toBe(0);
    tick(1);
    expect(count).toBe(1);
    tick(INTERVAL);
    expect(count).toBe(2);

    ticks.unsubscribe();
    tick(INTERVAL);
    expect(count).toBe(2);
  }));

  it('should not emit while the page is hidden, and emit at once when it is shown again', fakeAsync(() => {
    const ticks = subscribe();

    show('hidden');
    tick(2 * INTERVAL);
    expect(count).toBe(0);

    show('visible');
    tick();
    expect(count).toBe(1);
    tick(INTERVAL);
    expect(count).toBe(2);

    ticks.unsubscribe();
  }));

  it('should not emit in a page opened hidden until it is shown', fakeAsync(() => {
    visibility = 'hidden';
    const ticks = subscribe();

    tick(2 * INTERVAL);
    expect(count).toBe(0);
    show('visible');
    tick();
    expect(count).toBe(1);

    ticks.unsubscribe();
  }));
});
