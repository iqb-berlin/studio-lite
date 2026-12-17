import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { CodingReportSummaryComponent } from './coding-report-summary.component';
import { CodingReportPart, CodingReportSummary } from '../../utils/coding-report-summary.utils';

describe('CodingReportSummaryComponent', () => {
  let fixture: ComponentFixture<CodingReportSummaryComponent>;

  const summary = (changes: Partial<CodingReportSummary> = {}): CodingReportSummary => ({
    codingTypes: [{ part: 'coding-type.AUTOMATIC', count: 2 }, { part: 'coding-type.MANUAL', count: 1 }],
    validations: [{ part: 'validation-status.OK', count: 3 }],
    increasedTraining: 0,
    unusableSchemes: 0,
    ...changes
  });
  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const parts = () => Array.from<HTMLButtonElement>(
    element().querySelectorAll('[data-cy="coding-report-summary-part"]')
  );

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CodingReportSummaryComponent, TranslateModule.forRoot()]
    }).compileComponents();
    fixture = TestBed.createComponent(CodingReportSummaryComponent);
  });

  it('should hand up the part clicked, and mark the one the table shows', () => {
    fixture.componentRef.setInput('summary', summary());
    fixture.componentRef.setInput('selected', 'coding-type.MANUAL');
    const selected: CodingReportPart[] = [];
    fixture.componentInstance.partSelected.subscribe(part => selected.push(part));

    parts()[0].click();

    expect(selected).toEqual(['coding-type.AUTOMATIC']);
    expect(parts().map(part => part.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
  });

  it('should name the variables that need more training and the units without a usable scheme only if any', () => {
    fixture.componentRef.setInput('summary', summary());
    expect(element().querySelector('[data-cy="coding-report-summary-training"]')).toBeNull();
    expect(element().querySelector('[data-cy="coding-report-summary-unusable"]')).toBeNull();

    fixture.componentRef.setInput('summary', summary({ increasedTraining: 2, unusableSchemes: 1 }));
    const selected: CodingReportPart[] = [];
    fixture.componentInstance.partSelected.subscribe(part => selected.push(part));
    element().querySelector<HTMLButtonElement>('[data-cy="coding-report-summary-unusable"]')?.click();

    expect(element().querySelector('[data-cy="coding-report-summary-training"]')).not.toBeNull();
    expect(selected).toEqual(['unusable-scheme']);
  });

  it('should keep the part chosen as a button where it counts none, without a piece of the bar', () => {
    fixture.componentRef.setInput('summary', summary({ validations: [{ part: 'validation-status.OK', count: 0 }] }));
    fixture.componentRef.setInput('selected', 'validation-status.OK');

    expect(parts().map(part => part.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(element().querySelectorAll('.summary-segment')).toHaveLength(2);

    fixture.componentRef.setInput('selected', 'training-effort.INCREASED');
    expect(element().querySelector('[data-cy="coding-report-summary-training"]')).not.toBeNull();
    expect(element().querySelector('[data-cy="coding-report-summary-unusable"]')).toBeNull();

    fixture.componentRef.setInput('selected', 'unusable-scheme');
    expect(element().querySelector('[data-cy="coding-report-summary-training"]')).toBeNull();
    expect(element().querySelector('[data-cy="coding-report-summary-unusable"]')).not.toBeNull();
  });
});
