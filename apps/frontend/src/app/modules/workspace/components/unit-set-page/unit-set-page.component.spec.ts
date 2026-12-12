import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UnitSetPageComponent } from './unit-set-page.component';

describe('UnitSetPageComponent', () => {
  let fixture: ComponentFixture<UnitSetPageComponent>;
  const shown = (dataCy: string): boolean => {
    const element: HTMLElement = fixture.nativeElement.querySelector(`[data-cy="${dataCy}"]`);
    return !element.classList.contains('unit-set-gone') && !element.parentElement?.classList.contains('unit-set-gone');
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [UnitSetPageComponent] }).compileComponents();
    fixture = TestBed.createComponent(UnitSetPageComponent);
    fixture.componentRef.setInput('hint', 'Gruppe auswählen');
    fixture.detectChanges();
  });

  it('shows the hint until a set is chosen, then its name in place of it', () => {
    fixture.componentRef.setInput('name', 'Klasse 6');
    fixture.detectChanges();

    expect(shown('unit-set-hint')).toBe(true);
    expect(shown('unit-set-name')).toBe(false);

    fixture.componentRef.setInput('chosen', true);
    fixture.componentRef.setInput('name', 'Klasse 6');
    fixture.detectChanges();

    expect(shown('unit-set-hint')).toBe(false);
    expect(shown('unit-set-name')).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-cy="unit-set-name"]').textContent).toBe('Klasse 6');
  });
});
