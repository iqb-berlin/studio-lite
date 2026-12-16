import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { HelpWindowComponent } from './help-window.component';
import { HelpService } from '../../services/help.service';
import { LanguageService } from '../../services/language.service';
import { HeartbeatService } from '../../services/heartbeat.service';
import { TrackIframeActivityDirective } from '../../directives/track-iframe-activity.directive';

describe('HelpWindowComponent', () => {
  let fixture: ComponentFixture<HelpWindowComponent>;
  let help: HelpService;
  let code: string;

  const element = (cy: string): HTMLElement => fixture.nativeElement.querySelector(`[data-cy="${cy}"]`);
  const frames = (): HTMLIFrameElement[] => Array.from(fixture.nativeElement.querySelectorAll('iframe'));
  const placeOf = (rect: { left: number; top: number; width: number; height: number }): void => {
    jest.spyOn(element('help-window'), 'getBoundingClientRect')
      .mockReturnValue({
        ...rect, x: rect.left, y: rect.top, right: 0, bottom: 0, toJSON: () => rect
      });
  };

  beforeEach(() => {
    code = 'de';
    TestBed.configureTestingModule({
      imports: [HelpWindowComponent, TranslateModule.forRoot()],
      providers: [
        { provide: LanguageService, useFactory: () => ({ active: { code } }) },
        { provide: HeartbeatService, useValue: { registerUserActivity: jest.fn() } }
      ]
    });
    help = TestBed.inject(HelpService);
    help.show('index.html');
    fixture = TestBed.createComponent(HelpWindowComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    sessionStorage.clear();
    localStorage.clear();
  });

  // Sent to another page, a frame would add a step to the browser's history, and Back would page through the help
  it('should load each page asked for in a frame of its own', () => {
    const first = frames()[0];
    help.show('unit-lock.html#held');
    fixture.detectChanges();

    expect(frames()).toHaveLength(1);
    expect(frames()[0]).not.toBe(first);
    expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/unit-lock.html#held`);
  });

  // the mouse in the studio counts as input, and the window is part of it
  it('should count input in the help as input in the studio', () => {
    expect(fixture.debugElement.query(By.css('iframe')).injector.get(TrackIframeActivityDirective)).toBeTruthy();
  });

  it('should go to the start page of the help, open the page shown in a new tab, and close', () => {
    help.loaded(`${document.baseURI}help/de/unit-lock.html`);
    fixture.detectChanges();
    expect(element('help-window-new-tab').getAttribute('href')).toBe(`${document.baseURI}help/de/unit-lock.html`);
    expect(element('help-window-new-tab').getAttribute('target')).toBe('_blank');

    help.show('unit-lock.html#held');
    element('help-window-home').click();
    expect(help.request()).toEqual({ page: 'index.html' });

    element('help-window-close').click();
    expect(help.isOpen()).toBe(false);
  });

  it('should stand where it was left, but no further out of a smaller browser window than its title bar allows', () => {
    help.placeAt({
      left: window.innerWidth + 300, top: -40, width: 400, height: 500
    });
    fixture.detectChanges();

    const { style } = element('help-window');
    expect(style.left).toBe(`${window.innerWidth - 120}px`);
    expect(style.top).toBe('0px');
    expect(style.width).toBe('400px');
  });

  it('should keep the place it is moved to in its position, not in the transform of the dragging', () => {
    placeOf({
      left: 30, top: 60, width: 440, height: 600
    });
    // of the drag's end, the window uses only its source
    const reset = jest.fn();
    fixture.debugElement.query(By.css('[data-cy="help-window"]'))
      .triggerEventHandler('cdkDragEnded', { source: { reset } });

    expect(help.place()).toEqual({
      left: 30, top: 60, width: 440, height: 600
    });
    expect(reset).toHaveBeenCalled();
  });

  // the corner the window is sized at belongs to the window itself; the browser sizes it as well, below the band
  it('should keep a size it is dragged to at its corner, not one the browser gives it', () => {
    const press = (target: HTMLElement): boolean => target.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    const release = (): boolean => document.dispatchEvent(new Event('pointerup'));
    placeOf({
      left: 30, top: 60, width: 440, height: 600
    });

    // sized while the frame in it is used, or with no press at all
    press(frames()[0]);
    placeOf({
      left: 30, top: 90, width: 440, height: 570
    });
    release();
    expect(help.place()).toBeNull();

    // pressed at the corner and let go where it was
    press(element('help-window'));
    release();
    expect(help.place()).toBeNull();

    press(element('help-window'));
    placeOf({
      left: 30, top: 90, width: 520, height: 570
    });
    release();
    expect(help.place()).toEqual({
      left: 30, top: 90, width: 520, height: 570
    });
  });
});
