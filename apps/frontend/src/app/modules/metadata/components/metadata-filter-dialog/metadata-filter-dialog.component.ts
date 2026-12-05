import {
  Component, computed, inject, signal
} from '@angular/core';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatInput } from '@angular/material/input';
import { MatCheckbox } from '@angular/material/checkbox';
import { TranslateModule } from '@ngx-translate/core';
import {
  FILTER_CONDITIONS, isComplete, MetadataFilter, MetadataFilterCondition, MetadataFilterField, valuesOf
} from '../../../../utils/metadata-filter.utils';

export interface MetadataFilterDialogData {
  /** The columns that can be filtered: those without a filter, and the one of the filter being edited. */
  fields: MetadataFilterField[];
  filter?: MetadataFilter;
}

/**
 * Builds one filter of the metadata report: its column, a condition that fits the column's type,
 * and the value or values (#677). Only "apply" returns the filter.
 */
@Component({
  selector: 'studio-lite-metadata-filter-dialog',
  templateUrl: './metadata-filter-dialog.component.html',
  styleUrls: ['./metadata-filter-dialog.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton, MatFormField, MatHint, MatLabel,
    MatSelect, MatOption, MatInput, MatCheckbox, TranslateModule
  ]
})
export class MetadataFilterDialogComponent {
  readonly data: MetadataFilterDialogData = inject(MAT_DIALOG_DATA);

  readonly editing = !!this.data.filter;
  readonly column = signal(this.data.filter?.column ?? this.data.fields[0]?.id ?? '');
  readonly condition = signal<MetadataFilterCondition>(
    this.data.filter?.condition ?? this.conditionsOf(this.column())[0]
  );

  readonly values = signal<string[]>(this.data.filter?.values ?? []);
  /** The first and the second value as typed, empty while there is none. */
  readonly typed = computed(() => [this.values()[0] ?? '', this.values()[1] ?? '']);

  readonly field = computed(() => this.data.fields.find(field => field.id === this.column()));
  readonly conditions = computed(() => this.conditionsOf(this.column()));
  readonly valueInput = computed(() => valuesOf(this.condition()));
  readonly numeric = computed(() => this.field()?.kind === 'number');
  /** A duration is typed as minutes and seconds, which a number input does not take. */
  readonly duration = computed(() => this.field()?.kind === 'duration');
  /** The values that can be chosen, each with whether it is. */
  readonly options = computed(() => (this.field()?.options ?? []).map(option => ({
    value: option,
    chosen: this.values().includes(option)
  })));

  /** The filter as it stands, or nothing while it is incomplete. */
  readonly result = computed((): MetadataFilter | undefined => {
    const filter = { column: this.column(), condition: this.condition(), values: this.values() };
    return this.field() && isComplete(filter) ? filter : undefined;
  });

  selectColumn(column: string): void {
    this.column.set(column);
    this.condition.set(this.conditionsOf(column)[0]);
    this.values.set([]);
  }

  selectCondition(condition: MetadataFilterCondition): void {
    // the values chosen from a list do not fit a typed condition, nor the other way round
    if (valuesOf(condition) !== this.valueInput()) this.values.set([]);
    this.condition.set(condition);
  }

  setValue(index: number, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.values.update(values => {
      const changed = [...values];
      changed[index] = value;
      return changed;
    });
  }

  toggleOption(option: string, chosen: boolean): void {
    this.values.update(values => (chosen ?
      [...values.filter(value => value !== option), option] :
      values.filter(value => value !== option)));
  }

  private conditionsOf(column: string): MetadataFilterCondition[] {
    const kind = this.data.fields.find(field => field.id === column)?.kind ?? 'text';
    return FILTER_CONDITIONS[kind];
  }
}
