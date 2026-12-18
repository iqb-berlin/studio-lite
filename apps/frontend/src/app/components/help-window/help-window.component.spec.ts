import {
  ComponentFixture, fakeAsync, flushMicrotasks, TestBed
} from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router, UrlSerializer } from '@angular/router';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { AuthDataDto, VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { HelpWindowComponent } from './help-window.component';
import { HelpService } from '../../services/help.service';
import { LanguageService } from '../../services/language.service';
import { HeartbeatService } from '../../services/heartbeat.service';
import { AppService } from '../../services/app.service';
import { ModuleService } from '../../services/module.service';
import { WorkspaceService } from '../../modules/workspace/services/workspace.service';
import { VeronaModuleClass } from '../../models/verona-module.class';
import { LanguageUrlSerializer } from '../../services/language-url-serializer';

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

  const configure = (): void => {
    TestBed.configureTestingModule({
      imports: [HelpWindowComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        {
          provide: LanguageService,
          useFactory: () => ({ active: { code }, codes: ['de', 'en'], prefix: code === 'de' ? '' : `/${code}` })
        },
        { provide: UrlSerializer, useClass: LanguageUrlSerializer },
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
    configure();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('should go to the start page of the help, and close', () => {
    help.show('unit-lock.html#held');
    element('help-window-home').click();
    expect(help.request()).toEqual({ page: 'index.html' });

    element('help-window-close').click();
    expect(help.isOpen()).toBe(false);
  });

  // in a tab of its own, the help has the choice of a module as well, and its address leads there again (#2588)
  describe('in a new tab', () => {
    const tab = (): { href: string; target: string | null; params: Record<string, string> } => {
      fixture.detectChanges();
      const link = element('help-window-new-tab');
      const href = link.getAttribute('href') ?? '';
      const { hash } = new URL(href);
      return {
        href,
        target: link.getAttribute('target'),
        params: TestBed.inject(Router).parseUrl(hash.slice(1)).queryParams
      };
    };

    it('should open the studio\'s page for the help at the page shown, a section of it as well', () => {
      help.loaded(`${document.baseURI}help/de/unit-lock.html#held`);

      expect(tab().href.startsWith(`${document.baseURI}#/help?`)).toBe(true);
      expect(tab().target).toBe('_blank');
      expect(tab().params).toEqual({ page: 'unit-lock.html#held' });
    });

    it('should open it in the language of the interface', () => {
      TestBed.resetTestingModule();
      code = 'en';
      configure();

      expect(tab().href.startsWith(`${document.baseURI}#/en/help?`)).toBe(true);
    });

    it('should open it at the help of the module shown, also of one that has none', () => {
      help.showModule('editor-a@1.0');
      expect(tab().params).toEqual({ page: 'index.html', module: 'editor-a@1.0' });

      help.showModule('player-a@2.1');
      expect(tab().params).toEqual({ page: 'index.html', module: 'player-a@2.1' });
    });
  });

  // whoever reviews by the link of a review is not in the studio, and gets its chapter on reviewing alone (#2524)
  it('should show a chapter alone without the choice of a module, also in a new tab, and go home to it', () => {
    help.confine('review.html');
    help.show('review.html#comment');
    fixture.detectChanges();

    expect(element('help-window-source')).toBeNull();
    expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/review.html?alone#comment`);
    // in a new tab as well: the page alone, as the window has no choice of a module there either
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

    it('should go to the start address of the module\'s help, in a frame of its own', fakeAsync(() => {
      choose('module');
      const first = moduleFrame();

      element('help-window-home').click();
      fixture.detectChanges();

      expect(moduleFrame()).not.toBe(first);
      expect(help.moduleRequest()).toEqual({ key: 'editor-a@1.0' });
    }));
  });
});
