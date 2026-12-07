import {
  defer, filter, map, Observable, of, take
} from 'rxjs';

/**
 * Emits once, as soon as `current` answers true: at once if it does when subscribed to, otherwise on the
 * first emission of `changes$` after which it does.
 *
 * `changes$` only says when to ask again; what counts is `current`. A stream made with `toObservable`
 * replays the value its effect saw last, which may be outdated by the time it is subscribed to (#2379).
 */
export function whenTrue(current: () => boolean, changes$: Observable<unknown>): Observable<void> {
  return defer(() => (current() ?
    of(undefined) :
    changes$.pipe(filter(() => current()), take(1), map(() => undefined))));
}
