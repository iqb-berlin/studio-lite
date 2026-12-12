import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { UnitSetListComponent, UnitSetListItem } from './unit-set-list.component';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { I18nService } from '../../../../services/i18n.service';

describe('UnitSetListComponent', () => {
  let fixture: ComponentFixture<UnitSetListComponent<number>>;
  const element = (): HTMLElement => fixture.nativeElement;
  const texts = (dataCy: string): string[] => Array.from(element().querySelectorAll(`[data-cy="${dataCy}"]`))
    .map(found => found.textContent?.trim() ?? '');
  const click = (dataCy: string): void => {
    element().querySelector<HTMLElement>(`[data-cy="${dataCy}"]`)?.click();
    fixture.detectChanges();
  };

  const review = (id: number, name: string, createdAt: string, changedAt: string): UnitSetListItem<number> => ({
    id, name, count: id, createdAt, changedAt
  });
  const reviews = [
    review(1, 'Hauptstudie', '2026-12-03T10:00:00Z', '2026-12-10T10:00:00Z'),
    review(2, 'Expertenreview', '2026-12-01T10:00:00Z', '2026-12-12T10:00:00Z'),
    review(3, 'Pilotierung', '2026-12-05T10:00:00Z', '2026-12-05T10:00:00Z')
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnitSetListComponent, TranslateModule.forRoot()],
      providers: [{
        provide: I18nService,
        useValue: { dateFormat: 'dd.MM.yyyy', dateTimeFormat: 'dd.MM.yyyy HH:mm', timeZone: 'UTC' }
      }]
    }).compileComponents();
    fixture = TestBed.createComponent<UnitSetListComponent<number>>(UnitSetListComponent);
    fixture.componentRef.setInput('items', reviews);
    fixture.componentRef.setInput('sortFields', ['name', 'changedAt', 'createdAt']);
    fixture.detectChanges();
  });

  it('should find the entries by any part of their name regardless of case, and say when there are none', () => {
    const search = fixture.debugElement.query(By.directive(SearchFilterComponent)).componentInstance;

    search.valueChange.emit(' STUDIE ');
    fixture.detectChanges();
    expect(texts('unit-set-item-name')).toEqual(['Hauptstudie']);

    search.valueChange.emit('Klasse');
    fixture.detectChanges();
    expect(texts('unit-set-item-name')).toEqual([]);
    expect(element().querySelector('.unit-set-no-match')).not.toBeNull();
  });

  it('should drop the search once the list was empty, as the search field went with it', () => {
    fixture.debugElement.query(By.directive(SearchFilterComponent)).componentInstance.valueChange.emit('haupt');
    fixture.componentRef.setInput('items', []);
    fixture.detectChanges();
    fixture.componentRef.setInput('items', [review(4, 'Neu', '2026-12-12T10:00:00Z', '2026-12-12T10:00:00Z')]);
    fixture.detectChanges();

    expect(texts('unit-set-item-name')).toEqual(['Neu']);
  });

  it('should sort the names as a dictionary does (#1872)', () => {
    fixture.componentRef.setInput('items', ['Zebra', 'apfel', 'Ärger'].map((name, id) => ({ id, name, count: 0 })));
    fixture.detectChanges();

    expect(texts('unit-set-item-name')).toEqual(['apfel', 'Ärger', 'Zebra']);
  });

  it('should sort by a date, the other way round on a second click, and name that date first', () => {
    click('unit-set-sort-createdAt');
    expect(texts('unit-set-item-name')).toEqual(['Expertenreview', 'Hauptstudie', 'Pilotierung']);

    click('unit-set-sort-createdAt');
    expect(texts('unit-set-item-name')).toEqual(['Pilotierung', 'Hauptstudie', 'Expertenreview']);
    expect(element().querySelector('.unit-set-item-dates')?.textContent?.replace(/\s+/g, ' ').trim())
      .toBe('workspace.unit-set-created 05.12.2026 · workspace.unit-set-changed 05.12.2026');

    click('unit-set-sort-changedAt');
    expect(texts('unit-set-item-name')).toEqual(['Pilotierung', 'Hauptstudie', 'Expertenreview']);
    expect(element().querySelector('.unit-set-item-dates')?.textContent?.replace(/\s+/g, ' ').trim())
      .toBe('workspace.unit-set-changed 05.12.2026 · workspace.unit-set-created 05.12.2026');
  });

  it('should name the entry clicked, and mark the one chosen', () => {
    const chosen: number[] = [];
    fixture.componentInstance.choose.subscribe(id => chosen.push(id));
    fixture.componentRef.setInput('selected', 2);
    fixture.detectChanges();

    element().querySelectorAll<HTMLElement>('[data-cy="unit-set-item"]')[1].click();

    expect(chosen).toEqual([1]);
    expect(element().querySelector('[aria-current="true"] [data-cy="unit-set-item-name"]')?.textContent?.trim())
      .toBe('Expertenreview');
  });
});
