import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { createMock } from '@golevelup/ts-jest';
import { UnitLastChangesComponent } from './unit-last-changes.component';
import { I18nService } from '../../services/i18n.service';

describe('UnitLastChangesComponent', () => {
  const create = (dateTimeFormat: string): ComponentFixture<UnitLastChangesComponent> => {
    TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        UnitLastChangesComponent
      ],
      providers: [
        { provide: I18nService, useValue: createMock<I18nService>({ dateTimeFormat, timeZone: undefined }) }
      ]
    });
    return TestBed.createComponent(UnitLastChangesComponent);
  };

  const renderAll = (dateTimeFormat: string): string => {
    const fixture = create(dateTimeFormat);
    const component = fixture.componentInstance;
    component.lastChangedDefinition = new Date('2024-01-22T10:00:00');
    component.lastChangedDefinitionUser = 'John Doe';
    component.lastChangedMetadata = new Date('2024-02-23T11:30:00');
    component.lastChangedMetadataUser = 'Jane Doe';
    component.lastChangedScheme = new Date('2024-03-24T12:45:00');
    component.lastChangedSchemeUser = 'Max Mustermann';
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent || '';
  };

  it('should render all change dates with users', () => {
    const text = renderAll('dd.MM.yyyy HH:mm');

    expect(text).toContain('John Doe');
    expect(text).toContain('22.01.2024 10:00');
    expect(text).toContain('Jane Doe');
    expect(text).toContain('23.02.2024 11:30');
    expect(text).toContain('Max Mustermann');
    expect(text).toContain('24.03.2024 12:45');
  });

  // #2552: the English interface showed them in the German format
  it('should render the dates in the format of the interface language', () => {
    const text = renderAll('dd/MM/yyyy HH:mm');

    expect(text).toContain('22/01/2024 10:00');
    expect(text).toContain('23/02/2024 11:30');
    expect(text).toContain('24/03/2024 12:45');
  });

  it('should render no rows when no change dates are set', () => {
    const fixture = create('dd.MM.yyyy HH:mm');
    fixture.componentInstance.lastChangedDefinition = null;
    fixture.componentInstance.lastChangedMetadata = null;
    fixture.componentInstance.lastChangedScheme = null;

    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelectorAll('tr').length).toBe(0);
  });
});
