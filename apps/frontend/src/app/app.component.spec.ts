// eslint-disable-next-line max-classes-per-file
import { Component, signal } from '@angular/core';
import {
  ComponentFixture, fakeAsync, TestBed, tick
} from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, Router, UrlSerializer } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { MatDialog } from '@angular/material/dialog';
import { Title } from '@angular/platform-browser';
import { of, Subject, throwError } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { AppLogoDto } from '@studio-lite-lib/api-dto';
import { AppComponent } from './app.component';
import { AppService, defaultAppConfig, standardLogo } from './services/app.service';
import { BackendService } from './services/backend.service';
import { HeartbeatService } from './services/heartbeat.service';
import { I18nService } from './services/i18n.service';
import { AppHttpError } from './classes/app-http-error.class';
import { UserMenuComponent } from './components/user-menu/user-menu.component';
import { LanguageMenuComponent } from './components/language-menu/language-menu.component';
import { LanguageService } from './services/language.service';
import { LanguageUrlSerializer } from './services/language-url-serializer';
import { ForgottenUnitLocksService } from './services/forgotten-unit-locks.service';
import { UnitLockNotice, UnitLockNoticeService } from './services/unit-lock-notice.service';
import { LoginChangeService } from './services/login-change.service';
import { HelpService } from './services/help.service';
import { ModuleService } from './services/module.service';
import { WorkspaceService } from './modules/workspace/services/workspace.service';

@Component({ template: '', standalone: true })
class EmptyComponent {}

@Component({ selector: 'studio-lite-user-menu', template: '', standalone: true })
class MockUserMenuComponent {}

