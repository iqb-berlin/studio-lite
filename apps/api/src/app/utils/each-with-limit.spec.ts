import { eachWithLimit } from './each-with-limit';

describe('eachWithLimit', () => {
  const turn = () => new Promise<void>(resolve => { setImmediate(resolve); });

  it('should run at most the limit at the same time', async () => {
    let running = 0;
    let most = 0;
    const done: number[] = [];

    await eachWithLimit([1, 2, 3, 4, 5, 6, 7], 3, async item => {
      running += 1;
      most = Math.max(most, running);
      await turn();
      running -= 1;
      done.push(item);
    });

    expect(most).toBe(3);
    expect(done.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('should begin the next item as soon as one finishes, while a long one still runs', async () => {
    let releaseLong: () => void = () => undefined;
    const started: string[] = [];
    const run = eachWithLimit(['long', 'a', 'b', 'c', 'd'], 2, async item => {
      started.push(item);
      if (item === 'long') await new Promise<void>(resolve => { releaseLong = resolve; });
      else await turn();
    });

    await Array.from({ length: 100 }).reduce<Promise<void>>(
      waited => waited.then(() => (started.length < 5 ? turn() : undefined)),
      Promise.resolve()
    );
    try {
      expect(started).toEqual(['long', 'a', 'b', 'c', 'd']);
    } finally {
      releaseLong();
    }
    await run;
  });

  it('should give every item its turn and then throw the first failure', async () => {
    const first = new Error('first');
    const done: number[] = [];

    await expect(eachWithLimit([1, 2, 3, 4], 2, async item => {
      await turn();
      if (item === 2) throw first;
      if (item === 3) throw new Error('second');
      done.push(item);
    })).rejects.toBe(first);
    expect(done.sort()).toEqual([1, 4]);
  });

  it('should do nothing for no items', async () => {
    const work = jest.fn();

    await eachWithLimit([], 4, work);

    expect(work).not.toHaveBeenCalled();
  });
});
