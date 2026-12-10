import {
  defer, distinctUntilChanged, EMPTY, fromEvent, map, Observable, startWith, switchMap, timer
} from 'rxjs';

/**
 * Emits every `intervalMs` while the page is visible: the first time an interval after it is subscribed to,
 * as what it asks for was just asked for then, and at once whenever the page is shown again. A hidden page
 * emits nothing, so a tab left in the background asks the server nothing (#2448).
 */
export function everyWhileVisible(intervalMs: number): Observable<void> {
  return defer(() => fromEvent(document, 'visibilitychange').pipe(
    map(() => document.visibilityState === 'visible'),
    startWith(document.visibilityState === 'visible'),
    distinctUntilChanged(),
    switchMap((visible, index) => {
      if (!visible) return EMPTY;
      return timer(index === 0 ? intervalMs : 0, intervalMs);
    }),
    map(() => undefined)
  ));
}
