import {
  Component, computed, effect, inject, OnDestroy, OnInit, signal, Type
} from '@angular/core';
import { DomSanitizer, Title } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import {
  catchError, filter, tap, of, forkJoin, Subject, takeUntil
} from 'rxjs';
import {
  Router, RouterLink, RouterOutlet, NavigationEnd, PRIMARY_OUTLET
} from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { AsyncPipe, NgComponentOutlet } from '@angular/common';
import { AppService, standardLogo } from './services/app.service';
import { BackendService } from './services/backend.service';
import { AppConfig } from './classes/app-config.class';
import { IsInArrayPipe } from './pipes/is-in-array.pipe';
import { HttpErrorTextKeyPipe } from './pipes/http-error-text-key.pipe';
import { DataLoadingAsTextPipe } from './pipes/data-loading-as-text.pipe';
import { DataLoadingIsNumberPipe } from './pipes/data-loading-is-number.pipe';
import { I18nService } from './services/i18n.service';
import { UserMenuComponent } from './components/user-menu/user-menu.component';
import { WrappedIconComponent } from './components/wrapped-icon/wrapped-icon.component';
import { HeartbeatService } from './services/heartbeat.service';
import { isNoAnswer } from './utils/no-answer.utils';
import { LoginAgainDirective } from './directives/login-again.directive';
import { LanguageMenuComponent } from './components/language-menu/language-menu.component';
import { LanguageService } from './services/language.service';
import { ForgottenUnitLocksService } from './services/forgotten-unit-locks.service';
import { LoginChangeService } from './services/login-change.service';
import { OpenedReadOnly, ReadOnlyReason, UnitLockNoticeService } from './services/unit-lock-notice.service';
import { UnitLockHolderPipe } from './pipes/unit-lock-holder.pipe';
import { HelpService } from './services/help.service';
import { HELP_PAGE_BY_PLACE, UNIT_LOCK_NOTICE_HELP, UnitLockNoticeText } from './models/help-sections';
import { helpPageFor } from './utils/help-page.utils';
import { addressInWorkspace, shownTab } from './utils/help-module.utils';
import { WorkspaceAccessLevelService } from './services/workspace-access-level.service';

/**
 * The shell around everything: the bar with the session's remaining time and the user menu, the
 * loading and error display, and the outlet the areas are routed into.
 *
 * It is also where the application starts: the config and the logo are fetched before anything else
 * -- they decide what the studio is called and looks like -- and the locale is set once here.
 */
@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],

  imports: [
    MatProgressSpinner, MatButton, MatTooltip, MatIcon, RouterLink, RouterOutlet, TranslateModule,
    DataLoadingIsNumberPipe, DataLoadingAsTextPipe, IsInArrayPipe, UserMenuComponent, WrappedIconComponent,
    AsyncPipe, LoginAgainDirective, LanguageMenuComponent, HttpErrorTextKeyPipe, MatIconButton, UnitLockHolderPipe,
    NgComponentOutlet
  ]
})

export class AppComponent implements OnInit, OnDestroy {
  private heartbeatService = inject(HeartbeatService);
  appService = inject(AppService);
  private backendService = inject(BackendService);
  private sanitizer = inject(DomSanitizer);
  private titleService = inject(Title);
  private router = inject(Router);
  private i18nService = inject(I18nService);
  private languageService = inject(LanguageService);
  private forgottenUnitLocks = inject(ForgottenUnitLocksService);
  private loginChange = inject(LoginChangeService);
  unitLockNotice = inject(UnitLockNoticeService);
  protected help = inject(HelpService);
  private workspaceAccessLevel = inject(WorkspaceAccessLevelService);
  /** What the band says of a change made while a unit is only read, by why it is (#2443). */
  private readonly readOnlyChangeTexts: Record<ReadOnlyReason, UnitLockNoticeText> = {
    'no-access-level': 'unit-lock.no-access-level-change',
    'other-tab': 'unit-lock.other-tab-change',
    'read-only': 'unit-lock.read-only-change'
  };

  /** What the band says of a unit opened only to read by someone who may edit it, by why it is (#2467). */
  private readonly openedTexts: Record<OpenedReadOnly, UnitLockNoticeText> = {
    'read-only': 'unit-lock.read-only-open',
    'other-tab': 'unit-lock.other-tab-open',
    held: 'unit-lock.held-open'
  };

  /** The text of the band, as a key of the translations. */
  protected readonly noticeTextKey = computed<UnitLockNoticeText | ''>(() => {
    const notice = this.unitLockNotice.notice();
    if (!notice) return '';
    if (notice.readOnly) {
      if (notice.lock) return 'unit-lock.held-change';
      // of a unit left, the band offers no "Bearbeiten", and does not ask for it either (#2467)
      if (notice.readOnly === 'read-only' && !this.unitLockNotice.editOffered()) {
        return 'unit-lock.read-only-change-left';
      }
      return this.readOnlyChangeTexts[notice.readOnly];
    }
    if (notice.opened) return this.openedTexts[notice.opened];
    return notice.lock ? 'unit-lock.lost-notice-held' : 'unit-lock.lost-notice';
  });

