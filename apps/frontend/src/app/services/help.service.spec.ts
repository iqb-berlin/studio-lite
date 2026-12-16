import { TestBed } from '@angular/core/testing';
import { HelpService } from './help.service';
import { LanguageService } from './language.service';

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
});
