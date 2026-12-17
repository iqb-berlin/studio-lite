import {
  ComponentFixture, fakeAsync, flushMicrotasks, TestBed
} from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { AuthDataDto, VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { HelpWindowComponent } from './help-window.component';
import { HelpService } from '../../services/help.service';
import { LanguageService } from '../../services/language.service';
import { HeartbeatService } from '../../services/heartbeat.service';
import { TrackIframeActivityDirective } from '../../directives/track-iframe-activity.directive';
import { AppService } from '../../services/app.service';
import { ModuleService } from '../../services/module.service';
import { WorkspaceService } from '../../modules/workspace/services/workspace.service';
import { VeronaModuleClass } from '../../models/verona-module.class';

const veronaModule = (key: string, name: string, helpUrl: string | null): VeronaModuleClass => new VeronaModuleClass({
  key,
  sortKey: key,
  metadata: { name, version: `${key.split('@')[1]}.2` } as VeronaModuleMetadataDto,
  helpUrl
});

describe('HelpWindowComponent', () => {
  let fixture: ComponentFixture<HelpWindowComponent>;
  let help: HelpService;
  let code: string;
  let app: { authData: { userId: number }; authDataChanged: Subject<AuthDataDto> };
  let modules: {
    editors: Record<string, VeronaModuleClass>;
    players: Record<string, VeronaModuleClass>;
    schemers: Record<string, VeronaModuleClass>;
    widgets: Record<string, VeronaModuleClass>;
    listVersion: ReturnType<typeof signal<number>>;
    widgetVersion: ReturnType<typeof signal<number>>;
    loadList: jest.Mock;
    loadWidgets: jest.Mock;
  };
  let workspace: { settingsLoaded: ReturnType<typeof signal<boolean>>; workspaceSettings: object };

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
    app = { authData: { userId: 1 }, authDataChanged: new Subject() };
    modules = {
      editors: {
        'editor-a@1.0': veronaModule('editor-a@1.0', 'Editor A', 'https://example.org/editor/{version}/{lang}/')
      },
      players: { 'player-a@2.1': veronaModule('player-a@2.1', 'Player A', null) },
      schemers: { 'schemer-a@2.0': veronaModule('schemer-a@2.0', 'Schemer A', 'https://example.org/schemer/') },
      widgets: {},
      listVersion: signal(1),
      widgetVersion: signal(1),
      loadList: jest.fn().mockResolvedValue(undefined),
      loadWidgets: jest.fn().mockResolvedValue(true)
    };
    workspace = {
      settingsLoaded: signal(false),
      workspaceSettings: {
        defaultEditor: 'editor-a@1.0', defaultPlayer: 'player-a@2.1', defaultSchemer: 'schemer-a@2.0'
      }
    };
    TestBed.configureTestingModule({
      imports: [HelpWindowComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: LanguageService, useFactory: () => ({ active: { code } }) },
        { provide: HeartbeatService, useValue: { registerUserActivity: jest.fn() } },
        { provide: AppService, useFactory: () => app },
        { provide: ModuleService, useFactory: () => modules },
        { provide: WorkspaceService, useFactory: () => workspace }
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

  // whoever reviews by the link of a review is not in the studio, and gets its chapter on reviewing alone (#2524)
  it('should show a chapter alone without the choice of a module, and go home to the chapter', () => {
    help.confine('review.html');
    help.show('review.html#comment');
    fixture.detectChanges();

    expect(element('help-window-source')).toBeNull();
    expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/review.html?alone#comment`);
    expect(element('help-window-new-tab').getAttribute('href'))
      .toBe(`${document.baseURI}help/de/review.html?alone#comment`);

    element('help-window-home').click();
    expect(help.request()).toEqual({ page: 'review.html' });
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

  // a browser window made smaller or zoomed into while the help window stands near its edge
  it('should follow a browser window that becomes smaller, reckoned from the width it shows', () => {
    const innerWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    const narrowTo = (width: number): void => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
    };
    try {
      narrowTo(1920);
      help.placeAt({
        left: 1290, top: 100, width: 620, height: 500
      });
      fixture.detectChanges();
      expect(element('help-window').style.left).toBe('1290px');

      narrowTo(960);
      expect(element('help-window').style.left).toBe('840px');

      // shown 384 px wide, of which 120 px stay in view
      help.placeAt({
        left: -600, top: 100, width: 620, height: 500
      });
      narrowTo(400);
      expect(element('help-window').style.left).toBe('-264px');
    } finally {
      if (innerWidth) Object.defineProperty(window, 'innerWidth', innerWidth);
      else Reflect.deleteProperty(window, 'innerWidth');
    }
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

    // moved while a smaller browser window shows it smaller: the size kept stays
    placeOf({
      left: 50, top: 80, width: 300, height: 400
    });
    fixture.debugElement.query(By.css('[data-cy="help-window"]'))
      .triggerEventHandler('cdkDragEnded', { source: { reset } });
    expect(help.place()).toEqual({
      left: 50, top: 80, width: 440, height: 600
    });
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

  describe('the help of a module (#2526)', () => {
    const moduleFrame = (): HTMLIFrameElement => element('help-window-module-frame') as HTMLIFrameElement;
    const choose = (source: 'studio' | 'module'): void => {
      element(`help-window-source-${source}`).querySelector('button')!.click();
      flushMicrotasks();
      fixture.detectChanges();
    };
    const inWorkspaceOn = (url: string): void => {
      workspace.settingsLoaded.set(true);
      jest.spyOn(TestBed.inject(Router), 'url', 'get').mockReturnValue(url);
    };

    it.each([
      ['/a/5/12/schemer', 'schemer-a@2.0'],
      ['/a/5/12/(preview//secondary:editor)', 'player-a@2.1'],
      ['/a/5/12/properties', 'editor-a@1.0']
    ])('should offer in a workspace on %s the module its settings name', fakeAsync((url: string, key: string) => {
      inWorkspaceOn(url);

      choose('module');

      expect(help.moduleRequest()).toEqual({ key });
    }));

    it('should offer the module chosen last outside a workspace, even where it was in a workspace', fakeAsync(() => {
      inWorkspaceOn('/a/5/12/schemer');
      choose('module');
      help.showModule('player-a@2.1');
      choose('studio');
      workspace.settingsLoaded.set(false);

      choose('module');

      expect(help.moduleRequest()).toEqual({ key: 'player-a@2.1' });
    }));

    it('should show the help of a module in a sandboxed frame that does not watch for activity', fakeAsync(() => {
      choose('module');

      expect(frames()).toHaveLength(1);
      expect(moduleFrame().getAttribute('src')).toBe('https://example.org/editor/1.0.2/de/');
      expect(moduleFrame().getAttribute('sandbox')).toBe('allow-scripts');
      expect(moduleFrame().getAttribute('referrerpolicy')).toBe('no-referrer');
      expect(fixture.debugElement.query(By.css('iframe')).injector.get(TrackIframeActivityDirective, null)).toBeNull();
      expect(element('help-window-new-tab').getAttribute('href')).toBe('https://example.org/editor/1.0.2/de/');
    }));

    it('should go to the start address of the module\'s help, in a frame of its own', fakeAsync(() => {
      choose('module');
      const first = moduleFrame();

      element('help-window-home').click();
      fixture.detectChanges();

      expect(moduleFrame()).not.toBe(first);
      expect(help.moduleRequest()).toEqual({ key: 'editor-a@1.0' });
    }));

    it('should say where a help is set for a module without one', fakeAsync(() => {
      choose('module');
      help.showModule('player-a@2.1');
      fixture.detectChanges();

      expect(frames()).toHaveLength(0);
      expect(element('help-window-no-module-help')).toBeTruthy();
      expect(element('help-window-new-tab')).toBeNull();
    }));

    it('should show the studio\'s help again at the page it showed last', fakeAsync(() => {
      help.loaded(`${document.baseURI}help/de/unit-lock.html`);
      choose('module');

      choose('studio');

      expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/unit-lock.html`);
    }));

    it.each<[string, () => void]>([
      ['the studio\'s help is chosen again', () => choose('studio')],
      ['a page of it is asked for, as by the band', () => help.show('unit-lock.html#held')]
    ])('should stay with the studio\'s help when %s while the modules are still loading', fakeAsync(
      (_: string, meanwhile: () => void) => {
        element('help-window-source-module').querySelector('button')!.click();
        meanwhile();
        flushMicrotasks();

        expect(help.source()).toBe('studio');
      }
    ));

    it('should load the modules again after a reload on the help of a module', fakeAsync(() => {
      help.showModule('schemer-a@2.0');
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [HelpWindowComponent, TranslateModule.forRoot()],
        providers: [
          provideRouter([]),
          { provide: LanguageService, useValue: { active: { code: 'de' } } },
          { provide: AppService, useValue: app },
          { provide: ModuleService, useValue: modules },
          { provide: WorkspaceService, useValue: workspace }
        ]
      });
      modules.loadList.mockClear();
      fixture = TestBed.createComponent(HelpWindowComponent);
      fixture.detectChanges();
      flushMicrotasks();
      fixture.detectChanges();

      expect(modules.loadList).toHaveBeenCalled();
      expect(moduleFrame().getAttribute('src')).toBe('https://example.org/schemer/');
    }));

    it('should offer no module before the login, and show the studio\'s help instead', fakeAsync(() => {
      choose('module');

      app.authDataChanged.next({ userId: 0 } as AuthDataDto);
      fixture.detectChanges();

      expect(element('help-window-source')).toBeNull();
      expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/index.html`);
    }));
  });
});
