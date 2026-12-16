import { categoryColors, countClasses } from './diagram-colors.utils';
import { DiagramAxis, NO_VALUE, OTHERS } from './diagram-axis.utils';
import { DiagramField } from './diagram-fields.utils';

const axis = (kind: string, ids: string[]): DiagramAxis => ({
  field: { kind } as DiagramField, categories: ids.map(id => ({ id, text: id })), placesOf: () => []
});
const fills = (entries: { fill: string }[]) => entries.map(({ fill }) => fill);

describe('categoryColors', () => {
  const eight = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  it('should give each value a colour of its own, and grey to what is no value of its own', () => {
    const colors = categoryColors(axis('vocabulary', [...eight, OTHERS, NO_VALUE]));

    expect(new Set(fills(colors)).size).toBe(10);
    expect(colors.slice(8).map(({ id, fill }) => [id, fill])).toEqual([[OTHERS, '#757575'], [NO_VALUE, '#d0d0d0']]);
  });

  it('should not change the colour of a value with those that have none', () => {
    expect(fills(categoryColors(axis('vocabulary', ['a', 'b', NO_VALUE]))).slice(0, 2))
      .toEqual(fills(categoryColors(axis('vocabulary', ['a', 'b']))));
  });

  it('should keep the colour a value has among those of all units', () => {
    const all = categoryColors(axis('vocabulary', ['a', 'b', 'c']));

    expect(fills(categoryColors(axis('vocabulary', ['c', NO_VALUE]), axis('vocabulary', ['a', 'b', 'c']))))
      .toEqual([all[2].fill, '#d0d0d0']);
  });

  it('should give each value a colour where all units have more values than there are colours', () => {
    const colors = fills(categoryColors(axis('vocabulary', ['i', 'j']), axis('vocabulary', [...eight, 'i', 'j'])));

    expect(colors).toEqual(fills(categoryColors(axis('vocabulary', ['a', 'b']))));
  });

  it('should show ranges of numbers from light to dark', () => {
    const colors = fills(categoryColors(axis('number', ['1', '2', '3', NO_VALUE])));

    expect([colors[0], colors[2]]).toEqual(['#c5e8a3', '#2b3479']);
  });
});

describe('countClasses', () => {
  const textsOf = (largest: number) => countClasses(largest).map(({ text }) => text);

  it.each([
    [1, ['1']],
    [3, ['1', '2', '3']],
    [24, ['1 – 5', '6 – 10', '11 – 15', '16 – 20', '21 – 24']],
    [11, ['1 – 3', '4 – 6', '7 – 9', '10 – 11']],
    [6, ['1 – 2', '3 – 4', '5 – 6']]
  ])('should share out the numbers up to %i', (largest, texts) => {
    expect(textsOf(largest)).toEqual(texts);
  });
});
