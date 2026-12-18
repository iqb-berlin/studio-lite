import { TestBed } from '@angular/core/testing';
import { VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { HelpService } from './help.service';
import { LanguageService } from './language.service';
import { VeronaModuleClass } from '../models/verona-module.class';

describe('HelpService', () => {
  let code: string;
  const service = (): HelpService => TestBed.inject(HelpService);

  beforeEach(() => {
    code = 'de';
    TestBed.configureTestingModule({
      providers: [{ provide: LanguageService, useFactory: () => ({ active: { code } }) }]
    });
  });

  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('should open at the start page and close again', () => {
    service().toggle();
    expect(service().request()).toEqual({ page: 'index.html' });

    service().toggle();
    expect(service().isOpen()).toBe(false);
    expect(sessionStorage.getItem(HelpService.PAGE_KEY)).toBeNull();
  });

  it('should ask anew for a page asked for before, so that it is shown again after paging away', () => {
    service().show('unit-lock.html#held');
    const first = service().request();
    service().show('unit-lock.html#held');

    expect(service().request()).toEqual(first);
    expect(service().request()).not.toBe(first);
  });

  it.each([
    'https://example.org/',
    '../en/index.html',
    '/help/de/index.html',
    'mailto:someone@example.org',
    'unit-lock.html#a b'
  ])('should show the start page for %s, which is no page of the help', page => {
    service().show(page);

    expect(service().request()).toEqual({ page: 'index.html' });
  });

  it('should name a page of the help in the language of the interface', () => {
    code = 'en';

    expect(service().href('unit-lock.html#held')).toBe(`${document.baseURI}help/en/unit-lock.html#held`);
  });

  // A reload, and a change of language, which reloads the studio
  it('should be open again after a reload on the page it showed, one a link in the help led to as well', () => {
    service().show('index.html');
    service().loaded(`${document.baseURI}help/de/unit-lock.html#taken`);
    expect(service().page()).toBe('unit-lock.html#taken');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: LanguageService, useValue: { active: { code: 'en' } } }]
    });

    expect(service().request()).toEqual({ page: 'unit-lock.html#taken' });
    expect(service().href(service().page())).toBe(`${document.baseURI}help/en/unit-lock.html#taken`);
  });

  it.each([
    ['of another language', 'help/en/unit-lock.html'],
    ['outside the help', 'assets/x.html'],
    ['of another origin', 'https://example.org/help/de/unit-lock.html'],
    ['of a frame not loaded yet', 'about:blank']
  ])('should leave aside a page %s the window loads', (_: string, address: string) => {
    service().show('index.html');
    service().loaded(new URL(address, document.baseURI).href);

    expect(service().page()).toBe('index.html');
  });

  it('should not open again on a page the window loads after it was closed', () => {
    service().show('index.html');
    service().close();
    service().loaded(`${document.baseURI}help/de/unit-lock.html`);

    expect(service().isOpen()).toBe(false);
    expect(sessionStorage.getItem(HelpService.PAGE_KEY)).toBeNull();
  });

  it('should keep where the window stands for the browser, and nothing that is no place', () => {
    service().placeAt({
      left: 10, top: 20, width: 400, height: 500
    });
    TestBed.resetTestingModule();
    expect(service().place()).toEqual({
      left: 10, top: 20, width: 400, height: 500
    });

    localStorage.setItem(HelpService.PLACE_KEY, '{"left":"10","top":20,"width":400,"height":500}');
    TestBed.resetTestingModule();
    expect(service().place()).toBeNull();

    localStorage.setItem(HelpService.PLACE_KEY, '{');
    TestBed.resetTestingModule();
    expect(service().place()).toBeNull();
  });

  // whoever reviews by the link of a review is not in the studio (#2524)
  describe('a chapter alone, as in a review (#2524)', () => {
    it('should go to the chapter, or stay at its section, and ask for it without the help around it', () => {
      service().show('unit-lock.html#held');
      service().confine('review.html');
      expect(service().request()).toEqual({ page: 'review.html' });
      expect(service().href('review.html#comment')).toBe(`${document.baseURI}help/de/review.html?alone#comment`);

      service().show('review.html#comment');
      const atSection = service().request();
      service().confine('review.html');
      expect(service().request()).toBe(atSection);
    });

    it('should show no other page, and go home to the chapter', () => {
      service().confine('review.html');
      service().toggle('workspace.html');
      expect(service().request()).toEqual({ page: 'review.html' });

      service().show('index.html');
      expect(service().request()).toEqual({ page: 'review.html' });
      expect(service().home()).toBe('review.html');
    });

    it('should leave the help of a module, and show none beside the chapter', () => {
      service().show('unit-lock.html');
      service().showModule('editor@1.0');
      service().confine('review.html');
      expect(service().moduleRequest()).toBeNull();

      service().showModule('editor@1.0');
      expect(service().moduleRequest()).toBeNull();
    });

    // the frame asked for the chapter alone is not sent to another address, which would add a step to the history
    it('should show the page it showed in a frame of its own when the whole help is back', () => {
      service().confine('review.html');
      service().show('review.html#comment');
      const alone = service().request();

      service().confine(null);

      expect(service().request()).toEqual({ page: 'review.html#comment' });
      expect(service().request()).not.toBe(alone);
      expect(service().href('review.html')).toBe(`${document.baseURI}help/de/review.html`);
      expect(service().home()).toBe('index.html');
    });

    it('should not open the window for the chapter', () => {
      service().confine('review.html');

      expect(service().isOpen()).toBe(false);
    });
  });

  describe('the help of a module (#2526)', () => {
    const reload = () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [{ provide: LanguageService, useValue: { active: { code: 'en' } } }]
      });
    };

    it('should be open again after a reload on the help of the module it showed', () => {
      service().show('unit-lock.html');
      service().showModule('editor@1.0');
      expect(service().moduleRequest()).not.toBeNull();

      reload();

      expect(service().moduleRequest()).toEqual({ key: 'editor@1.0' });
      expect(service().page()).toBe('unit-lock.html');
    });

    it('should show the studio\'s help when a page of it is asked for, and the studio\'s help on opening again', () => {
      service().show('index.html');
      service().showModule('editor@1.0');

      service().show('unit-lock.html#held');
      expect(service().moduleRequest()).toBeNull();

      service().showModule('editor@1.0');
      service().close();
      service().toggle();
      reload();
      expect(service().moduleRequest()).toBeNull();
      expect(service().lastModule()).toBe('editor@1.0');
    });

    it('should go back to the page of the studio\'s help it showed last', () => {
      service().show('index.html');
      service().loaded(`${document.baseURI}help/de/unit-lock.html#taken`);
      service().showModule('editor@1.0');

      service().showStudio();

      expect(service().request()).toEqual({ page: 'unit-lock.html#taken' });
    });

    it('should not open the window for a module', () => {
      service().showModule('editor@1.0');

      expect(service().isOpen()).toBe(false);
      expect(service().moduleRequest()).toBeNull();
    });

    it('should give the address of a module\'s help for version and language, and none for an http: one', () => {
      const module = (helpUrl: string | null) => new VeronaModuleClass({
        key: 'editor@1.0',
        sortKey: 'editor@1.0',
        metadata: { version: '1.0.3' } as VeronaModuleMetadataDto,
        helpUrl
      });

      expect(service().moduleAddress(module('https://example.org/{version}/{lang}/')))
        .toBe('https://example.org/1.0.3/de/');
      expect(service().moduleAddress(module('http://example.org/'))).toBeNull();
      expect(service().moduleAddress(module(null))).toBeNull();
    });
  });
});
