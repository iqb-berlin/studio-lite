import { inject, Injectable, signal } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import {
  defer, EMPTY, fromEvent, merge, Observable
} from 'rxjs';
import {
  catchError, filter, switchMap, tap
} from 'rxjs/operators';
import { AppService } from './app.service';
import { LanguageService } from './language.service';
import { loginOfToken } from '../utils/token-payload.utils';
import { addressAfterLogout } from '../utils/help-page.utils';

/** In the tab's own storage: it was reloaded because another tab logged in or out, and is to say so. */
export const LOGIN_CHANGED_ELSEWHERE_KEY = 'st_login_changed_elsewhere';

/**
 * Follows a login or logout in another tab or window of the browser (#2440). They all share the
 * login in `localStorage`, so the requests of a tab carry whatever token another one stored last,
 * while its view still shows the account it was built for -- and what was saved there went out in
 * the other account's name.
 *
 * Once the stored token belongs to another login than the tab's view, or is gone, the tab is
 * reloaded at the start page: nothing of the view stays in memory, as after the automatic logout.
 * A logout counts even when the same account has logged in again by the time the tab hears of it,
 * as a tab back from the browser's cache does: its view belongs to the session that ended.
 * The question about unsaved changes is passed by: saving would happen in the new login's name.
 * The help in a tab of its own shows nothing of an account and is reloaded where it is (#2588).
 * A tab that was logged in says why it was reloaded; one that showed the login form only takes up
 * the new login. A refresh in another tab gives a new token to the same login and changes nothing.
 */
@Injectable({
  providedIn: 'root'
})
export class LoginChangeService {
  private readonly appService = inject(AppService);
  private readonly languageService = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly snackBar = inject(MatSnackBar);
  private readonly translateService = inject(TranslateService);
  // the login the tab's view belongs to: the stored one at start, then what the tab's own login or logout stores
  private readonly viewLogin = signal('');
  // the notice is to show or shown: a tab reloaded once more before it is closed is to show it again
  private readonly noticeOpen = signal(false);

  private static storedLogin(): string {
    return loginOfToken(localStorage.getItem('id_token'));
  }

  watch(): Observable<unknown> {
    return defer(() => {
      this.viewLogin.set(LoginChangeService.storedLogin());
      return merge(
        this.noticeAfterReload(),
        // Auth data loaded again for the same login changes nothing: by then another tab may have
        // stored its login, whose event is still on its way and is to find the view's login.
        this.appService.authDataChanged.pipe(tap(authData => {
          if (authData === AppService.defaultAuthData) {
            this.viewLogin.set('');
          } else if (!this.viewLogin()) {
            this.viewLogin.set(LoginChangeService.storedLogin());
          }
        })),
        // `storage` reaches the other tabs only; a key of null is the storage cleared. The modules
        // run in frames of the studio's own origin: what they do to the tab's own storage reaches
        // the tab as well, and that is no login.
        fromEvent<StorageEvent>(window, 'storage').pipe(
          filter(event => event.storageArea === localStorage),
          filter(event => event.key === 'id_token' || event.key === null),
          filter(event => (event.newValue === null && this.viewLogin() !== '') ||
            LoginChangeService.storedLogin() !== this.viewLogin()),
          tap(() => this.reload())
        )
      );
    });
  }

  private reload(): void {
    if (this.viewLogin() || this.noticeOpen()) sessionStorage.setItem(LOGIN_CHANGED_ELSEWHERE_KEY, 'true');
    this.languageService.reloadAt(
      addressAfterLogout(this.location.path(), this.router, this.languageService.homeHref())
    );
  }

  // Stays until it is closed: whoever looks at the tab later is to see it as well.
  private noticeAfterReload(): Observable<unknown> {
    if (!sessionStorage.getItem(LOGIN_CHANGED_ELSEWHERE_KEY)) return EMPTY;
    sessionStorage.removeItem(LOGIN_CHANGED_ELSEWHERE_KEY);
    this.noticeOpen.set(true);
    return this.translateService.get(['home.login-changed-elsewhere', 'close']).pipe(
      switchMap((texts: { 'home.login-changed-elsewhere': string, close: string }) => this.snackBar
        .open(texts['home.login-changed-elsewhere'], texts.close)
        .afterDismissed()),
      tap(() => this.noticeOpen.set(false)),
      // without its texts there is no notice, but the tab goes on following the login
      catchError(() => {
        this.noticeOpen.set(false);
        return EMPTY;
      })
    );
  }
}
