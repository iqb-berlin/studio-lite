import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { UserSessionInfoDto } from '@studio-lite-lib/api-dto';
import { UserSessionsComponent } from './user-sessions.component';
import { I18nService } from '../../../../services/i18n.service';

// Where an administrator picks the single session to end (#2508)
describe('UserSessionsComponent', () => {
  let fixture: ComponentFixture<UserSessionsComponent>;
  let end: jest.Mock;
  const sessions = signal<UserSessionInfoDto[]>([]);

  const texts: Record<string, string> = {
    'user.session-active': 'Aktiv',
    'user.session-passive': 'Passiv',
    'user.session-orphaned': 'Verwaist',
    'user.own-session': 'Diese Session',
    'user.end-session': 'Beenden',
    'user.no-sessions': 'keine'
  };

  const session = (
    sessionId: string,
    activityStatus: UserSessionInfoDto['activityStatus'],
    lastActivity: string
  ): UserSessionInfoDto => ({ sessionId, activityStatus, lastActivity: new Date(lastActivity) });

  // An access token is three base64url parts; only the payload is read.
  const storeTokenOfSession = (sid: string): void => {
    localStorage.setItem('id_token', `x.${btoa(JSON.stringify({ sub: 1, sid }))}.x`);
  };

  const rows = (): string[][] => Array.from<HTMLElement>(
    fixture.nativeElement.querySelectorAll('[data-cy="user-sessions-row"]')
  ).map(row => Array.from(row.children).map(cell => cell.textContent?.trim() ?? ''));

  const open = (): void => {
    fixture = TestBed.createComponent(UserSessionsComponent);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    end = jest.fn();
    sessions.set([]);
    localStorage.removeItem('id_token');
    await TestBed.configureTestingModule({
      imports: [UserSessionsComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { name: 'hugo', sessions, end } },
        { provide: I18nService, useValue: { shortDateTimeFormat: 'dd.MM., HH:mm' } }
      ]
    }).compileComponents();
    const translateService = TestBed.inject(TranslateService);
    translateService.setTranslation('de', texts);
    translateService.use('de');
  });

  afterEach(() => localStorage.removeItem('id_token'));

  it('should list every session, the latest first, each with a button to end it', () => {
    sessions.set([
      session('passive-1', 'passive', '2026-12-14T09:00:00'),
      session('active-1', 'active', '2026-12-15T14:32:00'),
      session('orphaned-1', 'orphaned', '2026-12-15T08:00:00')
    ]);
    open();

    expect(rows()).toEqual([
      ['Aktiv', '15.12., 14:32', 'Beenden'],
      ['Verwaist', '15.12., 08:00', 'Beenden'],
      ['Passiv', '14.12., 09:00', 'Beenden']
    ]);
  });

  it('should name the session the administrator works in and offer no way to end it', () => {
    storeTokenOfSession('own');
    sessions.set([
      session('own', 'active', '2026-12-15T14:32:00'),
      session('other', 'passive', '2026-12-14T09:00:00')
    ]);
    open();

    expect(rows().map(row => row[2])).toEqual(['Diese Session', 'Beenden']);
  });

  it('should hand the session whose button was clicked to the list', () => {
    const passive = session('passive-1', 'passive', '2026-12-14T09:00:00');
    sessions.set([session('active-1', 'active', '2026-12-15T14:32:00'), passive]);
    open();

    fixture.nativeElement.querySelectorAll('[data-cy="user-sessions-end"]')[1].click();

    expect(end).toHaveBeenCalledWith(passive);
  });

  // An ended session leaves the list with its next poll, and the open dialog with it.
  it('should follow the sessions the list holds while it is open', () => {
    sessions.set([session('active-1', 'active', '2026-12-15T14:32:00')]);
    open();

    sessions.set([]);
    fixture.detectChanges();

    expect(rows()).toEqual([]);
    expect(fixture.nativeElement.querySelector('[data-cy="user-sessions-none"]').textContent.trim()).toBe('keine');
  });
});
