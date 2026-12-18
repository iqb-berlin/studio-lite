import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { DefaultUrlSerializer, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import {
  of, Subject, Subscription, throwError
} from 'rxjs';
import { LOGIN_CHANGED_ELSEWHERE_KEY, LoginChangeService } from './login-change.service';
import { AppService } from './app.service';
import { LanguageService } from './language.service';

const token = (sub: number, sid: string) => {
  const payload = btoa(JSON.stringify({ sub, sub2: 0, sid }))
    .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `header.${payload}.signature`;
};

// What another tab does to the shared storage; the event reaches every tab but the one that wrote.
const otherTabStores = (idToken: string | null) => {
  if (idToken) {
    localStorage.setItem('id_token', idToken);
  } else {
    localStorage.removeItem('id_token');
  }
  window.dispatchEvent(new StorageEvent('storage', { key: 'id_token', newValue: idToken, storageArea: localStorage }));
};

// A tab went on with the token another tab had stored, and what it saved went out in that login's name (#2440).
describe('LoginChangeService', () => {
  let authDataChanged: Subject<unknown>;
  let reloadAt: jest.Mock;
  let open: jest.Mock;
  let dismissed: Subject<void>;
  let watching: Subscription;
  let url: string;

  const watch = () => {
    watching = TestBed.inject(LoginChangeService).watch().subscribe();
  };
  const flagged = () => sessionStorage.getItem(LOGIN_CHANGED_ELSEWHERE_KEY) !== null;

  beforeEach(() => {
    authDataChanged = new Subject();
    url = '/a/5/12/editor';
    reloadAt = jest.fn();
    dismissed = new Subject();
    open = jest.fn(() => ({ afterDismissed: () => dismissed }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AppService, useValue: { authDataChanged } },
        { provide: LanguageService, useValue: { homeHref: () => '/#/home', reloadAt } },
        { provide: Location, useValue: { path: () => url } },
        { provide: Router, useValue: { parseUrl: (address: string) => new DefaultUrlSerializer().parse(address) } },
        { provide: MatSnackBar, useValue: { open } },
        {
          provide: TranslateService,
          useValue: { get: (keys: string[]) => of(Object.fromEntries(keys.map(key => [key, `[${key}]`]))) }
        }
      ]
    });
  });

  afterEach(() => {
    watching?.unsubscribe();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should reload at the start page, saying why, when another tab logs in to another account', () => {
    localStorage.setItem('id_token', token(2, 'a'));
    watch();

    otherTabStores(token(1, 'b'));

    expect(reloadAt).toHaveBeenCalledWith('/#/home');
    expect(flagged()).toBe(true);
  });

  it('should reload at the start page, saying why, when another tab logs out', () => {
    localStorage.setItem('id_token', token(2, 'a'));
    watch();

    otherTabStores(null);

    expect(reloadAt).toHaveBeenCalledWith('/#/home');
    expect(flagged()).toBe(true);
  });

  // the help in a tab of its own shows nothing of an account, and is not to lose the page read (#2588)
  it('should reload the help in a tab of its own where it is', () => {
    url = '/help?page=unit-lock.html&module=editor-a@1.0';
    localStorage.setItem('id_token', token(2, 'a'));
    watch();

    otherTabStores(null);

    expect(reloadAt).toHaveBeenCalledWith('/#/help?page=unit-lock.html&module=editor-a@1.0');
  });

  // A tab back from the browser's cache hears of both only then: its view belongs to the session that ended.
  it('should reload when another tab logs out, though the same account has logged in again since', () => {
    localStorage.setItem('id_token', token(2, 'a'));
    watch();

    localStorage.setItem('id_token', token(2, 'b'));
    window.dispatchEvent(new StorageEvent('storage', { key: 'id_token', newValue: null, storageArea: localStorage }));

    expect(reloadAt).toHaveBeenCalledWith('/#/home');
    expect(flagged()).toBe(true);
  });

  // A refresh gives the same login a new token, and another tab refreshes whenever its token runs out.
  it('should stay when another tab refreshes the token of the same login', () => {
    localStorage.setItem('id_token', token(2, 'a'));
    watch();

    otherTabStores(token(2, 'a'));

    expect(reloadAt).not.toHaveBeenCalled();
  });

  // The tab's own login stores the token without an event of its own: only a change of its view says so.
  it('should take up the login of the tab itself', () => {
    watch();
    localStorage.setItem('id_token', token(2, 'a'));
    authDataChanged.next({});

    otherTabStores(token(2, 'a'));

    expect(reloadAt).not.toHaveBeenCalled();
  });

  // Another tab's login may be stored already while its event is still on its way.
  it('should keep its login when its auth data is loaded again', () => {
    localStorage.setItem('id_token', token(2, 'a'));
    watch();

    localStorage.setItem('id_token', token(1, 'b'));
    authDataChanged.next({ userId: 2 });
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'id_token',
      newValue: token(1, 'b'),
      storageArea: localStorage
    }));

    expect(reloadAt).toHaveBeenCalledWith('/#/home');
    expect(flagged()).toBe(true);
  });

  it('should be without a login after its own logout', () => {
    localStorage.setItem('id_token', token(2, 'a'));
    watch();
    localStorage.removeItem('id_token');
    authDataChanged.next(AppService.defaultAuthData);

    otherTabStores(token(2, 'b'));

    expect(reloadAt).toHaveBeenCalled();
    expect(flagged()).toBe(false);
  });

  // A module clears its storage: it runs in a frame of the studio's own origin, and the event reaches the tab.
  it('should stay when the storage of the tab itself is cleared', () => {
    localStorage.setItem('id_token', token(2, 'a'));
    watch();

    window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null, storageArea: sessionStorage }));

    expect(reloadAt).not.toHaveBeenCalled();
  });

  // The login form had nothing to lose; it only takes up the new login.
  it('should reload a tab without a login silently', () => {
    watch();

    otherTabStores(token(1, 'b'));

    expect(reloadAt).toHaveBeenCalled();
    expect(flagged()).toBe(false);
  });

  it('should say why it was reloaded until the notice is closed', () => {
    sessionStorage.setItem(LOGIN_CHANGED_ELSEWHERE_KEY, 'true');
    watch();

    expect(open).toHaveBeenCalledWith('[home.login-changed-elsewhere]', '[close]');
    expect(flagged()).toBe(false);
  });

  it('should go on following the login when the texts of the notice cannot be loaded', () => {
    sessionStorage.setItem(LOGIN_CHANGED_ELSEWHERE_KEY, 'true');
    TestBed.overrideProvider(TranslateService, { useValue: { get: () => throwError(() => new Error('offline')) } });
    watch();

    otherTabStores(token(1, 'b'));

    expect(reloadAt).toHaveBeenCalled();
    expect(flagged()).toBe(false);
  });

  // Another tab logs out and then in: the reload after the logout must not lose the notice at the login.
  it('should say it again after another reload while the notice is open', () => {
    sessionStorage.setItem(LOGIN_CHANGED_ELSEWHERE_KEY, 'true');
    watch();

    otherTabStores(token(1, 'b'));
    expect(flagged()).toBe(true);

    sessionStorage.clear();
    dismissed.next();
    otherTabStores(token(2, 'c'));
    expect(flagged()).toBe(false);
  });
});
