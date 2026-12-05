import {
  Component, computed, inject, input, model, OnDestroy
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { MatChip, MatChipRemove, MatChipSet } from '@angular/material/chips';
import { MatIcon } from '@angular/material/icon';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subject, takeUntil } from 'rxjs';
import { MetadataFilter, MetadataFilterField } from '../../../../utils/metadata-filter.utils';
import {
  MetadataFilterDialogComponent, MetadataFilterDialogData
} from '../metadata-filter-dialog/metadata-filter-dialog.component';

/**
 * The column filters of one table of the metadata report: a chip per filter, to edit or remove it,
 * a button to add one and one to remove them all (#677).
 */
@Component({
  selector: 'studio-lite-metadata-filters',
  templateUrl: './metadata-filters.component.html',
  styleUrls: ['./metadata-filters.component.scss'],
  imports: [MatButton, MatChipSet, MatChip, MatChipRemove, MatIcon, TranslateModule]
})
export class MetadataFiltersComponent implements OnDestroy {
  private readonly dialog = inject(MatDialog);
  private readonly translateService = inject(TranslateService);
  private readonly ngUnsubscribe = new Subject<void>();

  readonly fields = input.required<MetadataFilterField[]>();
  readonly filters = model.required<MetadataFilter[]>();

  /** Each column takes one filter: a column that has one is not offered again. */
  readonly unfiltered = computed(() => this.fields()
    .filter(field => !this.filters().some(filter => filter.column === field.id)));

  readonly chips = computed(() => this.filters().map(filter => ({
    filter,
    label: this.label(filter)
  })));

  add(): void {
    this.open({ fields: this.unfiltered() }, filter => this.filters.update(filters => [...filters, filter]));
  }

  edit(edited: MetadataFilter): void {
    const fields = this.fields()
      .filter(field => field.id === edited.column || this.unfiltered().includes(field));
    this.open({ fields, filter: edited }, filter => this.filters.update(
      filters => filters.map(old => (old === edited ? filter : old))
    ));
  }

  remove(removed: MetadataFilter): void {
    this.filters.update(filters => filters.filter(filter => filter !== removed));
  }

  reset(): void {
    this.filters.set([]);
  }

  private open(data: MetadataFilterDialogData, apply: (filter: MetadataFilter) => void): void {
    this.dialog.open(MetadataFilterDialogComponent, { data, width: '440px', autoFocus: false })
      .afterClosed()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe((filter: MetadataFilter | undefined) => {
        // closed by "apply" only; Esc, a click beside it and "cancel" return nothing
        if (filter && typeof filter === 'object') apply(filter);
      });
  }

  /** "Fach: einer von Mathematik, Deutsch", in the column's name and the language of the interface. */
  private label(filter: MetadataFilter): string {
    const name = this.fields().find(field => field.id === filter.column)?.name ?? filter.column;
    const [value, to] = filter.values;
    const values = filter.values.join(', ');
    return this.translateService.instant(`metadata.filter.chips.${filter.condition}`, {
      name, value, from: value, to, values
    });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
