import { groupedByUnit } from './grouped-by-unit';

describe('groupedByUnit', () => {
  it('should keep the order of the rows within each unit', () => {
    const rows = [
      { unitId: 2, id: 'b' }, { unitId: 1, id: 'x' }, { unitId: 2, id: 'a' }
    ];

    expect(groupedByUnit(rows)).toEqual(new Map([
      [2, [{ unitId: 2, id: 'b' }, { unitId: 2, id: 'a' }]],
      [1, [{ unitId: 1, id: 'x' }]]
    ]));
  });
});
