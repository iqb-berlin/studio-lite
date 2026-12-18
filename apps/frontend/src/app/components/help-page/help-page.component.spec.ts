import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { By } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { HelpPageComponent } from './help-page.component';
import { HelpViewComponent } from '../help-view/help-view.component';
import { HelpService } from '../../services/help.service';
import { LanguageService } from '../../services/language.service';
import { HeartbeatService } from '../../services/heartbeat.service';
import { AppService } from '../../services/app.service';
import { ModuleService } from '../../services/module.service';
import { VeronaModuleClass } from '../../models/verona-module.class';

const veronaModule = (key: string, helpUrl: string | null): VeronaModuleClass => new VeronaModuleClass({
  key,
  sortKey: key,
  metadata: { name: key, version: `${key.split('@')[1]}.0` } as VeronaModuleMetadataDto,
  helpUrl
});

const INSTALLED = {
  editors: ['editor-a@1.0'], players: ['player-a@2.1'], schemers: ['schemer-a@2.0'], widgets: []
};

describe('HelpPageComponent', () => {
  let harness: RouterTestingHarness | undefined;

  const element = (cy: string): HTMLElement => harness!.routeNativeElement!.querySelector(`[data-cy="${cy}"]`)!;
  const frame = (): HTMLIFrameElement => element('help-window-frame') as HTMLIFrameElement;
  const moduleFrame = (): HTMLIFrameElement => element('help-window-module-frame') as HTMLIFrameElement;
  const view = (): HelpViewComponent => harness!.fixture.debugElement.query(By.directive(HelpViewComponent))
    .componentInstance;
  const url = (): string => decodeURIComponent(TestBed.inject(Router).url);
  // twice: the modules a help of a module needs are loaded once the first round shows it
  const settle = async (): Promise<void> => {
    await harness!.fixture.whenStable();
    harness!.detectChanges();
    await harness!.fixture.whenStable();
    harness!.detectChanges();
  };
  // the router follows Back in a task of its own
  const back = async (): Promise<void> => {
    TestBed.inject(Location).back();
    await new Promise(resolve => { setTimeout(resolve); });
    await settle();
  };
  const open = async (address: string): Promise<void> => {
    if (!harness) {
      harness = await RouterTestingHarness.create();
      // Back and Forward, as the studio follows them once it has started
      TestBed.inject(Router).setUpLocationChangeListener();
    }
    await harness.navigateByUrl(address, HelpPageComponent);
    await settle();
  };

  beforeEach(() => {
    harness = undefined;
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        provideRouter([{ path: 'help', component: HelpPageComponent }]),
        provideLocationMocks(),
        { provide: LanguageService, useValue: { active: { code: 'de' } } },
        { provide: HeartbeatService, useValue: { registerUserActivity: jest.fn() } },
        { provide: AppService, useValue: { authData: { userId: 1 }, authDataChanged: new Subject() } },
        {
          provide: ModuleService,
          useValue: {
            editors: { 'editor-a@1.0': veronaModule('editor-a@1.0', 'https://example.org/editor/') },
            players: { 'player-a@2.1': veronaModule('player-a@2.1', null) },
            schemers: { 'schemer-a@2.0': veronaModule('schemer-a@2.0', 'https://example.org/schemer/') },
            widgets: {},
            listVersion: signal(1),
            widgetVersion: signal(1),
            loadList: jest.fn().mockResolvedValue(undefined),
            loadWidgets: jest.fn().mockResolvedValue(true)
          }
        }
      ]
    });
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should show the page and the module the address names', async () => {
    await open('/help?page=unit-lock.html%23held');
    expect(frame().getAttribute('src')).toBe(`${document.baseURI}help/de/unit-lock.html#held`);

    await open('/help?page=index.html&module=schemer-a@2.0');
    expect(moduleFrame().getAttribute('src')).toBe('https://example.org/schemer/');
  });

  it.each(['../secret.html', 'https://example.org/x.html', ''])('should show the start page for the page "%s"',
    async page => {
      await open(`/help?page=${encodeURIComponent(page)}`);

      expect(frame().getAttribute('src')).toBe(`${document.baseURI}help/de/index.html`);
    });

  // the window in this tab, or in the tab that opened it, is no concern of the help in a tab of its own
  it('should keep nothing for the help window', async () => {
    await open('/help?page=unit-lock.html&module=schemer-a@2.0');
    view().studioChosen.emit();
    await settle();

    expect(TestBed.inject(HelpService).isOpen()).toBe(false);
    expect([HelpService.PAGE_KEY, HelpService.SOURCE_KEY, HelpService.MODULE_KEY]
      .map(key => sessionStorage.getItem(key))).toEqual([null, null, null]);
  });

  it('should make each choice a step that Back goes back to', async () => {
    await open('/help?page=unit-lock.html');

    view().moduleChosen.emit('player-a@2.1');
    await settle();
    expect(url()).toBe('/help?page=unit-lock.html&module=player-a@2.1');
    expect(element('help-window-no-module-help')).toBeTruthy();

    view().moduleChosen.emit('schemer-a@2.0');
    await settle();
    view().studioChosen.emit();
    await settle();
    expect(url()).toBe('/help?page=unit-lock.html');

    await back();
    expect(url()).toBe('/help?page=unit-lock.html&module=schemer-a@2.0');
    expect(moduleFrame().getAttribute('src')).toBe('https://example.org/schemer/');

    await back();
    expect(url()).toBe('/help?page=unit-lock.html&module=player-a@2.1');
  });

  // in a frame, a link in the help replaces the page and leaves no step in the browser's history (`layout.html`)
  it('should follow a page the frame loaded in its address, as a step of its own, without a frame of its own',
    async () => {
      await open('/help?page=index.html');
      view().pageLoaded.emit(`${document.baseURI}help/de/index.html`);
      await settle();
      const shown = frame();

      view().pageLoaded.emit(`${document.baseURI}help/de/unit-lock.html#held`);
      await settle();
      expect(url()).toBe('/help?page=unit-lock.html#held');
      expect(frame()).toBe(shown);

      // an address outside the help is no page of it
      view().pageLoaded.emit('https://example.org/elsewhere.html');
      await settle();
      expect(url()).toBe('/help?page=unit-lock.html#held');

      await back();
      expect(url()).toBe('/help?page=index.html');
      expect(frame()).not.toBe(shown);
      expect(frame().getAttribute('src')).toBe(`${document.baseURI}help/de/index.html`);
    });

  it('should go back to the page read before the start page, also before the start page has loaded', async () => {
    await open('/help?page=index.html');
    view().pageLoaded.emit(`${document.baseURI}help/de/unit-lock.html`);
    await settle();
    element('help-page-home').click();
    await settle();
    expect(url()).toBe('/help?page=index.html');

    await back();

    expect(url()).toBe('/help?page=unit-lock.html');
    expect(frame().getAttribute('src')).toBe(`${document.baseURI}help/de/unit-lock.html`);
  });

  it('should show the page a link led to again once the studio\'s help is chosen after a module\'s', async () => {
    await open('/help?page=index.html');
    view().pageLoaded.emit(`${document.baseURI}help/de/unit-lock.html`);
    await settle();

    view().moduleChosen.emit('schemer-a@2.0');
    await settle();
    view().studioChosen.emit();
    await settle();

    expect(frame().getAttribute('src')).toBe(`${document.baseURI}help/de/unit-lock.html`);
    expect(url()).toBe('/help?page=unit-lock.html');
  });

  it('should offer the module shown last in this tab, else the first one', async () => {
    await open('/help?page=index.html');
    view().moduleWanted.emit(INSTALLED);
    await settle();
    expect(url()).toBe('/help?page=index.html&module=editor-a@1.0');

    view().moduleChosen.emit('schemer-a@2.0');
    await settle();
    view().studioChosen.emit();
    await settle();
    view().moduleWanted.emit(INSTALLED);
    await settle();
    expect(url()).toBe('/help?page=index.html&module=schemer-a@2.0');
  });

  // as reloaded: the address names no module any longer, the tab's own storage still does
  it('should offer the module shown last in this tab after a reload as well', async () => {
    sessionStorage.setItem(HelpPageComponent.LAST_MODULE_KEY, 'player-a@2.1');
    await open('/help?page=index.html');

    view().moduleWanted.emit(INSTALLED);
    await settle();

    expect(url()).toBe('/help?page=index.html&module=player-a@2.1');
    view().moduleChosen.emit('schemer-a@2.0');
    await settle();
    expect(sessionStorage.getItem(HelpPageComponent.LAST_MODULE_KEY)).toBe('schemer-a@2.0');
  });

  // as in the help window: without a module installed, the help of a module says that none is chosen
  it('should say that no module is chosen where none is installed', async () => {
    await open('/help?page=index.html');

    view().moduleWanted.emit({
      editors: [], players: [], schemers: [], widgets: []
    });
    await settle();

    expect(url()).toBe('/help?page=index.html&module=');
    expect(element('help-window-no-module')).toBeTruthy();
  });

  it('should go to the start page of the help shown', async () => {
    await open('/help?page=index.html&module=schemer-a@2.0');
    const first = moduleFrame();
    element('help-page-home').click();
    await settle();
    expect(moduleFrame()).not.toBe(first);
    expect(url()).toBe('/help?page=index.html&module=schemer-a@2.0');

    view().studioChosen.emit();
    await settle();
    const start = frame();
    element('help-page-home').click();
    await settle();
    expect(frame()).not.toBe(start);

    view().pageLoaded.emit(`${document.baseURI}help/de/unit-lock.html`);
    await settle();
    element('help-page-home').click();
    await settle();
    expect(url()).toBe('/help?page=index.html');
  });
});
