import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { createMock } from '@golevelup/ts-jest';
import { MetadataFilterDialogComponent, MetadataFilterDialogData } from './metadata-filter-dialog.component';
import { MetadataFilterField } from '../../../../utils/metadata-filter.utils';

describe('MetadataFilterDialogComponent (#677)', () => {
  const subject: MetadataFilterField = {
    id: 'subject', name: 'Fach', kind: 'vocabulary', options: ['Deutsch', 'Mathematik']
  };
  const grade: MetadataFilterField = {
    id: 'grade', name: 'Jahrgangsstufe', kind: 'number', options: []
  };
  const note: MetadataFilterField = {
    id: 'description', name: 'Notiz', kind: 'text', options: []
  };
  const close = jest.fn();
  const typed = (value: string) => createMock<Event>({ target: createMock<HTMLInputElement>({ value }) });

  const create = (data: MetadataFilterDialogData): {
    dialog: MetadataFilterDialogComponent; fixture: ComponentFixture<MetadataFilterDialogComponent>
  } => {
    TestBed.configureTestingModule({
      imports: [MetadataFilterDialogComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } }
      ]
    });
    const fixture = TestBed.createComponent(MetadataFilterDialogComponent);
    fixture.detectChanges();
    return { dialog: fixture.componentInstance, fixture };
  };

  const applyButton = (fixture: ComponentFixture<MetadataFilterDialogComponent>) => fixture.nativeElement
    .querySelector('[data-cy="metadata-filter-apply"]') as HTMLButtonElement;

  it('offers the conditions of the column\'s type', () => {
    const { dialog } = create({ fields: [subject, grade, note] });

    expect(dialog.conditions()).toEqual(['one-of', 'empty', 'not-empty']);
    dialog.selectColumn('grade');
    expect(dialog.conditions()).toEqual(['equal', 'greater', 'less', 'between', 'empty', 'not-empty']);
    dialog.selectColumn('description');
    expect(dialog.conditions()).toEqual(['contains', 'not-contains', 'is', 'is-not', 'empty', 'not-empty']);
  });

  it('returns the chosen values of a vocabulary column on apply, and only once one is chosen', () => {
    const { dialog, fixture } = create({ fields: [subject] });
    expect(applyButton(fixture).disabled).toBe(true);

    dialog.toggleOption('Mathematik', true);
    dialog.toggleOption('Deutsch', true);
    dialog.toggleOption('Mathematik', false);
    dialog.toggleOption('Mathematik', true);
    fixture.detectChanges();
    applyButton(fixture).click();

    expect(close).toHaveBeenLastCalledWith({
      column: 'subject', condition: 'one-of', values: ['Deutsch', 'Mathematik']
    });
  });

  it('takes a range of numbers, and forgets the values when the column changes', () => {
    const { dialog } = create({ fields: [subject, grade] });
    dialog.toggleOption('Deutsch', true);

    dialog.selectColumn('grade');
    dialog.selectCondition('between');
    dialog.setValue(0, typed('5'));
    expect(dialog.result()).toBeUndefined();
    dialog.setValue(1, typed('8'));

    expect(dialog.result()).toEqual({ column: 'grade', condition: 'between', values: ['5', '8'] });
  });

  // a number input does not take the minutes and seconds a duration is shown in (#677)
  it('takes a duration as minutes and seconds, in a text input', () => {
    const time: MetadataFilterField = {
      id: 'time', name: 'Bearbeitungszeit', kind: 'duration', options: []
    };
    const { dialog, fixture } = create({ fields: [time] });

    dialog.setValue(0, typed('1:30'));
    fixture.detectChanges();

    expect(dialog.result()).toEqual({ column: 'time', condition: 'equal', values: ['1:30'] });
    expect((fixture.nativeElement.querySelector('[data-cy="metadata-filter-value"]') as HTMLInputElement).type)
      .toBe('text');
  });

  it('needs no value to filter for an empty cell', () => {
    const { dialog } = create({ fields: [note] });

    dialog.selectCondition('empty');

    expect(dialog.result()).toEqual({ column: 'description', condition: 'empty', values: [] });
  });

  it('opens with the filter being edited', () => {
    const { dialog } = create({
      fields: [subject, grade],
      filter: { column: 'grade', condition: 'greater', values: ['7'] }
    });

    expect(dialog.column()).toBe('grade');
    expect(dialog.result()).toEqual({ column: 'grade', condition: 'greater', values: ['7'] });
  });
});
