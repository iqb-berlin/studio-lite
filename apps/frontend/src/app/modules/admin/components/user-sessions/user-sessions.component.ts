import {
  Component, computed, inject, Signal
} from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  MAT_DIALOG_DATA, MatDialogActions, MatDialogClose, MatDialogContent, MatDialogTitle
} from '@angular/material/dialog';
import { MatButton } from '@angular/material/button';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { UserSessionInfoDto } from '@studio-lite-lib/api-dto';
import { I18nService } from '../../../../services/i18n.service';
import { tokenPayload } from '../../../../utils/token-payload.utils';

/** The account whose sessions the dialog shows, and what ending one of them means to the list. */
export interface UserSessionsData {
  name: string;
  // Follows the list's poll, so that a state does not go stale while the dialog is open.
  sessions: Signal<UserSessionInfoDto[]>;
  end: (session: UserSessionInfoDto) => void;
}

function lastActivityMs(session: UserSessionInfoDto): number {
  return session.lastActivity ? new Date(session.lastActivity).getTime() : 0;
}

/**
 * Every session of one account, the latest first, each with the button that ends it (#2508). The list
 * draws the active and the passive ones as one dot each, so this is where a single one can be picked.
 * Which session belongs to which device it cannot say; the last activity is all there is to go by.
 *
 * The session the administrator works in is named, not offered: ending it is what logging out is for.
 */
@Component({
  selector: 'studio-lite-user-sessions',
  templateUrl: './user-sessions.component.html',
  styleUrls: ['./user-sessions.component.scss'],
  imports: [
    MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton, DatePipe, TranslateModule
  ]
})
export class UserSessionsComponent {
  private readonly data: UserSessionsData = inject(MAT_DIALOG_DATA);
  readonly title: string = inject(TranslateService).instant('user.sessions-of', { name: this.data.name });
  readonly dateFormat = inject(I18nService).shortDateTimeFormat;
  readonly ownSessionId = tokenPayload(localStorage.getItem('id_token'))?.sid;
  readonly sessions = computed(() => [...this.data.sessions()]
    .sort((a, b) => lastActivityMs(b) - lastActivityMs(a)));

  end(session: UserSessionInfoDto): void {
    this.data.end(session);
  }
}
