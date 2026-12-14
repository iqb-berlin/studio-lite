import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { DEFAULT_UNIT_SIZE_LEVELS } from '@studio-lite/shared-code';
import { unitSizeCloud } from './unit-size.utils';

const KB = 1024;
const MB = 1024 * KB;
const unit = (id: number): UnitInListDto => ({ id, key: `U${id}` });
const sized = (id: number, definitionSize: number | null): UnitOverviewDto => ({
  id, editor: '', player: '', schemer: '', codingNeeded: true, definitionSize, dependenciesToPlay: []
});

describe('unitSizeCloud', () => {
  const levels = DEFAULT_UNIT_SIZE_LEVELS;

  it('should draw the bounds of the default levels on a logarithmic axis from 10 KB to 20 MB', () => {
    const cloud = unitSizeCloud({ '': [unit(1), unit(2)] }, [sized(1, 100 * KB), sized(2, 5 * MB)], levels);

    expect(cloud.ticks.map(({ text, align }) => [text, align])).toEqual([
      ['10.0 KB', 'start'], ['200.0 KB', 'center'], ['1.0 MB', 'center'], ['5.0 MB', 'center'], ['20.0 MB', 'end']
    ]);
    // log(size / 10 KB) / log(20 MB / 10 KB)
    const expected = [0, Math.log10(20), Math.log10(102.4), Math.log10(512)].map(lg => (lg / Math.log10(2048)) * 100);
    cloud.bands.forEach((band, index) => expect(band.from).toBeCloseTo(expected[index]));
    expect(cloud.ticks.at(-1)?.left).toBe(100);
    expect(cloud.points[0].left).toBeCloseTo((1 / Math.log10(2048)) * 100);
    expect(cloud.points[1].left).toBe(cloud.bands[3].from);
  });

  // below the axis, the small units all sat at its edge, as large as each other
  it.each([[3 * KB, '3.0 KB'], [300, '1.0 KB']])('should begin the axis at a unit of %d bytes', (size, from) => {
    const cloud = unitSizeCloud({ '': [unit(1), unit(2)] }, [sized(1, size), sized(2, 5 * KB)], levels);

    expect(cloud.ticks[0].text).toBe(from);
    expect(cloud.points.map(({ left }) => left)[0]).toBe(0);
    expect(cloud.points[1].left).toBeGreaterThan(0);
  });

  it('should count the units by the levels set, a size right at a bound in the level above', () => {
    const cloud = unitSizeCloud(
      { '': [unit(1), unit(2)], Medien: [unit(3), unit(4)] },
      [sized(1, 199 * KB), sized(2, 200 * KB), sized(3, MB), sized(4, 5 * MB)],
      levels
    );

    expect(cloud.bands.map(({ level, count, veryLarge }) => [level, count, veryLarge])).toEqual([
      ['workspace-overview.size-level.small', 1, false],
      ['workspace-overview.size-level.medium', 1, false],
      ['workspace-overview.size-level.large', 1, false],
      ['workspace-overview.size-level.very-large', 1, true]
    ]);
    expect(cloud.points.map(({ id, veryLarge }) => [id, veryLarge])).toEqual([
      [1, false], [2, false], [3, false], [4, true]
    ]);
    expect(cloud.summary).toEqual({
      key: 'workspace-overview.sizes-very-large-one', params: { veryLarge: 1, units: 4, size: '5.0 MB' }
    });
  });

  it('should put each point into the first row where it touches no other, the smallest first', () => {
    // 20, 21 and 22 KB lie close together on the axis, 1 MB and 2 MB far apart
    const sizes: Record<number, number> = {
      1: 20 * KB, 2: 21 * KB, 3: 22 * KB, 4: MB, 5: 2 * MB
    };
    const ids = [5, 3, 1, 4, 2];
    const cloud = unitSizeCloud({ '': ids.map(unit) }, ids.map(id => sized(id, sizes[id])), levels);

    expect(cloud.points.map(({ id, row }) => [id, row])).toEqual([[1, 0], [2, 1], [3, 2], [4, 0], [5, 0]]);
    expect(cloud.rows).toBe(3);
  });

  it('should take no more than twelve rows, and give them in turn to the points beyond', () => {
    const ids = Array.from({ length: 14 }, (_, index) => index + 1);
    const cloud = unitSizeCloud({ '': ids.map(unit) }, ids.map(id => sized(id, 50 * KB)), levels);

    expect(cloud.points.map(({ row }) => row)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1]);
    expect(cloud.rows).toBe(12);
  });

  it('should name the very large units below the cloud, the largest first', () => {
    const cloud = unitSizeCloud(
      { '': [unit(1), unit(2), unit(3), unit(4)] },
      [sized(1, 6 * MB), sized(2, 12 * MB), sized(3, 6 * MB), sized(4, 2 * MB)],
      levels
    );

    // of the same size by key
    expect(cloud.veryLarge.map(({ key, size, label }) => [key, size, label])).toEqual([
      ['U2', '12.0 MB', 'U2: 12.0 MB'], ['U1', '6.0 MB', 'U1: 6.0 MB'], ['U3', '6.0 MB', 'U3: 6.0 MB']
    ]);
    expect(cloud.veryLargeFrom).toEqual({ size: '5.0 MB' });
    expect(cloud.summary.key).toBe('workspace-overview.sizes-very-large');
  });

  // a unit without a definition has no place on the axis; an empty one counts as none (#2285)
  it('should count the units without content and draw no point for them', () => {
    const cloud = unitSizeCloud(
      { '': [unit(1), unit(2), unit(3)] },
      [sized(1, 2 * KB), sized(2, null), sized(3, 0)],
      levels
    );

    expect(cloud.points.map(({ id }) => id)).toEqual([1]);
    expect(cloud.units).toBe(3);
    expect(cloud.withoutContent).toEqual({ key: 'workspace-overview.sizes-without-content', params: { count: 2 } });
    expect(unitSizeCloud({ '': [unit(1)] }, [sized(1, KB)], levels).withoutContent).toBeNull();
  });

  it('should leave out the units the overview does not know yet', () => {
    const cloud = unitSizeCloud({ '': [unit(1), unit(2)] }, [sized(1, null)], levels);

    expect(cloud.units).toBe(1);
    expect(cloud.withoutContent?.key).toBe('workspace-overview.sizes-without-content-one');
  });

  // the levels an administrator sets, not the defaults (#2229)
  it('should reach further for a unit larger than the axis and for a low bound of medium', () => {
    const cloud = unitSizeCloud(
      { '': [unit(1), unit(2)] },
      [sized(1, 2 * KB), sized(2, 40 * MB)],
      { ...levels, mediumFromKb: 1 }
    );

    expect(cloud.ticks.map(({ text }) => text)).toEqual(['512.0 B', '1.0 KB', '1.0 MB', '5.0 MB', '40.0 MB']);
    expect(cloud.points.map(({ left }) => left).at(-1)).toBe(100);
    expect(cloud.bands[1].count).toBe(1);
  });
});
