import { diagramGrid, unitLinksOf } from './diagram-grid.utils';
import { DiagramAxis, NO_VALUE } from './diagram-axis.utils';
import { DiagramField, DiagramSubject } from './diagram-fields.utils';

const subject = (unitId: number, itemId: string | null = null): DiagramSubject => ({
  unitId, unitKey: `U${unitId}`, unitName: `Name ${unitId}`, itemId, entries: {}
});

describe('diagramGrid', () => {
  const axis = (places: Record<number, string[]>, ids: string[]): DiagramAxis => ({
    field: {} as DiagramField,
    categories: ids.map(id => ({ id, text: id || 'none' })),
    placesOf: ({ unitId }) => places[unitId]
  });
  const subjects = [subject(1), subject(2), subject(3)];
  const x = axis({ 1: ['a'], 2: ['a'], 3: ['a', 'b'] }, ['a', 'b']);
  const y = axis({ 1: ['low'], 2: [NO_VALUE], 3: ['low'] }, ['low', 'high', NO_VALUE]);

  it('should count who stands where, with the highest value on top and those without one at the bottom', () => {
    const grid = diagramGrid(subjects, x, y);

    expect(grid.rows.map(row => [row.category.text, ...row.cells.map(cell => cell.subjects.length)]))
      .toEqual([['high', 0, 0], ['low', 2, 1], ['none', 1, 0]]);
    expect(grid.rows[1].cells.map(({ label, share }) => [label, share]))
      .toEqual([['a, low: 2', 1], ['b, low: 1', 0.5]]);
  });

  it('should say how many stand at several places', () => {
    expect(diagramGrid(subjects, x, y).several).toBe(1);
  });
});

describe('unitLinksOf', () => {
  it('should name each unit once, with the items that are meant', () => {
    expect(unitLinksOf([subject(1, '01'), subject(2, ''), subject(1, '03')], 'ohne ID')).toEqual([
      {
        id: 1, key: 'U1', name: 'Name 1', items: '01, 03'
      },
      {
        id: 2, key: 'U2', name: 'Name 2', items: 'ohne ID'
      }
    ]);
  });

  it('should name no items where units are meant', () => {
    expect(unitLinksOf([subject(1)], 'ohne ID')).toEqual([{ id: 1, key: 'U1', name: 'Name 1' }]);
  });
});