@Component({ selector: 'studio-lite-language-menu', template: '', standalone: true })
class MockLanguageMenuComponent {}

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let backendService: DeepMocked<BackendService>;
  let appService: AppService;
  let router: Router;
  // The component writes the stored logo into the shared standardLogo; it is restored after each test.
  const standard = { ...standardLogo };
  // German unless a test says otherwise; the serializer reads the prefix on every url it writes.
  let language: { codes: string[]; prefix: string; active: { code: string } };
  let forgottenUnitLocks: Subject<void>;
  let loginChange: Subject<void>;

  beforeEach(async () => {
    backendService = createMock<BackendService>({
      getConfig: jest.fn().mockReturnValue(of(null)),
      getAppLogo: jest.fn().mockReturnValue(of(null)),
      getAuthData: jest.fn().mockReturnValue(of(AppService.defaultAuthData))
    });

    language = { codes: ['de', 'en'], prefix: '', active: { code: 'de' } };
    forgottenUnitLocks = new Subject();
    loginChange = new Subject();

    await TestBed.configureTestingModule({
      imports: [AppComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([{ path: '**', component: EmptyComponent }]),
        { provide: UrlSerializer, useClass: LanguageUrlSerializer },
        { provide: LanguageService, useFactory: () => language },
        { provide: BackendService, useValue: backendService },
        {
          provide: HeartbeatService,
          useValue: createMock<HeartbeatService>({
            activityStatus$: of({ activePercentage: 100, passivePercentage: 100 })
          })
        },
        {
          provide: I18nService,
          useValue: createMock<I18nService>({ dateTimeFormat: 'dd.MM.yyyy HH:mm', timeZone: 'UTC' })
        },
        { provide: ForgottenUnitLocksService, useValue: { watch: () => forgottenUnitLocks } },
        { provide: LoginChangeService, useValue: { watch: () => loginChange } },
        // the help window offers the helps of the modules after the login (#2526)
        { provide: ModuleService, useValue: createMock<ModuleService>() },
        { provide: WorkspaceService, useValue: createMock<WorkspaceService>() }
      ]
    }).overrideComponent(AppComponent, {
      remove: { imports: [UserMenuComponent, LanguageMenuComponent] },
      add: { imports: [MockUserMenuComponent, MockLanguageMenuComponent] }
    }).compileComponents();
  });

  // Created outside the async setup, so that the timer of ngOnInit runs under fakeAsync.
  beforeEach(() => {
    appService = TestBed.inject(AppService);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(AppComponent);
  });

  afterEach(() => {
    Object.assign(standardLogo, standard);
    localStorage.removeItem('id_token');
    sessionStorage.removeItem(HelpService.PAGE_KEY);
    document.documentElement.style.removeProperty('--st-body-background');
    document.documentElement.style.removeProperty('--st-box-background');
  });

  // A lock no tab holds any more stays while the session works in another part of the studio (#2414).
  it('should give back forgotten edit locks for as long as the page is open', () => {
    fixture.detectChanges();
    expect(forgottenUnitLocks.observed).toBe(true);

    fixture.destroy();
    expect(forgottenUnitLocks.observed).toBe(false);
  });

  // A tab went on with the token another tab had stored, in the name of that login (#2440).
  it('should follow a login or logout in another tab for as long as the page is open', () => {
    fixture.detectChanges();
    expect(loginChange.observed).toBe(true);

    fixture.destroy();
    expect(loginChange.observed).toBe(false);
  });

  // Below the header in every part of the studio, until it is closed (#2417)
  it('should name a unit whose editing was taken from this tab, and who edits it now, until it is closed', () => {
    const notice = TestBed.inject(UnitLockNoticeService);
    const band = (): HTMLElement | null => fixture.nativeElement.querySelector('[data-cy="unit-lock-notice"]');
    fixture.detectChanges();
    expect(band()).toBeNull();

    notice.show({ unitId: 7, unitKey: 'M7' });
    fixture.detectChanges();
    expect(band()?.textContent).toContain('unit-lock.lost-notice');
    expect(band()?.textContent).not.toContain('unit-lock.lost-notice-held');

    notice.show({
      unitId: 7,
      unitKey: 'M7',
      lock: {
        unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-08T09:00:00Z'), ownSession: false
      }
    });
    fixture.detectChanges();
    expect(band()?.textContent).toContain('unit-lock.lost-notice-held');

    (fixture.nativeElement.querySelector('[data-cy="unit-lock-notice-close"]') as HTMLElement).click();
    fixture.detectChanges();
    expect(band()).toBeNull();
  });

  // A change made in a module while the unit is only read is not saved, and the band says why (#2443); of a unit
  // not open, it does not ask for "Bearbeiten" (#2467)
  it.each([
    ['read-only', 'unit-lock.read-only-change-left'],
    ['other-tab', 'unit-lock.other-tab-change'],
    ['no-access-level', 'unit-lock.no-access-level-change']
  ] as const)('should say that a change of a unit only read is not saved, as it is %s', (readOnly, text) => {
    TestBed.inject(UnitLockNoticeService).show({ unitId: 7, unitKey: 'M7', readOnly });
    fixture.detectChanges();

    const band: HTMLElement = fixture.nativeElement.querySelector('[data-cy="unit-lock-notice"]');
    expect(band.textContent).toContain(text);
  });

  // A unit opened only to read by someone who may edit it: "Bearbeiten" is offered unless someone else edits it (#2467)
  it.each([
    ['read-only', 'unit-lock.read-only-open', true],
    ['other-tab', 'unit-lock.other-tab-open', false],
    ['held', 'unit-lock.held-open', false]
  ] as const)('should say that a unit is opened only to read, as it is %s, with %s, offering editing: %s', (
    opened,
    text,
    offered
  ) => {
    const notice = TestBed.inject(UnitLockNoticeService);
    const lock = {
      unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-08T09:00:00Z'), ownSession: false
    };
    notice.showForOpenUnit(signal<UnitLockNotice | null>({
      unitId: 7, unitKey: 'M7', opened, ...(opened === 'held' && { lock })
    }));
    notice.unitOpened(7);
    fixture.detectChanges();

    const band: HTMLElement = fixture.nativeElement.querySelector('[data-cy="unit-lock-notice"]');
    expect(band.textContent).toContain(text);
    expect(!!band.querySelector('[data-cy="unit-lock-notice-edit"]')).toBe(offered);
  });

  // the cross closes a band about a unit left; the unit opened still is to be named (#2467)
  it('should say what is said of the unit opened once a band about a unit left is closed', () => {
    const notice = TestBed.inject(UnitLockNoticeService);
    notice.showForOpenUnit(signal<UnitLockNotice | null>({ unitId: 7, unitKey: 'M7', opened: 'read-only' }));
    notice.unitOpened(7);
    notice.show({ unitId: 6, unitKey: 'M6', readOnly: 'read-only' });
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[data-cy="unit-lock-notice-close"]') as HTMLElement).click();
    fixture.detectChanges();

    const band: HTMLElement = fixture.nativeElement.querySelector('[data-cy="unit-lock-notice"]');
    expect(band.textContent).toContain('unit-lock.read-only-open');
  });

  // as the band before it says, and as it did (#2467)
  it('should offer editing, or name the session that edits the unit, when a change made in it is not saved', () => {
    const notice = TestBed.inject(UnitLockNoticeService);
    const openUnit = signal<UnitLockNotice | null>({ unitId: 7, unitKey: 'M7', opened: 'read-only' });
    notice.showForOpenUnit(openUnit);
    notice.unitOpened(7);
    notice.show({ unitId: 7, unitKey: 'M7', readOnly: 'read-only' });
    fixture.detectChanges();
    const band = (): HTMLElement => fixture.nativeElement.querySelector('[data-cy="unit-lock-notice"]');
    const text = (): string | undefined => band().querySelector('.unit-lock-notice-text')?.textContent?.trim();
    expect(text()).toBe('unit-lock.read-only-change');
    expect(band().querySelector('[data-cy="unit-lock-notice-edit"]')).not.toBeNull();

    openUnit.set({
      unitId: 7,
      unitKey: 'M7',
      opened: 'held',
      lock: {
        unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-08T09:00:00Z'), ownSession: false
      }
    });
    fixture.detectChanges();
    expect(text()).toBe('unit-lock.held-change');
    expect(band().querySelector('[data-cy="unit-lock-notice-edit"]')).toBeNull();
  });

  it('should ask the workspace to start the editing when "Bearbeiten" is clicked in the band', () => {
    const notice = TestBed.inject(UnitLockNoticeService);
    const asked = jest.fn();
    notice.editAsked$.subscribe(asked);
    notice.showForOpenUnit(signal<UnitLockNotice | null>({ unitId: 7, unitKey: 'M7', opened: 'read-only' }));
    notice.unitOpened(7);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('[data-cy="unit-lock-notice-edit"]') as HTMLElement).click();

    expect(asked).toHaveBeenCalledTimes(1);
  });

  // The help window is loaded when the help is first opened (#2525)
  const helpLoaded = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  // Each text of the band leads to the section of the help chapter on the edit lock that tells more about it (#2525)
  const heldBy = {
    unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-08T09:00:00Z'), ownSession: false
  };
  it.each<[string, UnitLockNotice, boolean, string]>([
    ['read-only-open', { unitId: 7, unitKey: 'M7', opened: 'read-only' }, true, 'unit-lock.html#read-only'],
    ['held-open', {
      unitId: 7, unitKey: 'M7', opened: 'held', lock: heldBy
    }, true, 'unit-lock.html#held'],
    ['other-tab-open', { unitId: 7, unitKey: 'M7', opened: 'other-tab' }, true, 'unit-lock.html#one-browser'],
    ['lost-notice', { unitId: 7, unitKey: 'M7' }, false, 'unit-lock.html#revoke'],
    ['lost-notice-held', { unitId: 7, unitKey: 'M7', lock: heldBy }, false, 'unit-lock.html#taken'],
    ['read-only-change-left', { unitId: 7, unitKey: 'M7', readOnly: 'read-only' }, false, 'unit-lock.html#not-saved']
  ])('should open the help where it tells more about the band saying %s (#2525)', async (text, given, opened, page) => {
    const notice = TestBed.inject(UnitLockNoticeService);
    if (opened) {
      notice.showForOpenUnit(signal<UnitLockNotice | null>(given));
      notice.unitOpened(7);
    } else {
      notice.show(given);
    }
    fixture.detectChanges();
    const band: HTMLElement = fixture.nativeElement.querySelector('[data-cy="unit-lock-notice"]');
    expect(band.querySelector('.unit-lock-notice-text')?.textContent?.trim()).toBe(`unit-lock.${text}`);

    (band.querySelector('[data-cy="unit-lock-notice-help"]') as HTMLElement).click();
    await helpLoaded();

    expect(TestBed.inject(HelpService).request()).toEqual({ page });
    expect(fixture.nativeElement.querySelector('studio-lite-help-window')).not.toBeNull();
  });

  // A question a dialog asks while the help is open, such as the one after 30 minutes, needs no dialog open (#2505).
  // It opens at the chapter of the page shown (#2524).
  it('should open and close the help from the header, as a window that is no dialog (#2525)', async () => {
    fixture.componentInstance.currentRoutePath = 'a';
    fixture.detectChanges();
    const button = (): HTMLElement => fixture.nativeElement.querySelector('header [data-cy="app-help"]');
    const helpWindow = (): HTMLElement | null => fixture.nativeElement.querySelector('studio-lite-help-window');

    button().click();
    await helpLoaded();
    expect(helpWindow()).not.toBeNull();
    expect(TestBed.inject(HelpService).request()).toEqual({ page: 'workspace.html' });
    expect(TestBed.inject(MatDialog).openDialogs).toHaveLength(0);

    button().click();
    fixture.detectChanges();
    expect(helpWindow()).toBeNull();
  });

  // A printout has no help: open in the studio, it is back once the studio is (#2525)
  it('should keep the help window off a printout, and show it again in the studio (#2525)', async () => {
    TestBed.inject(HelpService).show('unit-lock.html');
    await helpLoaded();
    const helpWindow = (): HTMLElement | null => fixture.nativeElement.querySelector('studio-lite-help-window');

    fixture.componentInstance.currentRoutePath = 'print';
    fixture.detectChanges();
    expect(helpWindow()).toBeNull();
    expect(fixture.nativeElement.querySelector('header [data-cy="app-help"]')).toBeNull();

    fixture.componentInstance.currentRoutePath = 'a';
    fixture.detectChanges();
    expect(helpWindow()).not.toBeNull();
  });

  // both addresses end in "metadata"
  it.each([
    ['/a/5/reports/metadata', 'reports.html'],
    ['/a/5/12/metadata', 'metadata.html']
  ])('should open the help from %s at %s', async (url, page) => {
    fixture.detectChanges();
    await router.navigateByUrl(url);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('header [data-cy="app-help"]') as HTMLElement).click();
    await helpLoaded();

    expect(TestBed.inject(HelpService).request()).toEqual({ page });
  });

  // Whoever reviews by the link of a review is not in the studio: of its help, only the chapter on reviewing (#2524)
  it('should open the chapter on reviewing alone in a review, and the whole help outside it (#2524)', async () => {
    const help = TestBed.inject(HelpService);
    fixture.detectChanges();
    await router.navigateByUrl('/review/3/u/1');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('header [data-cy="app-help"]') as HTMLElement).click();
    await helpLoaded();
    expect(help.request()).toEqual({ page: 'review.html' });
    expect(help.alone()).toBe('review.html');
    expect(fixture.nativeElement.querySelector('studio-lite-help-window')).not.toBeNull();

    await router.navigateByUrl('/home');
    expect(help.alone()).toBeNull();
  });

  // Like the links and the user menu, the band belongs to the studio, not to a review or a printout
  it('should keep the band about a unit taken from this tab off a review and a printout', () => {
    const notice = TestBed.inject(UnitLockNoticeService);
    const band = (): HTMLElement | null => fixture.nativeElement.querySelector('[data-cy="unit-lock-notice"]');
    notice.show({ unitId: 7, unitKey: 'M7' });

    ['review', 'print'].forEach(path => {
      fixture.componentInstance.currentRoutePath = path;
      fixture.detectChanges();
      expect(band()).toBeNull();
    });

    fixture.componentInstance.currentRoutePath = 'wsg-admin';
    fixture.detectChanges();
    expect(band()).not.toBeNull();
  });

  // Whoever logs in next in this tab was not editing the unit
  it('should take the band about a unit taken from this tab away on logout', () => {
    const notice = TestBed.inject(UnitLockNoticeService);
    fixture.detectChanges();
    notice.show({ unitId: 7, unitKey: 'M7' });

    appService.authData = AppService.defaultAuthData;

    expect(notice.notice()).toBeNull();
  });

  const cssVariable = (name: string): string => document.documentElement.style.getPropertyValue(name);

  // What the stored logo leaves empty keeps the standard, and both backgrounds reach the stylesheet.
  it.each<[string, AppLogoDto | null, AppLogoDto]>([
    [
      'the stored image and box background with the standard body background',
      { data: 'data:image/png;base64,AA', bodyBackground: '', boxBackground: '#123456' },
      { data: 'data:image/png;base64,AA', bodyBackground: standard.bodyBackground, boxBackground: '#123456' }
    ],
    [
      'the stored body background with the standard image and box background',
      { data: '', bodyBackground: '#654321', boxBackground: '' },
      { data: standard.data, bodyBackground: '#654321', boxBackground: standard.boxBackground }
    ],
    ['the standard logo when none is stored', null, standard]
  ])('should show %s', fakeAsync((_: string, storedLogo: AppLogoDto | null, shownLogo: AppLogoDto) => {
    backendService.getAppLogo.mockReturnValue(of(storedLogo));

    fixture.detectChanges();
    tick();

    expect(appService.appLogo).toEqual(shownLogo);
    expect(cssVariable('--st-body-background')).toBe(shownLogo.bodyBackground);
    expect(cssVariable('--st-box-background')).toBe(shownLogo.boxBackground);
  }));

  // The texts of the settings come in the language of the interface, the title of the page as well (#2186)
  it('should take the texts of the config in the language of the interface', fakeAsync(() => {
    language.active = { code: 'en' };
    backendService.getConfig.mockReturnValue(of({
      ...defaultAppConfig,
      appTitle: { de: 'Studio', en: 'Studio EN' }
    }));
    const titleService = TestBed.inject(Title);

    fixture.detectChanges();
    tick();

    expect(appService.appConfig.appTitle).toBe('Studio EN');
    expect(titleService.getTitle()).toBe('Studio EN');
  }));

  // The guards wait for the authentication to be complete; until then every guarded link would hang.
  it('should complete the authentication without asking for auth data when no token is stored', fakeAsync(() => {
    fixture.detectChanges();
    tick();

    expect(backendService.getAuthData).not.toHaveBeenCalled();
    expect(appService.authInitializationStatus$.value).toBe('complete');
    expect(appService.dataLoading).toBe(false);
  }));

  it('should complete the authentication and stop loading when the auth data cannot be loaded', fakeAsync(() => {
    localStorage.setItem('id_token', 'token');
    backendService.getAuthData.mockReturnValue(throwError(() => new Error('offline')));

    fixture.detectChanges();
    tick();

    expect(backendService.getAuthData).toHaveBeenCalled();
    expect(appService.authInitializationStatus$.value).toBe('complete');
    expect(appService.dataLoading).toBe(false);
  }));

  // Without an answer the stored login may still be valid: the start page offers a second attempt
  // instead of the login form. A refused refresh has logged out, and the form is right (#2112).
  it.each<[string, unknown, boolean]>([
    ['no answer', new HttpErrorResponse({ status: 0 }), true],
    ['an error of the server', new HttpErrorResponse({ status: 502 }), true],
    ['a refused refresh', new Error('Refresh failed'), false]
  ])('should mark the check of a stored login as failed after %s: %s', fakeAsync((
    _: string, error: unknown, failed: boolean
  ) => {
    localStorage.setItem('id_token', 'token');
    backendService.getAuthData.mockReturnValue(throwError(() => error));

    fixture.detectChanges();
    tick();

    expect(appService.authCheckFailed()).toBe(failed);
    expect(appService.authInitializationStatus$.value).toBe('complete');
  }));

  // The start page asks for the auth data as well. If its answer came in first, the start failing
  // afterwards must not put the hint beside the workspaces.
  it('should not mark the check as failed when the auth data came in before the start failed', fakeAsync(() => {
    localStorage.setItem('id_token', 'token');
    appService.authData = { ...AppService.defaultAuthData, userId: 3, userName: 'anna' };
    backendService.getAuthData.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));

    fixture.detectChanges();
    tick();

    expect(appService.authCheckFailed()).toBe(false);
  }));

  // The print view is opened with query parameters, so the area is read up to the first "/" or "?".
  it.each([
    ['/print?unitIds=1&workspaceId=2', false],
    ['/review/3', false],
    ['/a/5/12/editor', true]
  ])('should link the imprint and the administration on %s: %s', fakeAsync((url: string, shown: boolean) => {
    appService.authData = { ...AppService.defaultAuthData, userId: 1, isAdmin: true };
    fixture.detectChanges();
    tick();

    router.navigateByUrl(url);
    tick();
    fixture.detectChanges();

    const header: HTMLElement = fixture.nativeElement.querySelector('header');
    expect(!!header.querySelector('[data-cy="app-info"]')).toBe(shown);
    expect(!!header.querySelector('[data-cy="goto-admin"]')).toBe(shown);
  }));

  // The help explains the studio to whoever has not logged in yet as well (#2525), and a review to whoever reviews by
  // its link (#2524)
  it.each([
    ['/print?unitIds=1&workspaceId=2', false],
    ['/review/3', true],
    ['/home', true]
  ])('should offer the help on %s, before the login as well: %s', fakeAsync((url: string, shown: boolean) => {
    fixture.detectChanges();
    tick();

    router.navigateByUrl(url);
    tick();
    fixture.detectChanges();

    expect(appService.authData.userId).toBeFalsy();
    expect(!!fixture.nativeElement.querySelector('header [data-cy="app-help"]')).toBe(shown);
  }));

  // The language stands next to last, before the user's menu
  it('should put the language menu between the administration and the user menu', fakeAsync(() => {
    appService.authData = { ...AppService.defaultAuthData, userId: 1, isAdmin: true };
    fixture.detectChanges();
    tick();

    router.navigateByUrl('/a/5/12/editor');
    tick();
    fixture.detectChanges();

    const header: HTMLElement = fixture.nativeElement.querySelector('header');
    const order = Array.from(header.querySelectorAll(
      '[data-cy="app-info"], [data-cy="goto-admin"], studio-lite-language-menu, studio-lite-user-menu'
    )).map(element => element.getAttribute('data-cy') ?? element.tagName.toLowerCase());
    expect(order).toEqual(['app-info', 'goto-admin', 'studio-lite-language-menu', 'studio-lite-user-menu']);
  }));

  // In any language but German the url starts with the prefix, and the area is what follows it.
  // The language menu is wanted in a review as well, only a printout has none (#2175).
  it.each([
    ['/print?unitIds=1&workspaceId=2', false, false],
    ['/review/3', false, true],
    ['/a/5/12/editor', true, true]
  ])('should read the area behind the language prefix on /en%s', fakeAsync((
    url: string, linksShown: boolean, languageMenuShown: boolean
  ) => {
    language.prefix = '/en';
    appService.authData = { ...AppService.defaultAuthData, userId: 1, isAdmin: true };
    fixture.detectChanges();
    tick();

    router.navigateByUrl(`/en${url}`);
    tick();
    fixture.detectChanges();

    const header: HTMLElement = fixture.nativeElement.querySelector('header');
    expect(router.url).toBe(`/en${url}`);
    expect(!!header.querySelector('[data-cy="app-info"]')).toBe(linksShown);
    expect(!!header.querySelector('studio-lite-language-menu')).toBe(languageMenuShown);
  }));

  // A 403 means the same account without the right, and logging in again with it brings the same
  // answer; a lapsed login is what the button is for (#2156).
  it.each([[401, true], [403, false], [410, true]])(
    'should offer the login on a %i only where it can help: %s (#2156)',
    fakeAsync((status: number, offered: boolean) => {
      fixture.detectChanges();
      tick();
      appService.addErrorMessage(new AppHttpError(new HttpErrorResponse({ status })));
      fixture.detectChanges();

      expect(!!fixture.nativeElement.querySelector('.error-container [data-cy="error-login"]')).toBe(offered);
    })
  );

  it('should log out from the login of the error box', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    appService.addErrorMessage(new AppHttpError(new HttpErrorResponse({ status: 401 })));
    fixture.detectChanges();
    jest.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.nativeElement.querySelector('.error-container [data-cy="error-login"]').click();

    expect(backendService.logout).toHaveBeenCalled();
    expect(appService.errorMessages).toEqual([]);
  }));

  it('should show a status without a text of its own with the general text of its kind (#2319)', fakeAsync(() => {
    fixture.detectChanges();
    tick();
    appService.addErrorMessage(new AppHttpError(new HttpErrorResponse({ status: 406 })));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error-container span').textContent.trim())
      .toBe('app-http-error.request');
  }));
});