  /**
   * The help window, loaded when the help is first opened (#2525). With the dragging it brings, it would not fit into
   * what every page loads at start, and a @defer block would bring Angular's code for deferring along instead.
   */
  protected readonly helpWindow = signal<Type<unknown> | null>(null);

  /** The section of the help that tells more about what the band says (#2525). */
  protected readonly noticeHelp = computed(() => {
    const text = this.noticeTextKey();
    return text ? UNIT_LOCK_NOTICE_HELP[text] : undefined;
  });

  private ngUnsubscribe = new Subject<void>();

  /** The chapter of the help on the page shown, with the section for the role (#2524). */
  protected helpPageHere(): string {
    const { userId, reviews } = this.appService.authData;
    const url = this.router.parseUrl(this.router.url);
    return helpPageFor(this.currentRoutePath, shownTab(url), {
      userId,
      reviewCount: reviews.length,
      workspaceAccessLevel: this.workspaceAccessLevel.accessLevel()
    }, HelpService.START_PAGE, addressInWorkspace(url));
  }

  currentRoutePath = ''; // home, about, print, admin, a , wsg-admin, review
  activityStatus$ = this.heartbeatService.activityStatus$;

  constructor() {
    this.i18nService.setLocale();
    effect(() => {
      if (!this.help.isOpen() || this.helpWindow()) return;
      import('./components/help-window/help-window.component')
        .then(({ HelpWindowComponent }) => this.helpWindow.set(HelpWindowComponent))
        .catch(error => {
          // Typically the chunk of an older release, gone after an update while the page was open.
          // eslint-disable-next-line no-console
          console.error('The help window could not be loaded.', error);
        });
    });
  }

  ngOnInit(): void {
    // in every part of the studio: a lock is forgotten while its session works elsewhere (#2414)
    this.forgottenUnitLocks.watch().pipe(takeUntil(this.ngUnsubscribe)).subscribe();
    // a login or logout in another tab reloads this one (#2440)
    this.loginChange.watch().pipe(takeUntil(this.ngUnsubscribe)).subscribe();
    // the band about a unit taken from this tab belongs to the login it came in (#2417)
    this.appService.authDataChanged
      .pipe(filter(authData => !authData.userId), takeUntil(this.ngUnsubscribe))
      .subscribe(() => this.unitLockNotice.clear());
    this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        // Parsed, not split: the url starts with the language prefix in any language but German (#2175).
        const segments = this.router.parseUrl(event.urlAfterRedirects).root.children[PRIMARY_OUTLET]?.segments;
        this.currentRoutePath = segments?.[0]?.path ?? '';
        // whoever reviews gets the chapter on reviewing alone (#2524)
        this.help.confine(this.currentRoutePath === 'review' ? HELP_PAGE_BY_PLACE.review : null);
      }
    });
    setTimeout(() => {
      this.appService.dataLoading = true;

      const config$ = this.backendService.getConfig().pipe(
        tap(newConfig => {
          if (newConfig) {
            this.appService.appConfig = new AppConfig(
              this.titleService,
              newConfig,
              this.sanitizer,
              this.languageService.active.code
            );
            this.titleService.setTitle(this.appService.appConfig.appTitle);
            this.appService.globalWarning = this.appService.appConfig.globalWarningText();
          }
        }),
        catchError(() => of(null))
      );

      const logo$ = this.backendService.getAppLogo().pipe(
        tap(newLogo => {
          this.appService.appLogo = standardLogo;
          if (newLogo) {
            if (newLogo.data && newLogo.data.length > 0) this.appService.appLogo.data = newLogo.data;
            if (newLogo.bodyBackground && newLogo.bodyBackground.length > 0) {
              this.appService.appLogo.bodyBackground = newLogo.bodyBackground;
            }
            if (newLogo.boxBackground && newLogo.boxBackground.length > 0) {
              this.appService.appLogo.boxBackground = newLogo.boxBackground;
            }
          }
          if (this.appService.appLogo.bodyBackground) {
            document.documentElement.style.setProperty('--st-body-background', this.appService.appLogo.bodyBackground);
          }
          if (this.appService.appLogo.boxBackground) {
            document.documentElement.style.setProperty('--st-box-background', this.appService.appLogo.boxBackground);
          }
        }),
        catchError(() => of(null))
      );

      const token = localStorage.getItem('id_token');
      const auth$ = token ?
        this.backendService.getAuthData().pipe(
          tap(authData => {
            this.appService.authData = authData;
            if (authData.userId) this.heartbeatService.start();
          }),
          catchError(error => {
            this.appService.setAuthCheckFailed(isNoAnswer(error));
            this.appService.authInitializationStatus$.next('complete');
            return of(null);
          })
        ) :
        of(null).pipe(tap(() => this.appService.authInitializationStatus$.next('complete')));

      forkJoin([config$, logo$, auth$]).subscribe(() => {
        this.appService.dataLoading = false;
      });

      window.addEventListener('message', event => {
        this.appService.processMessagePost(event);
      }, false);
    });
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }
}
