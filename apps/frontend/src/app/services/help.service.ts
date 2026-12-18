import { DOCUMENT } from '@angular/common';
import {
  computed, inject, Injectable, signal
} from '@angular/core';
import { moduleHelpAddress } from '@studio-lite/shared-code';
import { LanguageService } from './language.service';
import { VeronaModuleClass } from '../models/verona-module.class';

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

/** The help of a module the window is asked to show, by the module's key; a value of its own as well. */
export interface HelpModuleRequest {
  key: string;
}

/**
 * The studio's help (#2525): whether its window is open, and which page of the help it shows, in the language of the
 * interface.
 *
 * A page is named relative to the folder of its language, with the section if there is one: `unit-lock.html#held`.
 * What the window shows is kept for the tab, so that it is open again on the same page after a reload and after a
 * change of language, which reloads the studio. Where the window stands and how large it is is kept for the browser.
 *
 * Instead of the studio's help, the window can show the help of a Verona module (#2526): a page of someone else, at the
 * address set for the module. That it does, and which module's help, is kept for the tab as well; the module stays
 * the one chosen last when the window is closed.
 *
 * In a review the window shows one chapter alone (#2524), without the list of chapters and the start page of the help
 * around it, and no help of a module: whoever reviews by the link of a review is not in the studio, and its other
 * chapters are of no use there.
 */
@Injectable({
  providedIn: 'root'
})
export class HelpService {
  static readonly PAGE_KEY = 'studio-help-page';
  static readonly PLACE_KEY = 'studio-help-place';
  static readonly SOURCE_KEY = 'studio-help-source';
  static readonly MODULE_KEY = 'studio-help-module';
  static readonly START_PAGE = 'index.html';
  private static readonly PAGE = /^[a-z0-9-]+\.html(#[a-z0-9-]+)?$/;

  private document = inject(DOCUMENT);
  private languageService = inject(LanguageService);
  private readonly requested = signal<HelpPageRequest | null>(HelpService.storedRequest());
  private readonly shown = signal(this.requested()?.page ?? HelpService.START_PAGE);
  private readonly placed = signal<HelpWindowPlace | null>(HelpService.storedPlace());
  private readonly moduleRequested = signal<HelpModuleRequest | null>(HelpService.storedModuleRequest());
  private readonly chosenModule = signal(sessionStorage.getItem(HelpService.MODULE_KEY));
  private readonly confined = signal<string | null>(null);

  /** The page last asked for, while the window is open. */
  readonly request = this.requested.asReadonly();
  readonly isOpen = computed(() => this.requested() !== null);
  /** The page the window shows now, which may be one reached by a link in the help. */
  readonly page = this.shown.asReadonly();
  readonly place = this.placed.asReadonly();
  /** The module whose help was asked for last, while the window shows the help of a module. */
  readonly moduleRequest = this.moduleRequested.asReadonly();
  /** The key of the module whose help was chosen last in this tab, whatever the window shows now. */
  readonly lastModule = this.chosenModule.asReadonly();
  /** The chapter the window shows alone, as in a review, or `null`. */
  readonly alone = this.confined.asReadonly();
  /** The page the window goes to from anywhere: the chapter shown alone, or the start page of the help. */
  readonly home = computed(() => this.confined() ?? HelpService.START_PAGE);

  /**
   * The address of a page of the help in the language of the interface. A chapter shown alone is asked to leave out
   * the help around it.
   */
  href(page: string): string {
    const url = new URL(`${this.folder()}${page}`, this.document.baseURI);
    if (this.confined()) url.search = 'alone';
    return url.href;
  }

  /**
   * Shows the chapter alone from now on, or the whole help again with `null`. An open window goes to the chapter, or
   * stays at the section of it that it shows, and leaves the help of a module. Back in the whole help, it shows its
   * page again in a frame of its own: the same frame sent to another address would add a step to the browser's history.
   */
  confine(chapter: string | null): void {
    if (this.confined() === chapter) return;
    this.confined.set(chapter);
    if (!this.isOpen()) return;
    const shown = this.page();
    this.show(chapter && !HelpService.isIn(shown, chapter) ? chapter : shown);
  }

  /** Opens the window at the page, by default the start page, or closes it. */
  toggle(page: string = HelpService.START_PAGE): void {
    if (this.isOpen()) {
      this.close();
    } else {
      this.show(page);
    }
  }

  /**
   * Opens the window at the page of the studio's help, or shows the page in it, also where it showed the help of a
   * module. Anything that is no page of the help, or none of the chapter shown alone, is the page `home` names.
   */
  show(page: string): void {
    const chapter = this.confined();
    const valid = HelpService.isPage(page) && (!chapter || HelpService.isIn(page, chapter)) ? page : this.home();
    this.moduleRequested.set(null);
    sessionStorage.removeItem(HelpService.SOURCE_KEY);
    this.requested.set({ page: valid });
    this.remember(valid);
  }

  /** Shows the studio's help again, at the page it showed last. */
  showStudio(): void {
    this.show(this.page());
  }

  /** Shows the help of the module with the key, at its start address, in the open window; not with a chapter alone. */
  showModule(key: string): void {
    if (!this.isOpen() || this.confined()) return;
    this.moduleRequested.set({ key });
    this.chosenModule.set(key);
    sessionStorage.setItem(HelpService.SOURCE_KEY, 'module');
    sessionStorage.setItem(HelpService.MODULE_KEY, key);
  }

  /**
   * The address of a module's help for its version and the language of the interface, or `null` for a module that has
   * none, or none that is an `https:` address.
   */
  moduleAddress(module: VeronaModuleClass): string | null {
    return module.helpUrl ?
      moduleHelpAddress(module.helpUrl, module.metadata.version, this.languageService.active.code) :
      null;
  }

  close(): void {
    this.requested.set(null);
    this.moduleRequested.set(null);
    sessionStorage.removeItem(HelpService.PAGE_KEY);
    sessionStorage.removeItem(HelpService.SOURCE_KEY);
  }

  /**
   * Takes note of the page the window has loaded, which may be one a link in the help led to. An address outside the
   * help of the active language is not one of its pages, and is left aside.
   */
  loaded(address: string): void {
    if (!this.isOpen()) return;
    const page = this.pageOf(address);
    if (page) this.remember(page);
  }

  /**
   * The page of the help in the language of the interface that the address is, with its section, as `href` names it;
   * `null` for an address outside that help.
   */
  pageOf(address: string): string | null {
    const url = new URL(address, this.document.baseURI);
    const folder = new URL(this.folder(), this.document.baseURI);
    if (url.origin !== folder.origin || !url.pathname.startsWith(folder.pathname)) return null;
    const page = `${url.pathname.slice(folder.pathname.length)}${url.hash}`;
    return HelpService.isPage(page) ? page : null;
  }

  /** Whether the text names a page of the help, with or without a section: `unit-lock.html#held`. */
  static isPage(page: string): boolean {
    return HelpService.PAGE.test(page);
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

  /** Whether the page, with or without a section, is the chapter. */
  private static isIn(page: string, chapter: string): boolean {
    return page.split('#')[0] === chapter;
  }

  private static storedRequest(): HelpPageRequest | null {
    const page = sessionStorage.getItem(HelpService.PAGE_KEY);
    return page && HelpService.isPage(page) ? { page } : null;
  }

  private static storedModuleRequest(): HelpModuleRequest | null {
    const key = sessionStorage.getItem(HelpService.MODULE_KEY);
    const open = HelpService.storedRequest() !== null;
    return open && key && sessionStorage.getItem(HelpService.SOURCE_KEY) === 'module' ? { key } : null;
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
