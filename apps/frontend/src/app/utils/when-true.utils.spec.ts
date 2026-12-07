import { Subject } from 'rxjs';
import { whenTrue } from './when-true.utils';

describe('whenTrue', () => {
  let value: boolean;
  let changes$: Subject<boolean>;
  let emitted: number;

  const subscribe = () => whenTrue(() => value, changes$).subscribe(() => { emitted += 1; });

  beforeEach(() => {
    changes$ = new Subject<boolean>();
    emitted = 0;
  });

  it('should emit at once when it is true already', () => {
    value = true;

    subscribe();

    expect(emitted).toBe(1);
  });

  it('should emit once when it becomes true, not before and not again', () => {
    value = false;
    subscribe();
    changes$.next(false);
    expect(emitted).toBe(0);

    value = true;
    changes$.next(true);
    changes$.next(true);

    expect(emitted).toBe(1);
  });

  // toObservable replayed a true seen before the workspace was left: the editor started too early (#2379)
  it('should go by the current value, not by what the stream says', () => {
    value = false;
    subscribe();

    changes$.next(true);

    expect(emitted).toBe(0);
  });

  it('should ask when it is subscribed to, not when it is made', () => {
    value = true;
    const whenLoaded = whenTrue(() => value, changes$);
    value = false;

    whenLoaded.subscribe(() => { emitted += 1; });

    expect(emitted).toBe(0);
  });
});
