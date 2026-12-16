import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DiagramBarsComponent } from './diagram-bars.component';
import { DiagramCell } from '../../utils/diagram-grid.utils';
import { DiagramSubject } from '../../utils/diagram-fields.utils';

describe('DiagramBarsComponent', () => {
  let fixture: ComponentFixture<DiagramBarsComponent>;
  const category = (id: string) => ({ id, text: id });
  const columns = ['a', 'b'].map(category);

  const show = (counts: Record<string, number[]>, colors: object[] = []): HTMLButtonElement[] => {
    fixture = TestBed.createComponent(DiagramBarsComponent);
    fixture.componentRef.setInput('colors', colors);
    fixture.componentRef.setInput('grid', {
      columns,
      rows: Object.entries(counts).map(([id, numbers]) => ({
        category: category(id),
        cells: numbers.map((count, index): DiagramCell => ({
          column: columns[index],
          row: category(id),
          subjects: Array.from({ length: count }, () => ({}) as DiagramSubject),
          label: `${columns[index].id}, ${id}: ${count}`,
          share: 1
        }))
      })),
      several: 0
    });
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll('[data-cy="diagram-bar-part"]'));
  };
  const heights = (parts: HTMLButtonElement[]) => parts.map(part => parseInt(part.style.height, 10));
  const totals = () => Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('[data-cy="diagram-bar-total"]'))
    .map(total => total.textContent);

  it('should make the bars up of the values of the other field, in proportion to the highest bar', () => {
    const parts = show({ high: [30, 0], low: [10, 20] }, [
      {
        id: 'low', text: 'low', fill: 'rgb(1, 1, 1)', ink: 'white'
      },
      {
        id: 'high', text: 'high', fill: 'rgb(2, 2, 2)', ink: 'white'
      }
    ]);

    expect(parts.map(part => part.title)).toEqual(['a, high: 30', 'a, low: 10', 'b, low: 20']);
    expect(heights(parts)).toEqual([210, 70, 140]);
    expect(parts.map(part => part.style.backgroundColor)).toEqual(['rgb(2, 2, 2)', 'rgb(1, 1, 1)', 'rgb(1, 1, 1)']);
    expect(totals()).toEqual(['40', '20']);
  });

  it('should keep a small part visible, without a number it has no room for', () => {
    const parts = show({ high: [400, 0], low: [1, 1] });

    expect(heights(parts).slice(1)).toEqual([4, 4]);
    expect(parts[1].textContent).toBe('');
  });

  it('should draw whole bars of one colour without a legend where there is no other field', () => {
    const parts = show({ all: [2, 1] });

    expect(new Set(parts.map(part => part.style.backgroundColor)).size).toBe(1);
    expect(fixture.nativeElement.querySelector('[data-cy="diagram-legend"]')).toBeNull();
  });
});
