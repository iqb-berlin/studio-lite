import {
  Inject, LOCALE_ID, Pipe, PipeTransform
} from '@angular/core';
import { formatDate } from '@angular/common';
import { SessionActivityStatus, UserSessionInfoDto } from '@studio-lite-lib/api-dto';
import { I18nService } from '../services/i18n.service';

export const SESSION_TIMES_SHOWN = 10;

export interface SessionSummary {
  count: number;
  // The last activity of the most recent sessions, newest first, one per line.
  times: string;
  // Sessions not listed in times.
  more: number;
}

/**
 * The active or the passive sessions of one account, each group drawn as a single dot. An account
 * that logs in from many separate storages -- pool computers, private windows, scripts against the
 * API -- collects one session per login, and a dot for each of them squeezed the cell into slivers
 * (#2150, #2282). The tooltip lists the most recent ones; a longer list would outgrow the window.
 */
@Pipe({
  name: 'sessionSummary',
  standalone: true
})
export class SessionSummaryPipe implements PipeTransform {
  constructor(
    @Inject(LOCALE_ID) private locale: string,
    private i18nService: I18nService
  ) {}

  transform(sessions: UserSessionInfoDto[] | undefined, status: SessionActivityStatus): SessionSummary {
    const matching = (sessions || []).filter(session => session.activityStatus === status);
    const shown = matching
      .filter(session => !!session.lastActivity)
      .map(session => new Date(session.lastActivity as Date))
      .sort((a, b) => b.getTime() - a.getTime())
      .slice(0, SESSION_TIMES_SHOWN);
    return {
      count: matching.length,
      times: shown.map(time => formatDate(time, this.i18nService.shortDateTimeFormat, this.locale)).join('\n'),
      more: matching.length - shown.length
    };
  }
}
