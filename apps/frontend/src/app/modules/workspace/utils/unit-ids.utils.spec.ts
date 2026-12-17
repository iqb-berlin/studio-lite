import { rebaseChosenUnits, remainingUnits, sameUnits } from './unit-ids.utils';

describe('unit ids', () => {
  it.each([
    [[1, 2], [2, 1], true],
    [[1, 4], [2, 3], false],
    [[1], [1, 2], false]
  ])('should compare %j and %j without regard to their order: %s', (a, b, same) => {
    expect(sameUnits(a, b)).toBe(same);
  });

  it('should leave out the units the workspace no longer has, and keep the order of the others', () => {
    expect(remainingUnits([3, 1, 2], [{ id: 2 }, { id: 3 }, { id: 4 }])).toEqual([3, 2]);
  });

  it.each([
    ['a unit that joined the group', [1, 2], [1, 2], [1, 2, 3], [1, 2, 3]],
    ['a unit that left the group', [1, 2], [1, 2], [1], [1]],
    ['a unit unticked, as another joins', [1], [1, 2], [1, 2, 3], [1, 3]],
    ['a unit ticked, as another leaves', [1, 2, 5], [1, 2], [2], [2, 5]],
    ['a unit ticked that joined meanwhile', [1, 5], [1], [1, 5], [1, 5]]
  ])('should take over %s', (_, chosen, before, now, expected) => {
    expect(rebaseChosenUnits(chosen, before, now)).toEqual(expected);
  });
});
