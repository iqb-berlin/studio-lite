import { BehaviorSubject, Subject } from 'rxjs';
import {
  EventEmitter, Injectable, Output, signal
} from '@angular/core';
import { AuthDataDto, AppLogoDto, ConfigDto } from '@studio-lite-lib/api-dto';
import { Title } from '@angular/platform-browser';
import { AppHttpError } from '../classes/app-http-error.class';
import { AppConfig } from '../classes/app-config.class';
import { isNoAnswerStatus } from '../utils/no-answer.utils';
import { httpErrorTextKey } from '../pipes/http-error-text-key.pipe';

export const standardLogo: AppLogoDto = {
  data: 'assets/studio-logo-144.png',
  bodyBackground: '#7fafb1',
  boxBackground: '#eeeeee'
};
export const defaultAppConfig = <ConfigDto>{
  appTitle: { de: 'IQB-Studio' },
  introHtml: {},
  imprintHtml: {},
  globalWarningText: {},
  globalWarningExpiredHour: 0,
  globalWarningExpiredDay: new Date(),
  hasUsers: true
};

/**
 * What the whole application shares: who is logged in and what they may reach, the appearance the
 * installation has been given, the error messages waiting to be shown, and the messages arriving
 * from hosted modules.
 *
 * It also holds the clock skew against the server, and {@link getServerTime} is what every
 * time-based decision in the frontend asks -- a browser whose clock is off must not decide when a
 * session ends.
 */
@Injectable({
  providedIn: 'root'
})
export class AppService {
  static defaultAuthData = <AuthDataDto>{
    userId: 0,
    userName: '',
    userLongName: '',
    isAdmin: false,
    workspaces: [],
    reviews: []
  };

  private _authData = AppService.defaultAuthData;
  isLoggedInKeycloak = false;
  appConfig: AppConfig;
  appLogo: AppLogoDto | null = null;
  errorMessages: AppHttpError[] = [];
  errorMessageCounter = 0;
  errorMessagesDisabled = false;
  globalWarning = '';
  postMessage$ = new Subject<MessageEvent>();
  dataLoading: boolean | number = false;
  serverTimeOffset = 0; // clock skew compensation in ms (serverTime - clientTime)
  authInitializationStatus$ = new BehaviorSubject<'pending' | 'complete'>('pending');
  @Output() authDataChanged = new EventEmitter<AuthDataDto>();
  // A stored login could not be checked because the server did not answer. The start page then
  // offers to try again instead of the login form: the login may well still be valid (#2112).
  private readonly authCheckFailedState = signal(false);
  readonly authCheckFailed = this.authCheckFailedState.asReadonly();
  // While the start page says that the server does not answer, a message saying the same in general
  // words only covers it (#2112).
  private readonly noAnswerHintShownState = signal(false);

  set authData(authData: AuthDataDto) {
    this._authData = authData;
    this.authCheckFailedState.set(false);
    this.authDataChanged.emit(authData);
    this.authInitializationStatus$.next('complete');
  }

  get authData(): AuthDataDto {
    return this._authData;
  }

  // A check can only have failed while no login is known. The start page asks for the auth data a
  // second time, and once one of the two answers has come in, the other one failing must not hide
  // the workspaces behind the hint.
  setAuthCheckFailed(failed: boolean): void {
    const loginKnown = this._authData.userId > 0 || this._authData.reviews.length > 0;
    this.authCheckFailedState.set(failed && !loginKnown);
  }

  setNoAnswerHintShown(shown: boolean): void {
    this.noAnswerHintShownState.set(shown);
    if (shown) {
      this.errorMessages = this.errorMessages.filter(message => !isNoAnswerStatus(message.status));
    }
  }

  constructor(
    private titleService: Title
  ) {
    this.appConfig = new AppConfig(this.titleService);
  }

  getServerTime(): number {
    return Date.now() + this.serverTimeOffset;
  }

  processMessagePost(postData: MessageEvent): void {
    const msgData = postData.data;
    const msgType = msgData.type;
    if ((typeof msgType !== 'undefined') && (msgType !== null)) {
      this.postMessage$.next(postData);
    }
  }

  isWorkspaceGroupAdmin(workspaceId: number): boolean {
    let myReturn = false;
    this.authData.workspaces.forEach(wsGroup => {
      wsGroup.workspaces.forEach(ws => {
        if (ws.id === workspaceId) myReturn = wsGroup.isAdmin;
      });
    });
    return myReturn;
  }

  /** The text the error box shows for the error: that of a refusal of the gateway, or of its status. */
  private static errorTextKey(error: AppHttpError): string {
    return error.key === `${error.status}` ? httpErrorTextKey(error.status) : `app-http-error.${error.key}`;
  }

  addErrorMessage(error: AppHttpError) {
    if (this.noAnswerHintShownState() && isNoAnswerStatus(error.status)) return;
    if (!this.errorMessagesDisabled) {
      // Grouped by the text the box shows: statuses without a text of their own share one, and by
      // status they stood there twice (#2337). A refusal of the gateway has a text of its own: a 403
      // for automation is not a missing permission.
      const textKey = AppService.errorTextKey(error);
      const alikeErrors = this.errorMessages.filter(e => AppService.errorTextKey(e) === textKey);
      if (alikeErrors.length > 0) {
        alikeErrors[0].message += `; ${error.message}`;
      } else {
        this.errorMessageCounter += 1;
        error.id = this.errorMessageCounter;
        this.errorMessages.push(error);
      }
    }
  }

  removeErrorMessage(error: AppHttpError) {
    for (let i = 0; i < this.errorMessages.length; i++) {
      if (this.errorMessages[i].id === error.id) {
        this.errorMessages.splice(i, 1);
      }
    }
  }

  clearErrorMessages() {
    this.errorMessages = [];
  }
}
