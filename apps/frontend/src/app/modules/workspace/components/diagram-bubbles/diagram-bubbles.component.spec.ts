import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DiagramBubblesComponent } from './diagram-bubbles.component';
import { DiagramCell } from '../../utils/diagram-grid.utils';
import { DiagramSubject } from '../../utils/diagram-fields.utils';

describe('DiagramBubblesComponent', () => {
  let fixture: ComponentFixture<DiagramBubblesComponent>;
  const [a, b, low] = ['a', 'b', 'low'].map(id => ({ id, text: id }));
  const cell = (column: typeof a, count: number, share: number): DiagramCell => ({
    column, row: low, subjects: Array.from({ length: count }, () => ({}) as DiagramSubject), label: `${count}`, share
  });

  const show = (cells: DiagramCell[]): HTMLButtonElement[] => {
    fixture = TestBed.createComponent(DiagramBubblesComponent);
    fixture.componentRef.setInput('grid', { columns: [a, b], rows: [{ category: low, cells }], several: 0 });
    fixture.detectChanges();
    return Array.from(fixture.nativeElement.querySelectorAll('[data-cy="diagram-bubble"]'));
  };

  it('should draw no bubble where nobody stands', () => {
    expect(show([cell(a, 3, 1), cell(b, 0, 0)]).map(bubble => bubble.textContent?.trim())).toEqual(['3']);
  });

  it('should show the number by the area of the bubble, the smallest large enough for its number', () => {
    expect(show([cell(a, 4, 1), cell(b, 1, 0.25)]).map(bubble => bubble.style.width)).toEqual(['56px', '28px']);
    expect(show([cell(a, 400, 1), cell(b, 1, 0.0025)])[1].style.width).toBe('24px');
  });

  it('should colour the bubbles by their number, and say which colour is which', () => {
    const [few, many] = show([cell(a, 3, 0.15), cell(b, 20, 1)]);
    const legend = fixture.nativeElement.querySelector('[data-cy="diagram-legend"]');

    expect(few.style.backgroundColor).not.toBe(many.style.backgroundColor);
    expect(legend.textContent).toContain('1 – 4');
    expect(legend.textContent).toContain('17 – 20');
  });

  it('should explain no colours where there is only one', () => {
    show([cell(a, 1, 1), cell(b, 1, 1)]);

    expect(fixture.nativeElement.querySelector('[data-cy="diagram-legend"]')).toBeNull();
  });

  it('should hand over the place chosen', () => {
    const second = cell(b, 1, 0.5);
    const bubbles = show([cell(a, 2, 1), second]);
    const chosen: DiagramCell[] = [];
    fixture.componentInstance.cellChosen.subscribe(place => chosen.push(place));

    bubbles[1].click();

    expect(chosen).toEqual([second]);
  });
});
