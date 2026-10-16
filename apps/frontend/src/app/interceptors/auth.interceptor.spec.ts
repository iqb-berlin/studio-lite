import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import {
  HttpClient,
  HttpContext,
  HttpErrorResponse,
  HTTP_INTERCEPTORS,
  provideHttpClient,
  withInterceptorsFromDi
} from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { of, Subject, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { SESSION_ENDED_MESSAGE } from '@studio-lite/shared-code';
import { AppService } from '../services/app.service';
import { BackendService } from '../services/backend.service';
import { AppHttpError } from '../classes/app-http-error.class';
import { AuthInterceptor } from './auth.interceptor';
import {
  authRequestContext, backgroundRequestContext, ERRORS_SHOWN_BY_CALLER, logoutContext, tokenRefreshContext
} from './request-classification';

describe('AuthInterceptor', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let appServiceSpy: { addErrorMessage: jest.Mock, serverTimeOffset: number };
  let backendServiceSpy: { refresh: jest.Mock, logout: jest.Mock };
  let routerSpy: { navigate: jest.Mock };

  beforeEach(() => {
    appServiceSpy = {
      addErrorMessage: jest.fn(),
      serverTimeOffset: 0
    };
    backendServiceSpy = {
      refresh: jest.fn(),
      logout: jest.fn()
    };
    routerSpy = {
      navigate: jest.fn().mockResolvedValue(true)
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        {
          provide: 'APP_VERSION',
          useValue: '0.0.0'
        },
        {
          provide: AppService,
          useValue: appServiceSpy as Partial<AppService>
        },
        {
          provide: BackendService,
          useValue: backendServiceSpy
        },
        {
          provide: Router,
          useValue: routerSpy
        },
        {
          provide: HTTP_INTERCEPTORS,
          useClass: AuthInterceptor,
          multi: true
        }
      ]
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);

    localStorage.removeItem('id_token');
  });

  afterEach(() => {
    httpMock.verify();
    // The interceptor coordinates refreshes across tabs through localStorage; leaving
    // either key behind makes the next test take the "another tab is refreshing" branch.
    localStorage.removeItem('id_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('st_refresh_lock');
    jest.clearAllMocks();
  });

  it('adds Authorization and app-version headers when token exists', () => {
    localStorage.setItem('id_token', 'token-123');

    httpClient.get('/test').subscribe();

    const req = httpMock.expectOne('/test');
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-123');
    expect(req.request.headers.get('app-version')).toBe('0.0.0');
    req.flush({});
  });

  it('adds only app-version header when token does not exist', () => {
    httpClient.get('/test-no-token').subscribe();

    const req = httpMock.expectOne('/test-no-token');
    expect(req.request.headers.get('Authorization')).toBeNull();
    expect(req.request.headers.get('app-version')).toBe('0.0.0');
    req.flush({});
  });

  it('updates the server time offset when the Date header shows real clock skew', () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1000000);

    httpClient.get('/skewed').subscribe();
    const req = httpMock.expectOne('/skewed');
    req.flush({}, { headers: { Date: new Date(1000000 + 60000).toUTCString() } });

    expect(appServiceSpy.serverTimeOffset).toBe(60000);
    nowSpy.mockRestore();
  });

  it('ignores Date header changes within the jitter deadband', () => {
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(1000000);
    appServiceSpy.serverTimeOffset = 60000;

    httpClient.get('/jitter').subscribe();
    const req = httpMock.expectOne('/jitter');
    req.flush({}, { headers: { Date: new Date(1000000 + 61000).toUTCString() } });

    expect(appServiceSpy.serverTimeOffset).toBe(60000);
    nowSpy.mockRestore();
  });

  it('reports errors with method and url on error responses', () => {
    httpClient.get('/boom').subscribe({
      error: () => {
        // error is expected
      }
    });

    const req = httpMock.expectOne('/boom');
    req.flush('boom', { status: 500, statusText: 'Server Error' });

    expect(appServiceSpy.addErrorMessage).toHaveBeenCalled();
    const errorArg = appServiceSpy.addErrorMessage.mock.calls[0][0];
    expect(errorArg).toBeInstanceOf(AppHttpError);
    expect(errorArg.method).toBe('GET');
    expect(errorArg.urlWithParams).toBe('/boom');
  });

  it('should attempt to refresh token on 401 error', () => {
    localStorage.setItem('refresh_token', 'old-refresh');

    backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'new-aceess', refreshToken: 'new-refresh' }));

    httpClient.get('/data').subscribe();
    const reqs = httpMock.match('/data');
    expect(reqs.length).toBe(1);
    reqs[0].flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(backendServiceSpy.refresh).toHaveBeenCalledWith('old-refresh');

    // Should retry the request with new token
    const retryReqs = httpMock.match('/data');
    expect(retryReqs.length).toBe(1);
    expect(retryReqs[0].request.headers.get('Authorization')).toBe('Bearer new-aceess');
    retryReqs[0].flush({});
  });

  it('should logout and redirect to login if the server refuses the refresh token', () => {
    localStorage.setItem('refresh_token', 'old-refresh');
    backendServiceSpy.refresh.mockReturnValue(of(null));

    httpClient.get('/data').subscribe({ error: () => {} });
    const reqs = httpMock.match('/data');
    expect(reqs.length).toBe(1);
    reqs[0].flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(backendServiceSpy.logout).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
  });

  // Logging out without reaching the server left the session behind, resumable by a token no
  // browser held any more (#2110).
  it('should keep the tokens and fail the waiting requests when the refresh gets no answer', () => {
    localStorage.setItem('id_token', 'old-access');
    localStorage.setItem('refresh_token', 'old-refresh');
    const refresh$ = new Subject<{ accessToken: string, refreshToken: string } | null>();
    backendServiceSpy.refresh.mockReturnValue(refresh$);
    const failedWith: { first?: number, second?: number } = {};

    httpClient.get('/first').subscribe({ error: err => { failedWith.first = err.status; } });
    httpClient.get('/second').subscribe({ error: err => { failedWith.second = err.status; } });
    httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    refresh$.error(new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }));

    expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(1);
    expect(backendServiceSpy.logout).not.toHaveBeenCalled();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
    expect(localStorage.getItem('id_token')).toBe('old-access');
    expect(localStorage.getItem('refresh_token')).toBe('old-refresh');
    expect(localStorage.getItem('st_refresh_lock')).toBeNull();
    expect(failedWith).toEqual({ first: 0, second: 0 });
  });

  // A failed refresh is over once it has failed: the next request that finds the token expired
  // refreshes again instead of getting the old failure (#2110).
  it('should refresh again for the next request after a refresh that got no answer', () => {
    localStorage.setItem('id_token', 'old-access');
    localStorage.setItem('refresh_token', 'old-refresh');
    backendServiceSpy.refresh
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' })))
      .mockReturnValueOnce(of({ accessToken: 'new-access', refreshToken: 'new-refresh' }));

    httpClient.get('/first').subscribe({ error: () => {} });
    httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpClient.get('/second').subscribe({ error: () => {} });
    httpMock.expectOne('/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(2);
    const repeated = httpMock.expectOne('/second');
    expect(repeated.request.headers.get('Authorization')).toBe('Bearer new-access');
    repeated.flush({});
  });

  // Another tab won the race for the refresh and stored its pair: the session goes on under it,
  // instead of this tab ending it for all of them (#2110).
  it('should go on with the pair another tab stored when the refresh is refused', () => {
    localStorage.setItem('id_token', 'old-access');
    localStorage.setItem('refresh_token', 'old-refresh');
    const refresh$ = new Subject<{ accessToken: string, refreshToken: string } | null>();
    backendServiceSpy.refresh.mockReturnValue(refresh$);

    httpClient.get('/data').subscribe({ error: () => {} });
    httpMock.expectOne('/data').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    localStorage.setItem('id_token', 'other-tab-access');
    localStorage.setItem('refresh_token', 'other-tab-refresh');
    refresh$.next(null);
    refresh$.complete();

    const repeated = httpMock.expectOne('/data');
    expect(repeated.request.headers.get('Authorization')).toBe('Bearer other-tab-access');
    repeated.flush({});
    expect(backendServiceSpy.logout).not.toHaveBeenCalled();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  // A component that cancels its request -- a second click, leaving the view -- used to abort the
  // refresh that request had started: the server exchanged the token, the answer was thrown away, and
  // the tab waited for that refresh for good (#2110).
  it('should finish a refresh whose request was cancelled meanwhile', () => {
    localStorage.setItem('id_token', 'old-access');
    localStorage.setItem('refresh_token', 'old-refresh');
    const refresh$ = new Subject<{ accessToken: string, refreshToken: string } | null>();
    backendServiceSpy.refresh.mockReturnValue(refresh$);

    const cancelled = httpClient.get('/first').subscribe({ error: () => {} });
    httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    cancelled.unsubscribe();
    refresh$.next({ accessToken: 'new-access', refreshToken: 'new-refresh' });
    refresh$.complete();

    expect(localStorage.getItem('id_token')).toBe('new-access');
    expect(localStorage.getItem('refresh_token')).toBe('new-refresh');
    expect(localStorage.getItem('st_refresh_lock')).toBeNull();
    let answered = false;
    httpClient.get('/second').subscribe(() => { answered = true; });
    const later = httpMock.expectOne('/second');
    expect(later.request.headers.get('Authorization')).toBe('Bearer new-access');
    later.flush({});
    expect(answered).toBe(true);
    expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(1);
  });

  // The requests that waited for a refused refresh used to hang until a later refresh of the tab
  // resumed them, possibly under the token of another account (#2110).
  it('should fail the waiting requests too when the server refuses the refresh token', () => {
    localStorage.setItem('refresh_token', 'old-refresh');
    const refresh$ = new Subject<{ accessToken: string, refreshToken: string } | null>();
    backendServiceSpy.refresh.mockReturnValue(refresh$);
    const failed: string[] = [];

    httpClient.get('/first').subscribe({ error: () => failed.push('first') });
    httpClient.get('/second').subscribe({ error: () => failed.push('second') });
    httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    refresh$.next(null);
    refresh$.complete();

    expect(backendServiceSpy.logout).toHaveBeenCalledTimes(1);
    expect(failed).toEqual(['first', 'second']);
  });

  // A tab reloaded while refreshing leaves its lock behind, and every request of the reloaded page
  // waits for it. A second refresh with the same token would be refused and log out (#2110).
  it('should refresh once when several requests stop waiting for a lock left behind', fakeAsync(() => {
    localStorage.setItem('id_token', 'old-access');
    localStorage.setItem('refresh_token', 'old-refresh');
    localStorage.setItem('st_refresh_lock', Date.now().toString());
    const refresh$ = new Subject<{ accessToken: string, refreshToken: string } | null>();
    backendServiceSpy.refresh.mockReturnValue(refresh$);

    httpClient.get('/first').subscribe({ error: () => {} });
    httpClient.get('/second').subscribe({ error: () => {} });
    httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    tick(5000);
    refresh$.next({ accessToken: 'new-access', refreshToken: 'new-refresh' });
    refresh$.complete();

    expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(1);
    [httpMock.expectOne('/first'), httpMock.expectOne('/second')].forEach(repeated => {
      expect(repeated.request.headers.get('Authorization')).toBe('Bearer new-access');
      repeated.flush({});
    });
    expect(backendServiceSpy.logout).not.toHaveBeenCalled();
  }));

  // Storage events reach only the other tabs: a request still waiting when this tab's own refresh has
  // ended takes the stored token instead of exchanging it once more (#2110).
  it('should take the token of an own refresh that ended while the request waited', fakeAsync(() => {
    localStorage.setItem('id_token', 'old-access');
    localStorage.setItem('refresh_token', 'old-refresh');
    localStorage.setItem('st_refresh_lock', Date.now().toString());
    backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'new-access', refreshToken: 'new-refresh' }));

    httpClient.get('/first').subscribe({ error: () => {} });
    httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    tick(1000);
    httpClient.get('/second').subscribe({ error: () => {} });
    httpMock.expectOne('/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    tick(4000);
    httpMock.expectOne('/first').flush({});
    tick(1000);

    expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(1);
    const repeated = httpMock.expectOne('/second');
    expect(repeated.request.headers.get('Authorization')).toBe('Bearer new-access');
    repeated.flush({});
  }));

  // Since #1706 the API answers missing access with 403, so the refresh and the second attempt that
  // a 401 set off (#1694) no longer happen at all.
  it('should report a 403 as it is, without refreshing the token or repeating the request', () => {
    localStorage.setItem('refresh_token', 'old-refresh');

    httpClient.get('/workspaces/7').subscribe({ error: () => {} });
    httpMock.expectOne('/workspaces/7').flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    httpMock.expectNone('/workspaces/7');
    expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
    expect(backendServiceSpy.logout).not.toHaveBeenCalled();
    expect(appServiceSpy.addErrorMessage).toHaveBeenCalledTimes(1);
    expect((appServiceSpy.addErrorMessage.mock.calls[0][0] as AppHttpError).status).toBe(403);
  });

  // The gateway in front (iqb-gate) refuses an automated browser or an unconfirmed person; its library
  // has already told the person why, so the studio's banner stays out of it
  describe('a request the gateway refused', () => {
    it('should not report a refusal of an automated browser', () => {
      httpClient.get('/api/workspaces/7').subscribe({ error: () => {} });
      httpMock.expectOne('/api/workspaces/7')
        .flush({ code: 'automation-detected' }, { status: 403, statusText: 'Forbidden' });

      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
    });

    it('should not report a challenge that was not solved', () => {
      httpClient.put('/api/workspaces/7', {}).subscribe({ error: () => {} });
      httpMock.expectOne('/api/workspaces/7')
        .flush({ code: 'human-verification-required' }, { status: 428, statusText: 'Precondition Required' });

      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
    });

    it('should not report a refusal of the request repeated after a token refresh', () => {
      localStorage.setItem('refresh_token', 'old-refresh');
      backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'new-access', refreshToken: 'new-refresh' }));

      httpClient.get('/api/workspaces/7').subscribe({ error: () => {} });
      httpMock.expectOne('/api/workspaces/7').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      httpMock.expectOne('/api/workspaces/7')
        .flush({ code: 'automation-detected' }, { status: 403, statusText: 'Forbidden' });

      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
    });
  });

  // The library of the gateway (iqb-gate) fetches its challenge and hands in the solution itself, and
  // answers their failures in its own dialog
  describe('a request of the gateway itself', () => {
    it('should send it without the studio\'s token', () => {
      localStorage.setItem('id_token', 'token-123');

      httpClient.get('/.iqb-gate/challenge').subscribe();

      const req = httpMock.expectOne('/.iqb-gate/challenge');
      expect(req.request.headers.get('Authorization')).toBeNull();
      expect(req.request.headers.get('app-version')).toBeNull();
      req.flush({});
    });

    it('should neither report its failure nor refresh the token for it', () => {
      localStorage.setItem('refresh_token', 'old-refresh');
      let failed = false;

      httpClient.post('/.iqb-gate/verify', {}).subscribe({ error: () => { failed = true; } });
      httpMock.expectOne('/.iqb-gate/verify').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      httpClient.get('/.iqb-gate/challenge').subscribe({ error: () => {} });
      httpMock.expectOne('/.iqb-gate/challenge')
        .flush('Too Many Requests', { status: 429, statusText: 'Too Many Requests' });

      expect(failed).toBe(true);
      expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
    });

    it('should treat a path that only begins like the gateway\'s as the studio\'s', () => {
      httpClient.get('/.iqb-gateway').subscribe({ error: () => {} });
      httpMock.expectOne('/.iqb-gateway').flush('boom', { status: 500, statusText: 'Server Error' });

      expect(appServiceSpy.addErrorMessage).toHaveBeenCalledTimes(1);
    });
  });

  // A refresh that worked says the session is fine. If the repeated request still fails, that
  // failure belongs to the request, not to the session: the API answers missing workspace access
  // with 401 as well, and opening a unit in a foreign workspace used to log the user out (#1694).
  describe('when the refresh succeeds but the repeated request fails', () => {
    // A 401 that outlives a fresh token cannot mean "not logged in", so it is shown as the
    // missing permission it is; any other status is shown as it came.
    [
      {
        status: 401, statusText: 'Unauthorized', shownAs: 403, reason: 'no access to the workspace'
      },
      {
        status: 500, statusText: 'Server Error', shownAs: 500, reason: 'an unrelated server error'
      }
    ].forEach(({
      status, statusText, shownAs, reason
    }) => {
      it(`should keep the session, hand the ${status} to the caller and show a ${shownAs} (${reason})`, () => {
        localStorage.setItem('refresh_token', 'old-refresh');
        backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'new-access', refreshToken: 'new-refresh' }));
        let receivedStatus: number | undefined;

        httpClient.get('/data').subscribe({ error: err => { receivedStatus = err.status; } });
        httpMock.expectOne('/data').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
        httpMock.expectOne('/data').flush('failed again', { status, statusText });

        expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(1);
        expect(backendServiceSpy.logout).not.toHaveBeenCalled();
        expect(routerSpy.navigate).not.toHaveBeenCalled();
        expect(receivedStatus).toBe(status);
        expect(localStorage.getItem('id_token')).toBe('new-access');
        expect(appServiceSpy.addErrorMessage).toHaveBeenCalledTimes(1);
        const shown = appServiceSpy.addErrorMessage.mock.calls[0][0] as AppHttpError;
        expect(shown.status).toBe(shownAs);
        expect(shown.method).toBe('GET');
        expect(shown.urlWithParams).toBe('/data');
      });
    });

    // A new password or a logout elsewhere ended the session between the refresh and the
    // repetition. That is no missing permission: the tab leaves as after a refused refresh (#2115).
    it('should end the session when the repeated request finds it ended (#2115)', () => {
      localStorage.setItem('refresh_token', 'old-refresh');
      backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'new-access', refreshToken: 'new-refresh' }));
      let receivedStatus: number | undefined;

      httpClient.get('/data').subscribe({ error: err => { receivedStatus = err.status; } });
      httpMock.expectOne('/data').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      httpMock.expectOne('/data')
        .flush({ statusCode: 401, message: SESSION_ENDED_MESSAGE }, { status: 401, statusText: 'Unauthorized' });

      expect(backendServiceSpy.logout).toHaveBeenCalledTimes(1);
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
      expect(receivedStatus).toBe(401);
    });

    // Several requests fail at once when a page opens. Only the first refreshes; the others wait
    // for its token and are repeated from a different branch, which has to behave the same.
    it('should keep the session for a request that waited for the refresh of another', () => {
      localStorage.setItem('refresh_token', 'old-refresh');
      const refresh$ = new Subject<{ accessToken: string, refreshToken: string }>();
      backendServiceSpy.refresh.mockReturnValue(refresh$);

      httpClient.get('/first').subscribe({ error: () => {} });
      httpClient.get('/second').subscribe({ error: () => {} });
      httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      httpMock.expectOne('/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      refresh$.next({ accessToken: 'new-access', refreshToken: 'new-refresh' });
      refresh$.complete();
      httpMock.expectOne('/first').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      httpMock.expectOne('/second').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

      expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(1);
      expect(backendServiceSpy.logout).not.toHaveBeenCalled();
      expect(appServiceSpy.addErrorMessage).toHaveBeenCalledTimes(2);
      appServiceSpy.addErrorMessage.mock.calls
        .forEach(([shown]: [AppHttpError]) => expect(shown.status).toBe(403));
    });

    // Another tab holds the lock and hands over its token through a storage event. If the request
    // then still fails, that is the request's doing -- falling back to a refresh of our own would
    // only rotate the token again and send the same request a third time.
    it('should not refresh on its own when the token of another tab does not help either', () => {
      localStorage.setItem('id_token', 'old-access');
      localStorage.setItem('refresh_token', 'old-refresh');
      localStorage.setItem('st_refresh_lock', Date.now().toString());

      httpClient.get('/data').subscribe({ error: () => {} });
      httpMock.expectOne('/data').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
      window.dispatchEvent(new StorageEvent('storage', { key: 'id_token', newValue: 'other-tab-access' }));
      const repeated = httpMock.expectOne('/data');
      expect(repeated.request.headers.get('Authorization')).toBe('Bearer other-tab-access');
      repeated.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

      expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
      expect(backendServiceSpy.logout).not.toHaveBeenCalled();
      expect(appServiceSpy.addErrorMessage).toHaveBeenCalledTimes(1);
      expect((appServiceSpy.addErrorMessage.mock.calls[0][0] as AppHttpError).status).toBe(403);
    });
  });

  // Tabs of one browser share the tokens. While one of them refreshes, it holds a lock in localStorage.
  describe('when another tab holds the refresh lock', () => {
    beforeEach(() => {
      localStorage.setItem('id_token', 'old-access');
      localStorage.setItem('refresh_token', 'old-refresh');
      httpClient.get('/data').subscribe({ error: () => {} });
      localStorage.setItem('st_refresh_lock', Date.now().toString());
    });

    it('should repeat the request at once with the token the other tab has already stored', () => {
      localStorage.setItem('id_token', 'other-tab-access');
      httpMock.expectOne('/data').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

      const repeated = httpMock.expectOne('/data');
      expect(repeated.request.headers.get('Authorization')).toBe('Bearer other-tab-access');
      repeated.flush({});
      expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
    });

    it('should refresh on its own when the other tab hands over no token in time', fakeAsync(() => {
      backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'own-access', refreshToken: 'own-refresh' }));
      httpMock.expectOne('/data').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

      tick(1000);
      expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
      tick(4000);

      expect(backendServiceSpy.refresh).toHaveBeenCalledWith('old-refresh');
      httpMock.expectOne('/data').flush({});
    }));
  });

  it('should end the session when a request expires and there is no refresh token', () => {
    let receivedStatus: number | undefined;
    httpClient.get('/data').subscribe({ error: err => { receivedStatus = err.status; } });

    httpMock.expectOne('/data').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
    expect(backendServiceSpy.logout).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/home']);
    expect(receivedStatus).toBe(401);
  });

  // The classification comes from the call site, not from the URL. Every case below uses
  // the same neutral URL on purpose: a URL-matching interceptor would have to fail these.
  describe('request classification', () => {
    const expire = (context?: HttpContext): void => {
      httpClient.post('/neutral', {}, context ? { context } : {}).subscribe({ error: () => {} });
      httpMock.expectOne('/neutral').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
    };

    it('should refresh the token for an unmarked request that expires', () => {
      localStorage.setItem('refresh_token', 'old-refresh');
      backendServiceSpy.refresh.mockReturnValue(of(null));

      expire();

      expect(backendServiceSpy.refresh).toHaveBeenCalled();
    });

    // A background request is not exempt from the refresh: the liveness ping runs on a
    // timer past the access token's lifetime, and its 401 is exactly what has to renew it.
    it('should refresh the token for a background request that expires', () => {
      localStorage.setItem('refresh_token', 'old-refresh');
      backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'new', refreshToken: 'new-r' }));

      httpClient.post('/neutral', {}, { context: backgroundRequestContext() }).subscribe();
      httpMock.expectOne('/neutral').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

      expect(backendServiceSpy.refresh).toHaveBeenCalled();
      httpMock.expectOne('/neutral').flush({});
      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
    });

    // Errors other than 401 are faults, not expiry, and stay visible.
    it('should report a background request that fails for another reason', () => {
      httpClient.post('/neutral', {}, { context: backgroundRequestContext() })
        .subscribe({ error: () => {} });

      httpMock.expectOne('/neutral').flush('boom', { status: 500, statusText: 'Server Error' });

      expect(appServiceSpy.addErrorMessage).toHaveBeenCalled();
    });

    it('should not try to refresh a token for an auth request', () => {
      localStorage.setItem('refresh_token', 'old-refresh');

      expire(authRequestContext());

      expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
      // A rejected login is a real answer, so the user has to see it.
      expect(appServiceSpy.addErrorMessage).toHaveBeenCalled();
    });

    // Both flags together are the only combination the 401 suppression can reach: the
    // request skips the refresh, so it falls through to the error path, and being
    // unattended it must not raise a message there.
    it('should neither refresh nor report for the token refresh itself', () => {
      localStorage.setItem('refresh_token', 'old-refresh');

      expire(tokenRefreshContext());

      expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
    });

    it('should neither refresh nor report for a logout', () => {
      localStorage.setItem('refresh_token', 'old-refresh');

      expire(logoutContext());

      expect(backendServiceSpy.refresh).not.toHaveBeenCalled();
      expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
    });

    // The module upload says in the row of a file that a newer version is installed (#2268).
    describe('with an error status the caller shows itself', () => {
      const shownByCaller = (): HttpContext => new HttpContext().set(ERRORS_SHOWN_BY_CALLER, [409]);

      it('should not report that status, but any other', () => {
        httpClient.post('/upload', {}, { context: shownByCaller() }).subscribe({ error: () => {} });
        httpMock.expectOne('/upload').flush('Conflict', { status: 409, statusText: 'Conflict' });
        expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();

        httpClient.post('/upload', {}, { context: shownByCaller() }).subscribe({ error: () => {} });
        httpMock.expectOne('/upload').flush('boom', { status: 500, statusText: 'Server Error' });
        expect(appServiceSpy.addErrorMessage).toHaveBeenCalledTimes(1);
      });

      it('should not report that status either when the request was repeated under a fresh token', () => {
        localStorage.setItem('refresh_token', 'old-refresh');
        backendServiceSpy.refresh.mockReturnValue(of({ accessToken: 'new-access', refreshToken: 'new-refresh' }));

        httpClient.post('/upload', {}, { context: shownByCaller() }).subscribe({ error: () => {} });
        httpMock.expectOne('/upload').flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
        httpMock.expectOne('/upload').flush('Conflict', { status: 409, statusText: 'Conflict' });

        expect(backendServiceSpy.refresh).toHaveBeenCalledTimes(1);
        expect(appServiceSpy.addErrorMessage).not.toHaveBeenCalled();
      });
    });
  });
});
