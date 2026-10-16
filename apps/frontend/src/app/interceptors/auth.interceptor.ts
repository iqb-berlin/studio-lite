import { Inject, Injectable } from '@angular/core';
import {
  HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpResponse, HttpErrorResponse
} from '@angular/common/http';
import {
  finalize, Observable, throwError, filter, take, switchMap, catchError, tap, fromEvent, timeout, map, of, shareReplay
} from 'rxjs';
import { Router } from '@angular/router';
import { isGateRefusal } from '@iqb/gate-angular';
import { GATE_PREFIX } from '@iqb/gate-protocol';
import { AppService } from '../services/app.service';
import { BackendService } from '../services/backend.service';
import { AppHttpError } from '../classes/app-http-error.class';
import { SERVER_TIME_OFFSET_DEADBAND_MS } from '../app.constants';
import { isSessionEnded } from '../utils/session-ended.utils';
import { ERRORS_SHOWN_BY_CALLER, IS_BACKGROUND_REQUEST, SKIP_TOKEN_REFRESH } from './request-classification';

/**
 * Everything that happens to every request on its way out and back: the bearer token and the app
 * version go on it, a 401 is answered by refreshing the token once and repeating the request, and a
 * failure that is nobody's doing, or that the caller shows itself, is kept out of the error messages.
 *
 * Which of those a request wants is declared at the call site through the contexts in
 * `request-classification.ts`, not guessed from its URL.
 *
 * The server's `Date` header is read along the way and becomes the clock skew every time-based
 * decision in the frontend is then measured against.
 *
 * The requests of the gateway in front (iqb-gate: its challenge) pass untouched: the studio's token
 * is none of the gateway's business, and the gateway's library handles their failures itself.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthInterceptor implements HttpInterceptor {
  // The refresh this tab has under way, shared by every request waiting for it. It ends in the access
  // token to go on with, or fails, and is null again once it has ended.
  private refresh$: Observable<string> | null = null;

  constructor(
    @Inject('APP_VERSION') readonly appVersion: string,
    private appService: AppService,
    private backendService: BackendService,
    private router: Router
  ) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (AuthInterceptor.isGateRequest(req)) return next.handle(req);
    const idToken = localStorage.getItem('id_token');
    let httpErrorInfo: AppHttpError | null = null;

    const isBackgroundRequest = req.context.get(IS_BACKGROUND_REQUEST);

    return next.handle(this.addToken(req, idToken))
      .pipe(
        tap(event => {
          if (event instanceof HttpResponse) {
            const serverDate = event.headers.get('Date');
            if (serverDate) {
              const measuredOffset = new Date(serverDate).getTime() - Date.now();
              // The Date header only has second resolution; changes within the
              // deadband are measurement jitter, not real clock skew.
              if (Math.abs(measuredOffset - this.appService.serverTimeOffset) > SERVER_TIME_OFFSET_DEADBAND_MS) {
                this.appService.serverTimeOffset = measuredOffset;
              }
            }
          }
        }),
        catchError(error => {
          if (error.status === 401 && !req.context.get(SKIP_TOKEN_REFRESH)) {
            return this.handle401Error(req, next, idToken);
          }
          // The gateway in front (iqb-gate) refused it, and its library has already said why
          if (isGateRefusal(error)) return throwError(() => error);
          httpErrorInfo = new AppHttpError(error);
          return throwError(() => error);
        }),
        finalize(() => {
          if (httpErrorInfo) {
            // Suppress error alerts for background refreshes/activity syncs if they fail with 401
            // This happens naturally when a session expires
            if (isBackgroundRequest && httpErrorInfo.status === 401) {
              return;
            }
            this.report(req, httpErrorInfo);
          }
        })
      );
  }

  private static isGateRequest(request: HttpRequest<unknown>): boolean {
    return request.url === GATE_PREFIX || request.url.startsWith(`${GATE_PREFIX}/`);
  }

  private report(request: HttpRequest<unknown>, httpErrorInfo: AppHttpError): void {
    if (request.context.get(ERRORS_SHOWN_BY_CALLER).includes(httpErrorInfo.status)) return;
    httpErrorInfo.method = request.method;
    httpErrorInfo.urlWithParams = request.urlWithParams;
    this.appService.addErrorMessage(httpErrorInfo);
  }

  /**
   * Sends a request again under a renewed token. Its failure has to be reported here: the
   * repetition replaces the original stream, so the catchError in intercept() never sees it.
   *
   * A 401 that survives a fresh token cannot mean "not logged in" -- the session was renewed a
   * moment ago. The API used to answer a workspace the user has no access to that way; it sends a
   * 403 since #1706, but a 401 that still gets here is shown as the missing permission it must be
   * (#1694). Unless the API says the session has ended: a new password or a logout elsewhere came
   * between the refresh and the repetition, and the tab leaves as after a refused refresh (#2115).
   * The caller gets the original error.
   */
  private repeat(
    request: HttpRequest<unknown>,
    next: HttpHandler,
    token: string
  ): Observable<HttpEvent<unknown>> {
    return next.handle(this.addToken(request, token)).pipe(
      catchError((error: HttpErrorResponse) => {
        if (isGateRefusal(error)) return throwError(() => error);
        return isSessionEnded(error).pipe(
          switchMap(sessionEnded => {
            if (sessionEnded) {
              this.endSession();
            } else {
              const httpErrorInfo = new AppHttpError(error);
              if (httpErrorInfo.status === 401) {
                httpErrorInfo.status = 403;
              }
              this.report(request, httpErrorInfo);
            }
            return throwError(() => error);
          })
        );
      })
    );
  }

  private addToken(request: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
    return request.clone({
      setHeaders: token ? {
        Authorization: `Bearer ${token}`,
        'app-version': this.appVersion
      } : {
        'app-version': this.appVersion
      }
    });
  }

  private handle401Error(
    request: HttpRequest<unknown>,
    next: HttpHandler,
    failedToken: string | null
  ): Observable<HttpEvent<unknown>> {
    if (this.refresh$) {
      return this.repeatAfter(this.refresh$, request, next);
    }

    const lockTime = parseInt(localStorage.getItem('st_refresh_lock') || '0', 10);
    const isLocked = lockTime && (Date.now() - lockTime < 5000);
    const currentToken = localStorage.getItem('id_token');

    if (isLocked) {
      if (currentToken && currentToken !== failedToken) {
        // Another tab refreshed it just now. Retry immediately.
        return this.repeat(request, next, currentToken);
      }

      // Wait for another tab to finish refreshing. If it times out or brings no token, refresh
      // ourselves. That fallback covers the waiting only: were it to sit behind the repetition,
      // a request failing for its own reason would set off a second refresh (#1694).
      // A lock left by a tab that was reloaded or closed while refreshing makes every request of
      // a page wait here at once. The first to time out refreshes, the others wait for it: a
      // second refresh with the same token would be refused and log out a session that was just
      // renewed (#2110).
      return fromEvent<StorageEvent>(window, 'storage').pipe(
        filter(event => event.key === 'id_token'),
        take(1),
        timeout({
          each: 5000,
          with: () => throwError(() => new Error('Storage event timeout'))
        }),
        map(event => event.newValue),
        catchError(() => of(null)),
        switchMap(newToken => {
          if (newToken) return this.repeat(request, next, newToken);
          if (this.refresh$) return this.repeatAfter(this.refresh$, request, next);
          // This tab's own refresh may have ended while the request waited: storage events
          // reach only the other tabs.
          const storedToken = localStorage.getItem('id_token');
          return storedToken && storedToken !== failedToken ?
            this.repeat(request, next, storedToken) :
            this.performRefresh(request, next);
        })
      );
    }

    return this.performRefresh(request, next);
  }

  /**
   * Repeats a request with the token a refresh of this tab ends in, or fails it with that refresh.
   * Only the request is repeated behind the refresh: a repetition that fails as well -- as it did for
   * a workspace the user has no access to, which the API answered with 401 until #1706 -- must not
   * count as a failed refresh, or a session that had just been renewed is logged out (#1694).
   */
  private repeatAfter(
    refresh$: Observable<string>,
    request: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    return refresh$.pipe(switchMap(accessToken => this.repeat(request, next, accessToken)));
  }

  private performRefresh(
    request: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    localStorage.setItem('st_refresh_lock', Date.now().toString());

    const refreshToken = localStorage.getItem('refresh_token');
    if (refreshToken) {
      // A failure that reaches the requests unchanged is a refresh that got no answer about the
      // session: no connection, or an error of the server. That is no reason to log out -- the
      // session is fine, and logging out without reaching the server left it behind (#2110). The
      // tokens stay, the refresh's own failure is reported by intercept(), and the next request
      // refreshes again.
      const refresh$ = this.backendService.refresh(refreshToken).pipe(
        switchMap(tokenData => {
          if (tokenData) {
            const { accessToken, refreshToken: newRefreshToken } = tokenData;
            localStorage.setItem('id_token', accessToken);
            localStorage.setItem('refresh_token', newRefreshToken);
            return of(accessToken);
          }
          // Refused. If this browser holds another pair by now, another tab exchanged the token
          // first and the session goes on under that pair; logging out would end it for every
          // tab (#2110).
          const storedRefreshToken = localStorage.getItem('refresh_token');
          const storedAccessToken = localStorage.getItem('id_token');
          if (storedAccessToken && storedRefreshToken && storedRefreshToken !== refreshToken) {
            return of(storedAccessToken);
          }
          this.endSession();
          return throwError(() => new Error('Refresh failed'));
        }),
        finalize(() => {
          this.refresh$ = null;
          localStorage.removeItem('st_refresh_lock');
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
      this.refresh$ = refresh$;
      // The refresh runs to its end on a subscription of its own. Hanging on the request that set
      // it off, it was aborted when that request was cancelled -- a second click, leaving the view
      // -- after the server had exchanged the token: the answer was lost, and the tab waited for
      // this refresh for good (#2110).
      refresh$.subscribe({ error: () => {} });
      return this.repeatAfter(refresh$, request, next);
    }

    // Safety fallback: if no refresh token
    localStorage.removeItem('st_refresh_lock');
    this.endSession();
    const error = new Error('No refresh token available') as Error & { status?: number };
    error.status = 401;
    return throwError(() => error);
  }

  /** Drops the tokens of a session the server will not continue and returns to the start page. */
  private endSession(): void {
    this.backendService.logout();
    this.router.navigate(['/home']);
  }
}
