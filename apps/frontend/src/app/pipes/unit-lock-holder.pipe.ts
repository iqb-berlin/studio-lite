import {
  Inject, LOCALE_ID, Pipe, PipeTransform
} from '@angular/core';
import { formatDate } from '@angular/common';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { I18nService } from '../services/i18n.service';

/**
 * Who holds the lock of a unit and since when, as the text `unit-lock.held-by` takes them (#87): the lock
 * dialog names the holder with it, and the lists mark a unit someone else edits (#2387), as does the group
 * admin's table (#2416).
 */
@Pipe({
  name: 'unitLockHolder',
  standalone: true
})
export class UnitLockHolderPipe implements PipeTransform {
  constructor(
    @Inject(LOCALE_ID) private locale: string,
    private i18nService: I18nService
  ) {}

  transform(lock: UnitLockDto): { name: string; since: string } {
    return {
      name: lock.userName,
      since: formatDate(lock.acquiredAt, this.i18nService.dateTimeFormat, this.locale, this.i18nService.timeZone)
    };
  }
}
