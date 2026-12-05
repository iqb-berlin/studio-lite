import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { MetadataFiltersComponent } from './metadata-filters.component';
import { MetadataFilterDialogComponent } from '../metadata-filter-dialog/metadata-filter-dialog.component';
import { MetadataFilter, MetadataFilterField } from '../../../../utils/metadata-filter.utils';

describe('MetadataFiltersComponent (#677)', () => {
  const fields: MetadataFilterField[] = [
    {
      id: 'subject', name: 'Fach', kind: 'vocabulary', options: ['Deutsch', 'Mathematik']
    },
    {
      id: 'grade', name: 'Jahrgangsstufe', kind: 'number', options: []
    }
  ];
  const subjects: MetadataFilter = { column: 'subject', condition: 'one-of', values: ['Mathematik', 'Deutsch'] };
  const grade: MetadataFilter = { column: 'grade', condition: 'between', values: ['5', '8'] };
  let fixture: ComponentFixture<MetadataFiltersComponent>;
  let component: MetadataFiltersComponent;
  let dialogResult: MetadataFilter | undefined;
  const open = jest.fn(() => ({ afterClosed: () => of(dialogResult) }));

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MetadataFiltersComponent, TranslateModule.forRoot()],
      providers: [{ provide: MatDialog, useValue: { open } }]
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', {
      metadata: {
        filter: {
          chips: { 'one-of': '{{name}}: einer von {{values}}', between: '{{name}}: von {{from}} bis {{to}}' }
        }
      }
    });
    translate.use('de');
    fixture = TestBed.createComponent(MetadataFiltersComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('fields', fields);
    fixture.componentRef.setInput('filters', [subjects, grade]);
    fixture.detectChanges();
  });

  const chipTexts = (): string[] => Array.from(
    fixture.nativeElement.querySelectorAll('[data-cy="metadata-filters-edit"]') as NodeListOf<HTMLElement>
  ).map(chip => chip.textContent?.trim() ?? '');

  it('names each filter by its column, its condition and its values', () => {
    expect(chipTexts()).toEqual(['Fach: einer von Mathematik, Deutsch', 'Jahrgangsstufe: von 5 bis 8']);
  });

  it('offers only the columns without a filter, and adds what the dialog returns', () => {
    component.reset();
    component.filters.set([grade]);
    dialogResult = subjects;

    component.add();

    expect(open).toHaveBeenLastCalledWith(MetadataFilterDialogComponent, expect.objectContaining({
      data: { fields: [fields[0]] }
    }));
    expect(component.filters()).toEqual([grade, subjects]);
  });

  it('replaces the filter being edited, and keeps it when the dialog is dismissed', () => {
    const narrower: MetadataFilter = { ...grade, values: ['7', '8'] };
    dialogResult = undefined;
    component.edit(grade);
    expect(component.filters()).toEqual([subjects, grade]);

    dialogResult = narrower;
    component.edit(grade);

    expect(open).toHaveBeenLastCalledWith(MetadataFilterDialogComponent, expect.objectContaining({
      data: { fields: [fields[1]], filter: grade }
    }));
    expect(component.filters()).toEqual([subjects, narrower]);
  });

  it('removes one filter by its chip, and all of them at once', () => {
    (fixture.nativeElement.querySelector('[data-cy="metadata-filters-remove"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(chipTexts()).toEqual(['Jahrgangsstufe: von 5 bis 8']);

    (fixture.nativeElement.querySelector('[data-cy="metadata-filters-reset"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(component.filters()).toEqual([]);
    expect(chipTexts()).toEqual([]);
  });
});
