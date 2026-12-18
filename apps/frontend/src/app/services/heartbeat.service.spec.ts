import { TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { DefaultUrlSerializer, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { AuthDataDto } from '@studio-lite-lib/api-dto';
import { HeartbeatService } from './heartbeat.service';
import { AppService } from './app.service';
import { BackendService } from './backend.service';
import { LanguageService } from './language.service';
import {
  ACTIVE_THRESHOLD_MS, PASSIVE_THRESHOLD_MS, ACTIVITY_SYNC_THROTTLE_MS, AUTO_LOGOUT_REDIRECT_DELAY_MS
} from '../app.constants';

jest.mock('../app.constants', () => ({
  ACTIVE_THRESHOLD_MS: 30000,
  PASSIVE_THRESHOLD_MS: 60000,
  UI_BAR_REFRESH_INTERVAL_MS: 1000,
  ADMIN_USER_LIST_POLL_INTERVAL_MS: 1000,
  ACTIVITY_SYNC_THROTTLE_MS: 5000,
  USER_ACTIVITY_THROTTLE_MS: 1000,
  POST_MESSAGE_ACTIVITY_THROTTLE_MS: 1000,
  AUTO_LOGOUT_REDIRECT_DELAY_MS: 1000
}));

describe('HeartbeatService', () => {
  let service: HeartbeatService;
  let backendServiceMock: DeepMocked<BackendService>;
  let appServiceMock: DeepMocked<AppService>;
  let postMessage$: Subject<MessageEvent>;

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    sessionStorage.clear();

    postMessage$ = new Subject<MessageEvent>();
    backendServiceMock = createMock<BackendService>({
      activity: jest.fn().mockReturnValue(of(true)),
      logout: jest.fn()
    });
    appServiceMock = createMock<AppService>({
      authDataChanged: new Subject<AuthDataDto>(),
      postMessage$: postMessage$,
      getServerTime: jest.fn(() => Date.now())
    });
  });

  const configureTestingModule = (): void => {
    TestBed.configureTestingModule({
      providers: [
        HeartbeatService,
        { provide: BackendService, useValue: backendServiceMock },
        { provide: AppService, useValue: appServiceMock }
      ]
    });
  };

  // The real implementation reloads the page, which jsdom cannot
  // perform and reports as a "Not implemented: navigation" error.
  const stubRedirect = (): jest.SpyInstance => jest
    .spyOn(service as unknown as { redirectToHome: () => void }, 'redirectToHome')
    .mockImplementation();

  afterEach(() => {
    if (service) {
      service.stop();
      service.ngOnDestroy();
    }
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it('should throttle activity syncs to the backend', () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);
    service.start();

    service.registerUserActivity();
    jest.advanceTimersByTime(100);
    service.registerUserActivity();
    jest.advanceTimersByTime(100);

    expect(backendServiceMock.activity).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(ACTIVITY_SYNC_THROTTLE_MS);
    service.registerUserActivity();
    jest.advanceTimersByTime(100);

    expect(backendServiceMock.activity).toHaveBeenCalledTimes(2);
  });

  // The sync is now the only session traffic this service produces, so it has to survive
  // its own failures: a dropped request must not tear down the subscription and leave the
  // session ageing while someone is working.
  it('should keep syncing activity after a failed sync', () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    backendServiceMock.activity = jest.fn()
      .mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValue(of(true));
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);
    service.start();

    service.registerUserActivity();
    jest.advanceTimersByTime(100);
    jest.advanceTimersByTime(ACTIVITY_SYNC_THROTTLE_MS);
    service.registerUserActivity();
    jest.advanceTimersByTime(100);

    expect(backendServiceMock.activity).toHaveBeenCalledTimes(2);
  });

  it('should not sync activity when no user is logged in', () => {
    appServiceMock.authData = { userId: 0 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);

    service.registerUserActivity();
    jest.advanceTimersByTime(100);

    expect(backendServiceMock.activity).not.toHaveBeenCalled();
  });

  // Nothing pings on a timer any more: the session status is read off the tokens, not off
  // the liveness of a tab (#1615). A logged-in tab that nobody touches must therefore make
  // no requests at all -- and still age honestly towards its inactivity timeout.
  it('should send nothing while nobody interacts', () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);

    jest.advanceTimersByTime(ACTIVE_THRESHOLD_MS * 2);

    expect(backendServiceMock.activity).not.toHaveBeenCalled();
  });

  it('should refresh the pulse when a postMessage is received', () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);
    service.start();

    postMessage$.next({ data: { type: 'some-message' } } as MessageEvent);
    jest.advanceTimersByTime(1500);

    expect(backendServiceMock.activity).toHaveBeenCalled();
  });

  it('should log out when active and passive phases are depleted', async () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);
    const redirectSpy = stubRedirect();
    service.start();

    await jest.advanceTimersByTimeAsync(ACTIVE_THRESHOLD_MS + PASSIVE_THRESHOLD_MS + 2000);

    expect(backendServiceMock.logout).toHaveBeenCalled();
    expect(redirectSpy).toHaveBeenCalled();
  });

  it('should redirect only after the configured delay', async () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);
    const redirectSpy = stubRedirect();
    service.start();

    // PASSIVE_THRESHOLD_MS is the total inactivity timeout, so the phases are
    // depleted here; stop short of the redirect delay that starts at that point.
    await jest.advanceTimersByTimeAsync(PASSIVE_THRESHOLD_MS + AUTO_LOGOUT_REDIRECT_DELAY_MS / 2);

    expect(backendServiceMock.logout).toHaveBeenCalled();
    expect(redirectSpy).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(AUTO_LOGOUT_REDIRECT_DELAY_MS);

    expect(redirectSpy).toHaveBeenCalled();
  });

  // The address carries the language; '/home' would bring an English session back in German (#2175).
  it('should send to the start page in the language of the interface', async () => {
    const reloadAt = jest.fn();
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    TestBed.configureTestingModule({
      providers: [
        HeartbeatService,
        { provide: BackendService, useValue: backendServiceMock },
        { provide: AppService, useValue: appServiceMock },
        { provide: LanguageService, useValue: { homeHref: () => '/#/en/home', reloadAt } }
      ]
    });
    service = TestBed.inject(HeartbeatService);
    service.start();

    await jest.advanceTimersByTimeAsync(PASSIVE_THRESHOLD_MS + AUTO_LOGOUT_REDIRECT_DELAY_MS * 2);

    expect(reloadAt).toHaveBeenCalledWith('/#/en/home');
  });

  // the help in a tab of its own shows nothing of an account, and is not to lose the page read (#2588)
  it('should leave the help in a tab of its own where it is', async () => {
    const reloadAt = jest.fn();
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    TestBed.configureTestingModule({
      providers: [
        HeartbeatService,
        { provide: BackendService, useValue: backendServiceMock },
        { provide: AppService, useValue: appServiceMock },
        { provide: LanguageService, useValue: { homeHref: () => '/#/en/home', reloadAt } },
        { provide: Location, useValue: { path: () => '/en/help?page=unit-lock.html' } },
        {
          provide: Router,
          useValue: { parseUrl: (address: string) => new DefaultUrlSerializer().parse(address.replace(/^\/en/, '')) }
        }
      ]
    });
    service = TestBed.inject(HeartbeatService);
    service.start();

    await jest.advanceTimersByTimeAsync(PASSIVE_THRESHOLD_MS + AUTO_LOGOUT_REDIRECT_DELAY_MS * 2);

    expect(reloadAt).toHaveBeenCalledWith('/#/en/help?page=unit-lock.html');
  });

  it('should not log out while no user is logged in', async () => {
    appServiceMock.authData = { userId: 0 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);

    await jest.advanceTimersByTimeAsync(ACTIVE_THRESHOLD_MS + PASSIVE_THRESHOLD_MS + 2000);

    expect(backendServiceMock.logout).not.toHaveBeenCalled();
  });

  it('should still log out after a logout and re-login in the same tab', async () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);
    stubRedirect();
    service.start();

    appServiceMock.authData = { userId: 0 } as AuthDataDto;
    (appServiceMock.authDataChanged as Subject<AuthDataDto>).next({ userId: 0 } as AuthDataDto);
    await jest.advanceTimersByTimeAsync(1000);

    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    (appServiceMock.authDataChanged as Subject<AuthDataDto>).next({ userId: 1 } as AuthDataDto);
    await jest.advanceTimersByTimeAsync(ACTIVE_THRESHOLD_MS + PASSIVE_THRESHOLD_MS + 2000);

    expect(backendServiceMock.logout).toHaveBeenCalled();
  });

  // Tabs of one browser share the session: logging out an idle tab would end it for the busy one too.
  describe('activity in another tab', () => {
    const pulseFromAnotherTab = (pulse: number): void => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'st_activity_pulse', newValue: pulse.toString() }));
    };

    it('should keep the session while another tab is in use', async () => {
      appServiceMock.authData = { userId: 1 } as AuthDataDto;
      configureTestingModule();
      service = TestBed.inject(HeartbeatService);
      stubRedirect();
      service.start();

      await jest.advanceTimersByTimeAsync(PASSIVE_THRESHOLD_MS - 10000);
      pulseFromAnotherTab(Date.now());
      await jest.advanceTimersByTimeAsync(20000);

      expect(backendServiceMock.logout).not.toHaveBeenCalled();
    });

    it('should not take an older pulse from another tab', async () => {
      appServiceMock.authData = { userId: 1 } as AuthDataDto;
      configureTestingModule();
      service = TestBed.inject(HeartbeatService);
      stubRedirect();
      service.start();

      pulseFromAnotherTab(Date.now() - PASSIVE_THRESHOLD_MS + 5000);
      await jest.advanceTimersByTimeAsync(10000);

      expect(backendServiceMock.logout).not.toHaveBeenCalled();
    });

    // A unit is edited in one tab, and its lock is to end after 30 minutes without input there, even while
    // the session goes on in another tab of the browser (#2414).
    describe('passivity of this tab', () => {
      let passive: boolean[];

      beforeEach(() => {
        appServiceMock.authData = { userId: 1 } as AuthDataDto;
        configureTestingModule();
        service = TestBed.inject(HeartbeatService);
        service.start();
        passive = [];
        service.tabPassive$.subscribe(value => passive.push(value));
      });

      it('should count this tab as passive while only another tab is in use', async () => {
        await jest.advanceTimersByTimeAsync(ACTIVE_THRESHOLD_MS - 10000);
        pulseFromAnotherTab(Date.now());
        await jest.advanceTimersByTimeAsync(10000);

        expect(passive).toEqual([false, true]);
      });

      it('should count input in this tab against its passivity', async () => {
        await jest.advanceTimersByTimeAsync(ACTIVE_THRESHOLD_MS - 10000);
        service.registerUserActivity();
        await jest.advanceTimersByTimeAsync(10000);

        expect(passive).toEqual([false]);
      });
    });
  });

  it('should not log out while activity keeps the pulse fresh', async () => {
    appServiceMock.authData = { userId: 1 } as AuthDataDto;
    configureTestingModule();
    service = TestBed.inject(HeartbeatService);
    service.start();

    await jest.advanceTimersByTimeAsync(ACTIVE_THRESHOLD_MS);
    service.refreshActivityPulse();
    await jest.advanceTimersByTimeAsync(ACTIVE_THRESHOLD_MS);

    expect(backendServiceMock.logout).not.toHaveBeenCalled();
  });
});
