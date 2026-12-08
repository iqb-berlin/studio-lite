import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { AuthDataDto } from '@studio-lite-lib/api-dto';
import { BackendService } from './backend.service';
import { AppService } from './app.service';
import { IS_BACKGROUND_REQUEST, SKIP_TOKEN_REFRESH } from '../interceptors/request-classification';

describe('BackendService', () => {
  let service: BackendService;
  let httpMock: HttpTestingController;
  let appService: jest.Mocked<AppService>;
  const serverUrl = 'http://test-server/api/';

  beforeEach(() => {
    const appServiceMock = {
      authData: AppService.defaultAuthData
    };

    TestBed.configureTestingModule({
      providers: [
        BackendService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: 'SERVER_URL', useValue: serverUrl },
        { provide: AppService, useValue: appServiceMock }
      ]
    });

    service = TestBed.inject(BackendService);
    httpMock = TestBed.inject(HttpTestingController);
    appService = TestBed.inject(AppService) as jest.Mocked<AppService>;
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  describe('login', () => {
    it('should login successfully with valid credentials', done => {
      const mockLoginResponse = { accessToken: 'test-token-123', refreshToken: 'refresh-token-123' };
      const mockAuthData: AuthDataDto = {
        userId: 1,
        userName: 'testUser',
        userLongName: 'Test User',
        isAdmin: false,
        workspaces: [],
        reviews: []
      };

      service.login('testUser', 'password', false).subscribe(result => {
        expect(result).toBe(true);
        expect(localStorage.getItem('id_token')).toBe(mockLoginResponse.accessToken);
        expect(localStorage.getItem('refresh_token')).toBe(mockLoginResponse.refreshToken);
        expect(appService.authData).toEqual(mockAuthData);
        done();
      });

      const loginReq = httpMock.expectOne(`${serverUrl}login`);
      expect(loginReq.request.method).toBe('POST');
      expect(loginReq.request.body).toEqual({
        username: 'testUser',
        password: 'password',
        newSessionId: expect.any(String)
      });
      loginReq.flush(mockLoginResponse);

      const authReq = httpMock.expectOne(`${serverUrl}auth-data`);
      expect(authReq.request.method).toBe('GET');
      authReq.flush(mockAuthData);
    });

    it('should use init-login endpoint when initLoginMode is true', done => {
      const mockLoginResponse = { accessToken: 'init-token', refreshToken: 'init-refresh' };
      const mockAuthData: AuthDataDto = {
        userId: 1,
        userName: 'admin',
        userLongName: 'Admin User',
        isAdmin: true,
        workspaces: [],
        reviews: []
      };

      service.login('admin', 'password', true).subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const loginReq = httpMock.expectOne(`${serverUrl}init-login`);
      expect(loginReq.request.method).toBe('POST');
      loginReq.flush(mockLoginResponse);

      const authReq = httpMock.expectOne(`${serverUrl}auth-data`);
      authReq.flush(mockAuthData);
    });

    it('should return false on login failure', done => {
      service.login('wrongUser', 'wrongPassword', false).subscribe(result => {
        expect(result).toBe(false);
        done();
      });

      const req = httpMock.expectOne(`${serverUrl}login`);
      req.error(new ProgressEvent('error'));
    });

    // The API keeps the session of this browser when the login names it, read from the token's `sid`;
    // a token that cannot be read must not stand in the way of the login.
    it.each([
      [
        'a stored token',
        'header.eyJzdWIiOjEsInNpZCI6IjNmOWIxYzJlLThhNGQtNGU2Zi1iMWMyLWQzZTRmNWE2YjdjOCJ9.signature',
        '3f9b1c2e-8a4d-4e6f-b1c2-d3e4f5a6b7c8'
      ],
      ['a stored token that cannot be read', 'not-a-token', undefined]
    ])('should send the session of %s with the login', (_, token, sessionId) => {
      localStorage.setItem('id_token', token);

      service.login('user', 'pw', false).subscribe();

      const req = httpMock.expectOne(`${serverUrl}login`);
      expect(req.request.body).toEqual({
        username: 'user', password: 'pw', sessionId, newSessionId: expect.any(String)
      });
      req.flush(null);
    });

    // The server may have opened the session of a login whose answer never arrived: the next login
    // must name the same one, or it leaves that session behind (#2151). An account login answered
    // with a token for another session -- its id is held by another account, on the same browser
    // profile -- does not use the id up: the lost session may be that other person's to continue.
    it('should keep the id for a new session until a token names it (#2151)', () => {
      const tokenFor = (sid: string): string => `header.${btoa(JSON.stringify({ sid }))}.signature`;
      const sendLogin = (): TestRequest => {
        service.login('user', 'pw', false).subscribe();
        return httpMock.expectOne(`${serverUrl}login`);
      };
      const lostLogin = sendLogin();
      const lostLoginId = lostLogin.request.body.newSessionId;
      lostLogin.error(new ProgressEvent('error'));

      const otherSessionLogin = sendLogin();
      expect(otherSessionLogin.request.body.newSessionId).toBe(lostLoginId);
      otherSessionLogin.flush({ accessToken: tokenFor('3f9b1c2e-8a4d-4e6f-b1c2-d3e4f5a6b7c8'), refreshToken: 'r' });
      httpMock.expectOne(`${serverUrl}auth-data`).flush({});

      const retry = sendLogin();
      expect(retry.request.body.newSessionId).toBe(lostLoginId);
      retry.flush({ accessToken: tokenFor(lostLoginId), refreshToken: 'r' });
      httpMock.expectOne(`${serverUrl}auth-data`).flush({});

      const nextLogin = sendLogin();
      expect(nextLogin.request.body.newSessionId).not.toBe(lostLoginId);
      nextLogin.flush(null);
    });

    // A late answer of one tab must not drop the id another tab has chosen since.
    it('should keep an id for a new session that another tab has chosen meanwhile (#2151)', () => {
      const tokenFor = (sid: string): string => `header.${btoa(JSON.stringify({ sid }))}.signature`;
      service.login('user', 'pw', false).subscribe();
      const lateLogin = httpMock.expectOne(`${serverUrl}login`);
      const otherTabId = '3f9b1c2e-8a4d-4e6f-b1c2-d3e4f5a6b7c8';
      localStorage.setItem('new_session_id', otherTabId);

      lateLogin.flush({ accessToken: tokenFor(lateLogin.request.body.newSessionId), refreshToken: 'r' });
      httpMock.expectOne(`${serverUrl}auth-data`).flush({});

      expect(localStorage.getItem('new_session_id')).toBe(otherTabId);
    });

    it('should return false and end the session when auth-data fails after successful login', done => {
      const mockLoginResponse = { accessToken: 'test-token', refreshToken: 'test-refresh' };

      service.login('testUser', 'password', false).subscribe(result => {
        expect(result).toBe(false);
        expect(localStorage.getItem('id_token')).toBeNull();
        expect(localStorage.getItem('refresh_token')).toBeNull();
        done();
      });

      const loginReq = httpMock.expectOne(`${serverUrl}login`);
      loginReq.flush(mockLoginResponse);

      const authReq = httpMock.expectOne(`${serverUrl}auth-data`);
      authReq.error(new ProgressEvent('error'));

      const logoutReq = httpMock.expectOne(`${serverUrl}logout-silent`);
      expect(logoutReq.request.body).toEqual({ refreshToken: 'test-refresh' });
      logoutReq.flush({});
    });

    // The stored pair may be another tab's by now, logged in meanwhile: ending the session with it
    // would log that tab out, and dropping it would do the same for every tab
    it('should end only its own session when another tab has logged in meanwhile', done => {
      const tokenFor = (sid: string): string => `header.${btoa(JSON.stringify({ sid }))}.signature`;
      const otherTabToken = tokenFor('3f9b1c2e-8a4d-4e6f-b1c2-d3e4f5a6b7c8');
      service.login('testUser', 'password', false).subscribe(result => {
        expect(result).toBe(false);
        expect(localStorage.getItem('id_token')).toBe(otherTabToken);
        expect(localStorage.getItem('refresh_token')).toBe('other-tab-refresh');
        done();
      });

      httpMock.expectOne(`${serverUrl}login`)
        .flush({ accessToken: tokenFor('9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'), refreshToken: 'test-refresh' });
      localStorage.setItem('id_token', otherTabToken);
      localStorage.setItem('refresh_token', 'other-tab-refresh');
      httpMock.expectOne(`${serverUrl}auth-data`).error(new ProgressEvent('error'));

      httpMock.expectNone(`${serverUrl}logout`);
      expect(httpMock.expectOne(`${serverUrl}logout-silent`).request.body).toEqual({ refreshToken: 'test-refresh' });
    });

    // A login with a token stored continues its session, which other tabs may be working in
    it('should leave a session alone that the login only continued', done => {
      const tokenFor = (sid: string): string => `header.${btoa(JSON.stringify({ sid }))}.signature`;
      const sessionToken = tokenFor('9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d');
      localStorage.setItem('id_token', sessionToken);
      localStorage.setItem('refresh_token', 'other-tab-refresh');
      service.login('testUser', 'password', false).subscribe(result => {
        expect(result).toBe(false);
        expect(localStorage.getItem('id_token')).toBe(sessionToken);
        expect(localStorage.getItem('refresh_token')).toBe('test-refresh');
        done();
      });

      httpMock.expectOne(`${serverUrl}login`).flush({ accessToken: sessionToken, refreshToken: 'test-refresh' });
      httpMock.expectOne(`${serverUrl}auth-data`).error(new ProgressEvent('error'));

      httpMock.expectNone(`${serverUrl}logout-silent`);
      httpMock.expectNone(`${serverUrl}logout`);
    });

    // The interceptor may have exchanged the pair for the repeated read, and failed with it: the
    // pair it stored is of the same session, and the exchanged token still names it
    it('should drop a pair of its own session that the interceptor stored', done => {
      const tokenFor = (sid: string): string => `header.${btoa(JSON.stringify({ sid }))}.signature`;
      const sessionToken = tokenFor('9c8b7a6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d');
      service.login('testUser', 'password', false).subscribe(() => {
        expect(localStorage.getItem('id_token')).toBeNull();
        expect(localStorage.getItem('refresh_token')).toBeNull();
        done();
      });

      httpMock.expectOne(`${serverUrl}login`).flush({ accessToken: sessionToken, refreshToken: 'test-refresh' });
      localStorage.setItem('refresh_token', 'exchanged-refresh');
      httpMock.expectOne(`${serverUrl}auth-data`).error(new ProgressEvent('error'));

      expect(httpMock.expectOne(`${serverUrl}logout-silent`).request.body).toEqual({ refreshToken: 'test-refresh' });
    });

    // The gateway in front (iqb-gate) refused it, and its library has said why: the login page
    // must not add its own message, which reads like a wrong password
    describe('refused by the gateway', () => {
      it('should pass the refusal of the login on as an error', done => {
        service.login('testUser', 'password', false).subscribe({
          next: () => done.fail('a refusal must not become an answer'),
          error: (error: HttpErrorResponse) => {
            expect(error.status).toBe(403);
            expect(localStorage.getItem('id_token')).toBeNull();
            done();
          }
        });

        httpMock.expectOne(`${serverUrl}login`)
          .flush({ code: 'automation-detected' }, { status: 403, statusText: 'Forbidden' });
      });

      it('should pass the refusal of the auth-data read on, keep no tokens and end the session', done => {
        service.login('testUser', 'password', false).subscribe({
          next: () => done.fail('a refusal must not become an answer'),
          error: (error: HttpErrorResponse) => {
            expect(error.status).toBe(428);
            expect(localStorage.getItem('id_token')).toBeNull();
            expect(localStorage.getItem('refresh_token')).toBeNull();
            done();
          }
        });

        httpMock.expectOne(`${serverUrl}login`).flush({ accessToken: 'test-token', refreshToken: 'test-refresh' });
        httpMock.expectOne(`${serverUrl}auth-data`)
          .flush({ code: 'human-verification-required' }, { status: 428, statusText: 'Precondition Required' });
        // The gateway lets the logout through: it is no read and no save of a person
        httpMock.expectOne(`${serverUrl}logout-silent`).flush({});
      });

      it('should still answer false for a 403 of the studio itself', done => {
        service.login('testUser', 'password', false).subscribe(result => {
          expect(result).toBe(false);
          done();
        });

        httpMock.expectOne(`${serverUrl}login`).flush('Forbidden', { status: 403, statusText: 'Forbidden' });
      });
    });
  });

  describe('logout', () => {
    it('should remove tokens from localStorage', () => {
      localStorage.setItem('id_token', 'test-token');
      localStorage.setItem('refresh_token', 'test-refresh');
      service.logout();
      const req = httpMock.expectOne(`${serverUrl}logout`);
      expect(req.request.method).toBe('POST');
      req.flush(null);
      expect(localStorage.getItem('id_token')).toBeNull();
      expect(localStorage.getItem('refresh_token')).toBeNull();
    });

    it('should reset authData to default', () => {
      appService.authData = {
        userId: 1,
        userName: 'testUser',
        userLongName: 'Test User',
        isAdmin: true,
        workspaces: [],
        reviews: []
      };

      service.logout();
      const req = httpMock.expectOne(`${serverUrl}logout`);
      req.flush(null);
      expect(appService.authData).toEqual(AppService.defaultAuthData);
    });

    it('should try logout-silent when logout returns an error', () => {
      localStorage.setItem('id_token', 'test-token');
      localStorage.setItem('refresh_token', 'test-refresh');

      service.logout();

      const logoutReq = httpMock.expectOne(`${serverUrl}logout`);
      expect(logoutReq.request.method).toBe('POST');
      logoutReq.error(new ProgressEvent('error'));

      const silentReq = httpMock.expectOne(`${serverUrl}logout-silent`);
      expect(silentReq.request.method).toBe('POST');
      expect(silentReq.request.body).toEqual({ refreshToken: 'test-refresh' });
      silentReq.flush(null);
    });
  });

  // Only the server's verdict on the token ends the session; a missing answer says nothing about it (#2110).
  describe('refresh', () => {
    [401, 403].forEach(status => {
      it(`should answer null when the server refuses the token with ${status}`, () => {
        let result: unknown = 'not answered';
        service.refresh('old').subscribe(answer => { result = answer; });

        httpMock.expectOne(`${serverUrl}refresh`).flush('refused', { status, statusText: 'refused' });

        expect(result).toBeNull();
      });
    });

    it('should pass on a failure without connection', () => {
      let failedWith: number | undefined;
      service.refresh('old').subscribe({ error: error => { failedWith = error.status; } });

      httpMock.expectOne(`${serverUrl}refresh`).error(new ProgressEvent('error'));

      expect(failedWith).toBe(0);
    });

    it('should pass on an error of the server', () => {
      let failedWith: number | undefined;
      service.refresh('old').subscribe({ error: error => { failedWith = error.status; } });

      httpMock.expectOne(`${serverUrl}refresh`).flush('boom', { status: 500, statusText: 'Server Error' });

      expect(failedWith).toBe(500);
    });
  });

  describe('getAppLogo', () => {
    // A null would read as "no logo stored", and the admin form would offer an empty one for saving (#1969).
    it('should answer a failed request with false', done => {
      service.getAppLogo().subscribe(logo => {
        expect(logo).toBe(false);
        done();
      });

      httpMock.expectOne(`${serverUrl}settings/app-logo`).error(new ProgressEvent('error'));
    });
  });

  describe('getEmailTemplate', () => {
    // Without a stored template the API answers an empty one, so null can only mean the load failed:
    // the admin card then says so instead of showing empty fields (#2188).
    it('should answer a failed request with null', done => {
      service.getEmailTemplate().subscribe(emailTemplate => {
        expect(emailTemplate).toBeNull();
        done();
      });

      httpMock.expectOne(`${serverUrl}settings/email-template`)
        .flush('error', { status: 500, statusText: 'Server Error' });
    });
  });

  describe('getConfig', () => {
    it('should return default config on error', done => {
      service.getConfig().subscribe(config => {
        expect(config?.appTitle).toEqual({ de: 'IQB-Studio' });
        done();
      });

      const req = httpMock.expectOne(`${serverUrl}settings/config`);
      req.error(new ProgressEvent('error'));
    });
  });

  describe('setMyData', () => {
    // Blanks copied along with an address made the account unsaveable for the administrator (#2147).
    it('should send the e-mail address trimmed (#2147)', () => {
      service.setMyData({ id: 1, email: ' someone@example.org ' }).subscribe();

      const req = httpMock.expectOne(`${serverUrl}my-data`);
      expect(req.request.body).toEqual({ id: 1, email: 'someone@example.org' });
      req.flush(true);
    });
  });

  describe('setUserPassword', () => {
    it('should update password successfully', done => {
      service.setUserPassword('oldPass', 'newPass').subscribe(result => {
        expect(result).toBe(true);
        done();
      });

      const req = httpMock.expectOne(`${serverUrl}password`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({
        oldPassword: 'oldPass',
        newPassword: 'newPass'
      });
      req.flush(true);
    });
  });

  // The interceptor reads these from the request context; guessing them from the URL is
  // what #1517 removed. A method that forgets to declare itself is the failure mode, so
  // each background and auth call is pinned here.
  describe('request classification at the call site', () => {
    it('should mark the activity sync as a background request', done => {
      service.activity().subscribe(() => done());

      const req = httpMock.expectOne(`${serverUrl}activity`);
      expect(req.request.context.get(IS_BACKGROUND_REQUEST)).toBe(true);
      expect(req.request.context.get(SKIP_TOKEN_REFRESH)).toBe(false);
      req.flush(null);
    });

    it('should keep the login out of the token refresh', () => {
      service.login('user', 'pw', false).subscribe();

      const req = httpMock.expectOne(`${serverUrl}login`);
      expect(req.request.context.get(SKIP_TOKEN_REFRESH)).toBe(true);
      req.flush({ accessToken: 'a', refreshToken: 'r' });
      httpMock.expectOne(`${serverUrl}auth-data`).flush({});
    });

    it('should keep the token refresh out of the token refresh', () => {
      service.refresh('old').subscribe();

      const req = httpMock.expectOne(`${serverUrl}refresh`);
      expect(req.request.context.get(SKIP_TOKEN_REFRESH)).toBe(true);
      expect(req.request.context.get(IS_BACKGROUND_REQUEST)).toBe(true);
      req.flush({ accessToken: 'a', refreshToken: 'r' });
    });

    it('should mark the logout as background and refresh-free', () => {
      localStorage.setItem('refresh_token', 'r');

      service.logout();

      const req = httpMock.expectOne(`${serverUrl}logout`);
      expect(req.request.context.get(IS_BACKGROUND_REQUEST)).toBe(true);
      expect(req.request.context.get(SKIP_TOKEN_REFRESH)).toBe(true);
      req.flush(null);
    });
  });
});
