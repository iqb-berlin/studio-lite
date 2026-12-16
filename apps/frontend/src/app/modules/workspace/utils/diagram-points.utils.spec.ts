import { MetadataValuesEntry } from '@studio-lite-lib/api-dto';
import { DiagramAxis, NO_VALUE } from './diagram-axis.utils';
import { DiagramField, DiagramSubject } from './diagram-fields.utils';
import { diagramPoints } from './diagram-points.utils';

describe('diagramPoints', () => {
  const subject = (unitId: number, values: Record<string, string>, itemId: string | null = null): DiagramSubject => ({
    unitId,
    unitKey: `U${unitId}`,
    itemId,
    entries: Object.fromEntries(Object.entries(values)
      .map(([key, raw]) => [key, { id: key, value: { raw } } as unknown as MetadataValuesEntry]))
  });
  const numbers = (key: string): DiagramAxis => ({
    field: { key, kind: 'number' } as DiagramField, categories: [], placesOf: () => []
  });
  const terms = (key: string, ids: string[]): DiagramAxis => ({
    field: { key, kind: 'vocabulary' } as DiagramField,
    categories: ids.map(id => ({ id, text: id || 'none' })),
    placesOf: ({ entries }) => ((entries[key]?.value as { raw?: string })?.raw ?? '').split('|')
  });

  it('should put numbers at their exact place, the higher ones further up', () => {
    const { points, xTicks } = diagramPoints(
      [subject(1, { a: '0', b: '0' }), subject(2, { a: '5', b: '10' }), subject(3, { a: '10', b: '5' })],
      numbers('a'),
      numbers('b'),
      'de'
    );
    const [first, second, third] = points;

    expect(second.left).toBeCloseTo((first.left + third.left) / 2);
    expect(third.top).toBeCloseTo((first.top + second.top) / 2);
    expect(second.top).toBeLessThan(first.top);
    expect(first.left).toBe(xTicks[0].at);
  });

  it('should leave out those without a number, and say how many', () => {
    const { points, leftOut } = diagramPoints(
      [subject(1, { a: '1', b: '1' }), subject(2, { a: '1' }), subject(3, {})], numbers('a'), numbers('b'), 'de'
    );

    expect(points.map(point => point.unitId)).toEqual([1]);
    expect(leftOut).toBe(2);
  });

  it('should give those without a term a place, below the lowest', () => {
    const { points, yTicks, leftOut } = diagramPoints(
      [subject(1, { a: 'x', b: 'low' }), subject(2, { a: 'x', b: 'high' }), subject(3, { a: 'x' })],
      terms('a', ['x']),
      terms('b', ['low', 'high', NO_VALUE]),
      'de'
    );

    expect(yTicks.map(tick => tick.text)).toEqual(['high', 'low', 'none']);
    expect(points.map(point => point.top)).toEqual([yTicks[1].at, yTicks[0].at, yTicks[2].at]);
    expect(leftOut).toBe(0);
  });

  it('should spread those at one place within it, so that each can be reached', () => {
    const { points, width, height } = diagramPoints(
      Array.from({ length: 60 }, (_, index) => subject(index, { a: 'x', b: 'y' })),
      terms('a', ['x']),
      terms('b', ['y']),
      'de'
    );

    expect(new Set(points.map(({ left, top }) => `${left.toFixed(1)} ${top.toFixed(1)}`)).size).toBe(60);
    expect(points.every(({ left, top }) => left > 5 && top > 5 && left < width - 5 && top < height - 5)).toBe(true);
  });

  it('should keep all points within the area where many share the lowest numbers', () => {
    const { points, width, height } = diagramPoints(
      [...Array.from({ length: 80 }, (_, id) => subject(id, { a: '1', b: '1' })), subject(99, { a: '5', b: '5' })],
      numbers('a'),
      numbers('b'),
      'de'
    );

    expect(points.every(({ left, top }) => left > 5 && top > 5 && left < width - 5 && top < height - 5)).toBe(true);
  });

  it('should keep a number right where several share it', () => {
    const { points } = diagramPoints(
      [subject(1, { a: '5', b: 'y' }), subject(2, { a: '5', b: 'y' }), subject(3, { a: '9', b: 'y' })],
      numbers('a'),
      terms('b', ['y']),
      'de'
    );

    expect(points[0].left).toBe(points[1].left);
    expect(points[0].top).not.toBe(points[1].top);
  });

  it('should show an item at each of its terms, and name it with its values', () => {
    const { points } = diagramPoints(
      [subject(1, { a: 'x|z', b: 'y' }, '03')], terms('a', ['x', 'z']), terms('b', ['y']), 'de'
    );

    expect(points.map(point => point.label)).toEqual(['U1 03: x, y', 'U1 03: z, y']);
  });
});
