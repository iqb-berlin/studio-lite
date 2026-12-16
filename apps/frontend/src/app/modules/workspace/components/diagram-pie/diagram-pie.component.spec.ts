import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DiagramPieComponent } from './diagram-pie.component';
import { DiagramCell } from '../../utils/diagram-grid.utils';
import { DiagramSubject } from '../../utils/diagram-fields.utils';

describe('DiagramPieComponent', () => {
  let fixture: ComponentFixture<DiagramPieComponent>;
  const cell = (id: string, count: number): DiagramCell => ({
    column: { id, text: id },
    row: { id: 'all', text: '' },
    subjects: Array.from({ length: count }, () => ({}) as DiagramSubject),
    label: `${id}: ${count}`,
    share: 1
  });
  const all = (dataCy: string) => Array.from<HTMLElement>(
    fixture.nativeElement.querySelectorAll(`[data-cy="${dataCy}"]`)
  );
  const show = (cells: DiagramCell[]) => {
    fixture = TestBed.createComponent(DiagramPieComponent);
    fixture.componentRef.setInput('cells', cells);
    fixture.componentRef.setInput('colors', cells.map(({ column }, index) => ({
      ...column, fill: `#00000${index}`, ink: 'white'
    })));
    fixture.componentRef.setInput('language', 'en');
    fixture.detectChanges();
  };

  it('should list number and share of each value beside its slice, and leave out those nobody has', () => {
    show([cell('a', 2), cell('b', 1), cell('c', 0)]);

    expect(all('diagram-pie-value').map(row => Array.from(row.children).map(part => part.textContent?.trim())))
      .toEqual([['a', '2', '66.7%'], ['b', '1', '33.3%']]);
    expect(all('diagram-slice')).toHaveLength(2);
  });

  it('should write no share on a slice too small for it', () => {
    show([cell('a', 97), cell('b', 3)]);

    expect(all('diagram-slice').map(slice => slice.querySelector('text')?.textContent?.trim())).toEqual(['97%', '']);
  });

  it('should hand over the value chosen, by its slice or in the list', () => {
    const [a, b] = [cell('a', 2), cell('b', 1)];
    const chosen: DiagramCell[] = [];
    show([a, b]);
    fixture.componentInstance.cellChosen.subscribe(place => chosen.push(place));

    all('diagram-slice')[0].dispatchEvent(new Event('click'));
    all('diagram-pie-units')[1].click();

    expect(chosen).toEqual([a, b]);
  });
});
