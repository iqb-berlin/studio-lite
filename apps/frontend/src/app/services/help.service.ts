import { DOCUMENT } from '@angular/common';
import {
  computed, inject, Injectable, signal
} from '@angular/core';
import { LanguageService } from './language.service';

/** Where the help window stands and how large it is, in pixels of the browser window. */
export interface HelpWindowPlace {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A page the help window is asked to show. Each request is a value of its own, the same page asked for again too. */
export interface HelpPageRequest {
  page: string;
}

/**
 * The studio's help (#2525): whether its window is open, and which page of the help it shows, in the language of the
 * interface.
 *
 * A page is named relative to the folder of its language, with the section if there is one: `unit-lock.html#held`.
 * What the window shows is kept for the tab, so that it is open again on the same page after a reload and after a
 * change of language, which reloads the studio. Where the window stands and how large it is is kept for the browser.
 */
@Injectable({
  providedIn: 'root'
})
export class HelpService {
  static readonly PAGE_KEY = 'studio-help-page';
  static readonly PLACE_KEY = 'studio-help-place';
  static readonly START_PAGE = 'index.html';
  private static readonly PAGE = /^[a-z0-9-]+\.html(#[a-z0-9-]+)?$/;

  private document = inject(DOCUMENT);
  private languageService = inject(LanguageService);
  private readonly requested = signal<HelpPageRequest | null>(HelpService.storedRequest());
  private readonly shown = signal(this.requested()?.page ?? HelpService.START_PAGE);
  private readonly placed = signal<HelpWindowPlace | null>(HelpService.storedPlace());

  /** The page last asked for, while the window is open. */
  readonly request = this.requested.asReadonly();
  readonly isOpen = computed(() => this.requested() !== null);
  /** The page the window shows now, which may be one reached by a link in the help. */
  readonly page = this.shown.asReadonly();
  readonly place = this.placed.asReadonly();

  /** The address of a page of the help in the language of the interface. */
  href(page: string): string {
    return new URL(`${this.folder()}${page}`, this.document.baseURI).href;
  }

  toggle(): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.show(HelpService.START_PAGE);
    }
  }

  /** Opens the window at the page, or shows the page in it. Anything that is no page of the help is its start page. */
  show(page: string): void {
    const valid = HelpService.PAGE.test(page) ? page : HelpService.START_PAGE;
    this.requested.set({ page: valid });
    this.remember(valid);
  }

  close(): void {
    this.requested.set(null);
    sessionStorage.removeItem(HelpService.PAGE_KEY);
  }

  /**
   * Takes note of the page the window has loaded, which may be one a link in the help led to. An address outside the
   * help of the active language is not one of its pages, and is left aside.
   */
  loaded(address: string): void {
    if (!this.isOpen()) return;
    const url = new URL(address, this.document.baseURI);
    const folder = new URL(this.folder(), this.document.baseURI);
    if (url.origin !== folder.origin || !url.pathname.startsWith(folder.pathname)) return;
    const page = `${url.pathname.slice(folder.pathname.length)}${url.hash}`;
    if (HelpService.PAGE.test(page)) this.remember(page);
  }

  placeAt(place: HelpWindowPlace): void {
    this.placed.set(place);
    localStorage.setItem(HelpService.PLACE_KEY, JSON.stringify(place));
  }

  private folder(): string {
    return `help/${this.languageService.active.code}/`;
  }

  private remember(page: string): void {
    this.shown.set(page);
    sessionStorage.setItem(HelpService.PAGE_KEY, page);
  }

  private static storedRequest(): HelpPageRequest | null {
    const page = sessionStorage.getItem(HelpService.PAGE_KEY);
    return page && HelpService.PAGE.test(page) ? { page } : null;
  }

  private static storedPlace(): HelpWindowPlace | null {
    try {
      const place = JSON.parse(localStorage.getItem(HelpService.PLACE_KEY) ?? 'null');
      const valid = place && ['left', 'top', 'width', 'height']
        .every(key => typeof place[key] === 'number' && Number.isFinite(place[key]));
      return valid ? place : null;
    } catch {
      return null;
    }
  }
}
