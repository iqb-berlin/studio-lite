import { KeyTurns } from './key-turns';

describe('KeyTurns', () => {
  // work that ends when the test says so, and notes when it begins
  const work = (name: string, begun: string[]) => {
    let end: () => void = () => undefined;
    let fail: () => void = () => undefined;
    const done = new Promise<string>((resolve, reject) => {
      end = () => resolve(name);
      fail = () => reject(new Error(name));
    });
    return {
      run: () => {
        begun.push(name);
        return done;
      },
      end: () => end(),
      fail: () => fail()
    };
  };
  const turnOfTheLoop = () => new Promise(resolve => { setImmediate(resolve); });

  // #2335: at the same time, two units with the same key each found it free
  it('lets a unit with the key, in any spelling, begin once the one before it is done', async () => {
    const turns = new KeyTurns();
    const begun: string[] = [];
    const first = work('first', begun);
    const second = work('second', begun);

    const firstDone = turns.inTurn(1, 'M1', first.run);
    const secondDone = turns.inTurn(1, ' m1 ', second.run);
    await turnOfTheLoop();
    expect(begun).toEqual(['first']);

    first.end();
    await firstDone;
    await turnOfTheLoop();
    expect(begun).toEqual(['first', 'second']);
    second.end();
    expect(await secondDone).toBe('second');
  });

  // #2335: the key stayed claimed by a unit that failed
  it('gives the next unit its turn when the one before it fails', async () => {
    const turns = new KeyTurns();
    const begun: string[] = [];
    const first = work('first', begun);
    const second = work('second', begun);

    const firstDone = turns.inTurn(1, 'M1', first.run);
    const secondDone = turns.inTurn(1, 'M1', second.run);
    first.fail();
    await expect(firstDone).rejects.toThrow('first');
    second.end();

    expect(await secondDone).toBe('second');
  });

  it('lets units with other keys, or in other workspaces, work at the same time', async () => {
    const turns = new KeyTurns();
    const begun: string[] = [];

    turns.inTurn(1, 'M1', work('M1', begun).run);
    turns.inTurn(1, 'M2', work('M2', begun).run);
    turns.inTurn(2, 'M1', work('M1 elsewhere', begun).run);
    await turnOfTheLoop();

    expect(begun).toEqual(['M1', 'M2', 'M1 elsewhere']);
  });
});
