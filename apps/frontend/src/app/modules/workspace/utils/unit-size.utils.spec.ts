import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { DEFAULT_UNIT_SIZE_LEVELS } from '@studio-lite/shared-code';
import { unitSizes } from './unit-size.utils';

const KB = 1024;
const unit = (id: number): UnitInListDto => ({ id, key: `U${id}` });
const sized = (id: number, definitionSize: number | null): UnitOverviewDto => ({
  id, editor: '', player: '', schemer: '', definitionSize
});

describe('unitSizes', () => {
  const levels = { mediumFromKb: 200, largeFromKb: 1024, veryLargeFromKb: 5120 };

  it('should count the units by the levels set, a size right at a bound in the level above', () => {
    const sizes = unitSizes(
      { '': [unit(1), unit(2), unit(3), unit(4)] },
      [sized(1, 199 * KB), sized(2, 200 * KB), sized(3, 1024 * KB), sized(4, 6 * 1024 * KB)],
      levels
    );

    expect(sizes.columns.map(({ key, tone }) => [key, tone])).toEqual([
      ['small', 'plain'], ['medium', 'plain'], ['large', 'notice'], ['very-large', 'notice']
    ]);
    expect(sizes.columns.map(({ bound }) => bound)).toEqual([
      { key: 'workspace-overview.size-below', params: { size: '200.0 KB' } },
      { key: 'workspace-overview.size-from', params: { size: '200.0 KB' } },
      { key: 'workspace-overview.size-from', params: { size: '1.0 MB' } },
      { key: 'workspace-overview.size-from', params: { size: '5.0 MB' } }
    ]);
    expect(sizes.rows[0].cells.map(cell => cell.map(({ id }) => id))).toEqual([[1], [2], [3], [4]]);
    expect(sizes.large).toBe(2);
  });

  // the levels an administrator sets, not the defaults (#2229)
  it('should name the levels by the bounds set in the settings', () => {
    const sizes = unitSizes({ '': [unit(1)] }, [sized(1, 2 * KB)], { ...DEFAULT_UNIT_SIZE_LEVELS, mediumFromKb: 1 });

    expect(sizes.rows[0].cells[1].map(({ id }) => id)).toEqual([1]);
  });

  it('should list the largest unit of a cell first, with its size, and the units without a definition apart', () => {
    const sizes = unitSizes(
      { Block: [unit(1), unit(2), unit(3)], '': [unit(4), unit(5)] },
      [sized(1, 10 * KB), sized(2, 150 * KB), sized(3, null), sized(4, 10 * KB), sized(5, 10 * KB)],
      levels
    );

    expect(sizes.columns.map(({ key }) => key)).toEqual(['small', 'medium', 'large', 'very-large', 'none']);
    expect(sizes.columns[4].bound).toBeNull();
    expect(sizes.rows.map(({ group, cells }) => [group, cells[0], cells[4]])).toEqual([
      ['', [{ id: 4, key: 'U4', detail: '10.0 KB' }, { id: 5, key: 'U5', detail: '10.0 KB' }], []],
      ['Block', [{ id: 2, key: 'U2', detail: '150.0 KB' }, { id: 1, key: 'U1', detail: '10.0 KB' }], [{
        id: 3, key: 'U3'
      }]]
    ]);
  });

  it('should leave out a unit not known yet, and add no column "none" where every unit has a definition', () => {
    const sizes = unitSizes({ '': [unit(1), unit(9)], Leer: [unit(8)] }, [sized(1, 10 * KB)], levels);

    expect(sizes.units).toBe(1);
    expect(sizes.rows.map(({ group }) => group)).toEqual(['']);
    expect(sizes.columns.map(({ key }) => key)).toEqual(['small', 'medium', 'large', 'very-large']);
  });
});
