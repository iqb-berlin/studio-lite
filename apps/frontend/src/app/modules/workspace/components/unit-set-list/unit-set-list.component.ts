import {
  Component, computed, inject, input, linkedSignal, output, signal
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { byText } from '@studio-lite/shared-code';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { I18nService } from '../../../../services/i18n.service';

/** An entry of the list: a unit group or a review. */
export interface UnitSetListItem<Id extends string | number = string | number> {
  id: Id;
  name: string;
  /** How many units it holds. */
  count: number;
  createdAt?: Date | string;
  changedAt?: Date | string;
}

/** What the list can be sorted by. */
export type UnitSetSortField = 'name' | 'changedAt' | 'createdAt';
type UnitSetDateField = Exclude<UnitSetSortField, 'name'>;

const time = (date?: Date | string): number => (date ? new Date(date).getTime() : 0);

/**
 * The list on the left of the unit groups and the reviews: a search, a bar to sort by, and per entry its name
 * with the number of its units beside it and, where it has them, the dates below. Each entry is a button, so
 * that it can be chosen with the keyboard too; whether another may be chosen now, the page decides.
 */
@Component({
  selector: 'studio-lite-unit-set-list',
  templateUrl: './unit-set-list.component.html',
  styleUrls: ['./unit-set-list.component.scss'],
  imports: [SearchFilterComponent, MatTooltip, DatePipe, TranslateModule]
})
export class UnitSetListComponent<Id extends string | number> {
  private static readonly sortLabels: Record<UnitSetSortField, string> = {
    name: 'review.name',
    changedAt: 'review.changedAt',
    createdAt: 'review.createdAt'
  };

  private static readonly dateLabels: Record<UnitSetDateField, string> = {
    changedAt: 'workspace.unit-set-changed',
    createdAt: 'workspace.unit-set-created'
  };

  readonly items = input<UnitSetListItem<Id>[]>([]);
  /** The id of the entry chosen. */
  readonly selected = input<Id | null>(null);
  /** The placeholder of the search. */
  readonly searchTitle = input('');
  /** What the bar above the list offers to sort by. */
  readonly sortFields = input<UnitSetSortField[]>(['name']);
  /** An entry clicked: the id of the one to choose. */
  readonly choose = output<Id>();

  readonly i18nService = inject(I18nService);
  readonly sortLabels = UnitSetListComponent.sortLabels;
  // Emptied with the list: the search field goes with it, and one that came back empty would hide what it found.
  private readonly searchTerm = linkedSignal({ source: () => this.items().length > 0, computation: () => '' });
  readonly sort = signal<{ field: UnitSetSortField; ascending: boolean }>({ field: 'name', ascending: true });

  /** The entries found by the search, in the order chosen, each with the dates it shows, the sorted one first. */
  readonly shown = computed(() => {
    const { field, ascending } = this.sort();
    const dateFields: UnitSetDateField[] = field === 'createdAt' ?
      ['createdAt', 'changedAt'] :
      ['changedAt', 'createdAt'];
    const compare = field === 'name' ?
      byText<UnitSetListItem<Id>>(item => item.name) :
      (a: UnitSetListItem<Id>, b: UnitSetListItem<Id>) => time(a[field]) - time(b[field]);
    const found = this.items()
      .filter(item => item.name.toLowerCase().includes(this.searchTerm()))
      .sort(compare);
    if (!ascending) found.reverse();
    return found.map(item => ({
      item,
      dates: dateFields
        .filter(dateField => !!item[dateField])
        .map(dateField => ({ label: UnitSetListComponent.dateLabels[dateField], date: item[dateField] })),
      // spoken after the number, which alone would say nothing
      countLabel: item.count === 1 ? 'workspace.unit-set-unit' : 'workspace.unit-set-units'
    }));
  });

  search(term: string): void {
    this.searchTerm.set(term.trim().toLowerCase());
  }

  /** Sorts by the field; by the one sorted by already, the other way round. */
  sortBy(field: UnitSetSortField): void {
    this.sort.update(sort => ({ field, ascending: sort.field === field ? !sort.ascending : true }));
  }
}
