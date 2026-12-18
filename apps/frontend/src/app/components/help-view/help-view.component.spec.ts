import {
  ComponentFixture, fakeAsync, flushMicrotasks, TestBed
} from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { AuthDataDto, VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { HelpViewComponent } from './help-view.component';
import { HelpModuleRequest, HelpPageRequest } from '../../services/help.service';
import { LanguageService } from '../../services/language.service';
import { HeartbeatService } from '../../services/heartbeat.service';
import { TrackIframeActivityDirective } from '../../directives/track-iframe-activity.directive';
import { AppService } from '../../services/app.service';
import { ModuleService } from '../../services/module.service';
import { VeronaModuleClass } from '../../models/verona-module.class';
import { InstalledModuleKeys } from '../../utils/help-module.utils';

const veronaModule = (key: string, name: string, helpUrl: string | null): VeronaModuleClass => new VeronaModuleClass({
  key,
  sortKey: key,
  metadata: { name, version: `${key.split('@')[1]}.2` } as VeronaModuleMetadataDto,
  helpUrl
});

describe('HelpViewComponent', () => {
  let fixture: ComponentFixture<HelpViewComponent>;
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

  const element = (cy: string): HTMLElement => fixture.nativeElement.querySelector(`[data-cy="${cy}"]`);
  const frames = (): HTMLIFrameElement[] => Array.from(fixture.nativeElement.querySelectorAll('iframe'));
  const moduleFrame = (): HTMLIFrameElement => element('help-window-module-frame') as HTMLIFrameElement;
  const ask = (request: HelpPageRequest | null, moduleRequest: HelpModuleRequest | null = null): void => {
    fixture.componentRef.setInput('request', request);
    fixture.componentRef.setInput('moduleRequest', moduleRequest);
    fixture.detectChanges();
  };
  const choose = (source: 'studio' | 'module'): void => {
    element(`help-window-source-${source}`).querySelector('button')!.click();
    flushMicrotasks();
    fixture.detectChanges();
  };

  const create = (): void => {
    TestBed.configureTestingModule({
      imports: [HelpViewComponent, TranslateModule.forRoot()],
      providers: [
        { provide: LanguageService, useValue: { active: { code: 'de' } } },
        { provide: HeartbeatService, useValue: { registerUserActivity: jest.fn() } },
        { provide: AppService, useValue: app },
        { provide: ModuleService, useValue: modules }
      ]
    });
    fixture = TestBed.createComponent(HelpViewComponent);
  };

  beforeEach(() => {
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
    create();
    ask({ page: 'index.html' });
  });

  // Sent to another page, a frame would add a step to the browser's history, and Back would page through the help
  it('should load each page asked for in a frame of its own', () => {
    const first = frames()[0];
    ask({ page: 'unit-lock.html#held' });

    expect(frames()).toHaveLength(1);
    expect(frames()[0]).not.toBe(first);
    expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/unit-lock.html#held`);
  });

  // the mouse in the studio counts as input, and the help is part of it
  it('should count input in the help as input in the studio', () => {
    expect(fixture.debugElement.query(By.css('iframe')).injector.get(TrackIframeActivityDirective)).toBeTruthy();
  });

  it('should tell the page a frame loaded, and a section opened on it later', () => {
    const loaded: string[] = [];
    fixture.componentInstance.pageLoaded.subscribe(address => loaded.push(address));
    const page = frames()[0].contentWindow!;

    frames()[0].dispatchEvent(new Event('load'));
    page.dispatchEvent(new HashChangeEvent('hashchange'));

    expect(loaded).toEqual([page.location.href, page.location.href]);
  });

  // whoever reviews by the link of a review is not in the studio, and gets its chapter on reviewing alone (#2524)
  it('should leave out the choice of a module while a chapter is shown alone', () => {
    fixture.componentRef.setInput('alone', true);
    fixture.detectChanges();

    expect(element('help-window-source')).toBeNull();
  });

  describe('the help of a module (#2526)', () => {
    it('should want the help of a module once the modules are known, and say which are installed', fakeAsync(() => {
      const wanted: InstalledModuleKeys[] = [];
      fixture.componentInstance.moduleWanted.subscribe(installed => wanted.push(installed));

      choose('module');

      expect(modules.loadList).toHaveBeenCalled();
      expect(wanted).toEqual([{
        editors: ['editor-a@1.0'], players: ['player-a@2.1'], schemers: ['schemer-a@2.0'], widgets: []
      }]);
    }));

    it.each<[string, () => void]>([
      ['the studio\'s help is chosen again', () => choose('studio')],
      ['a page of it is asked for, as by the band', () => ask({ page: 'unit-lock.html#held' })]
    ])('should want no module when %s while the modules are still loading', fakeAsync(
      (_: string, meanwhile: () => void) => {
        const wanted = jest.fn();
        fixture.componentInstance.moduleWanted.subscribe(wanted);
        element('help-window-source-module').querySelector('button')!.click();
        meanwhile();
        flushMicrotasks();

        expect(wanted).not.toHaveBeenCalled();
      }
    ));

    it('should tell the module chosen in the list', fakeAsync(() => {
      const chosen: string[] = [];
      fixture.componentInstance.moduleChosen.subscribe(key => chosen.push(key));
      ask({ page: 'index.html' }, { key: 'editor-a@1.0' });
      flushMicrotasks();
      fixture.detectChanges();

      fixture.debugElement.query(By.css('[data-cy="help-window-module"]'))
        .triggerEventHandler('selectionChange', { value: 'schemer-a@2.0' });

      expect(chosen).toEqual(['schemer-a@2.0']);
    }));

    it('should show the help of a module in a sandboxed frame that does not watch for activity', fakeAsync(() => {
      ask({ page: 'index.html' }, { key: 'editor-a@1.0' });
      flushMicrotasks();
      fixture.detectChanges();

      expect(frames()).toHaveLength(1);
      expect(moduleFrame().getAttribute('src')).toBe('https://example.org/editor/1.0.2/de/');
      expect(moduleFrame().getAttribute('sandbox')).toBe('allow-scripts');
      expect(moduleFrame().getAttribute('referrerpolicy')).toBe('no-referrer');
      expect(fixture.debugElement.query(By.css('iframe')).injector.get(TrackIframeActivityDirective, null)).toBeNull();
    }));

    it('should load each help of a module asked for in a frame of its own', fakeAsync(() => {
      ask({ page: 'index.html' }, { key: 'editor-a@1.0' });
      flushMicrotasks();
      fixture.detectChanges();
      const first = moduleFrame();

      ask({ page: 'index.html' }, { key: 'editor-a@1.0' });

      expect(moduleFrame()).not.toBe(first);
    }));

    it('should say where a help is set for a module without one, and that a module is not installed', fakeAsync(() => {
      ask({ page: 'index.html' }, { key: 'player-a@2.1' });
      flushMicrotasks();
      fixture.detectChanges();

      expect(frames()).toHaveLength(0);
      expect(element('help-window-no-module-help')).toBeTruthy();

      ask({ page: 'index.html' }, { key: 'gone@1.0' });
      expect(element('help-window-no-module')).toBeTruthy();
    }));

    it('should show the studio\'s help again at the page asked for, once the module is no longer', fakeAsync(() => {
      const studio = jest.fn();
      fixture.componentInstance.studioChosen.subscribe(studio);
      ask({ page: 'unit-lock.html' }, { key: 'editor-a@1.0' });
      flushMicrotasks();
      fixture.detectChanges();

      choose('studio');
      expect(studio).toHaveBeenCalled();

      ask({ page: 'unit-lock.html' });
      expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/unit-lock.html`);
    }));

    it('should load the modules for the help of a module asked for at the start, as after a reload', fakeAsync(() => {
      TestBed.resetTestingModule();
      modules.loadList.mockClear();
      create();

      ask({ page: 'index.html' }, { key: 'schemer-a@2.0' });
      flushMicrotasks();
      fixture.detectChanges();

      expect(modules.loadList).toHaveBeenCalled();
      expect(moduleFrame().getAttribute('src')).toBe('https://example.org/schemer/');
    }));

    it('should offer no module before the login, and show the studio\'s help instead', fakeAsync(() => {
      ask({ page: 'index.html' }, { key: 'editor-a@1.0' });
      flushMicrotasks();

      app.authDataChanged.next({ userId: 0 } as AuthDataDto);
      fixture.detectChanges();

      expect(fixture.componentInstance.studioShown()).toBe(true);
      expect(element('help-window-source')).toBeNull();
      expect(frames()[0].getAttribute('src')).toBe(`${document.baseURI}help/de/index.html`);
    }));
  });
});
