import {
  Component, computed, effect, inject, linkedSignal, signal, untracked, viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { HelpModuleRequest, HelpPageRequest, HelpService } from '../../services/help.service';
import { helpModuleFor, InstalledModuleKeys } from '../../utils/help-module.utils';
import { HelpViewComponent } from '../help-view/help-view.component';

/**
 * The help in a tab of its own (#2588), as the help window opens it: what the window shows, with the same choice of a
 * module, over the whole page. What it shows stands in its address alone (`#/help?page=…&module=…`), so that the
 * address leads there again, and Back goes back to a choice made in it or a page read before. It keeps nothing for
 * the help window.
 */
@Component({
  selector: 'studio-lite-help-page',
  templateUrl: './help-page.component.html',
  styleUrls: ['./help-page.component.scss'],
  imports: [MatIconButton, MatIcon, MatTooltip, TranslateModule, HelpViewComponent]
})
export class HelpPageComponent {
  /** In the tab's own storage: the module whose help the tab showed last, still known after a reload. */
  static readonly LAST_MODULE_KEY = 'studio-help-tab-module';

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private help = inject(HelpService);
  private readonly content = viewChild.required(HelpViewComponent);
  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });

  /** The page of the studio's help the address names; the start page for anything else. */
  private readonly page = computed(() => {
    const page = this.params().get('page') ?? '';
    return HelpService.isPage(page) ? page : HelpService.START_PAGE;
  });

  /** The module whose help the address names; empty where none is installed, as the help window has it too. */
  private readonly module = computed(() => this.params().get('module'));

  /**
   * The page the frame showed last, as it reported it, and the request the frame was made for: the address follows the
   * page without asking for it anew. A frame made for another request since has not reported yet.
   */
  private readonly shown = signal<{ request: HelpPageRequest; page: string } | null>(null);
  /** The module whose help was shown last in this tab, which the help of a module offers first. */
  private readonly lastModule = signal(sessionStorage.getItem(HelpPageComponent.LAST_MODULE_KEY));

  /** What the address asks for, as one value: a choice of a help changes it even where the page stays. */
  private readonly asked = computed(
    () => ({ page: this.page(), module: this.module() }),
    { equal: (a, b) => a.page === b.page && a.module === b.module }
  );

  /**
   * A page asked for anew is loaded in a frame of its own; the page a link in the frame led to stays in it. Back from
   * the help of a module, the frame is made anew, and gets the page the address names.
   */
  protected readonly request = linkedSignal<{ page: string; module: string | null }, HelpPageRequest>({
    source: this.asked,
    computation: (asked, previous) => {
      const shown = untracked(this.shown);
      return previous && asked.module === previous.source.module && shown?.request === previous.value &&
        asked.page === shown.page ? previous.value : { page: asked.page };
    }
  });

  protected readonly moduleRequest = linkedSignal<string | null, HelpModuleRequest | null>({
    source: this.module,
    computation: key => (key === null ? null : { key })
  });

  constructor() {
    effect(() => {
      const key = this.module();
      if (!key) return;
      this.lastModule.set(key);
      sessionStorage.setItem(HelpPageComponent.LAST_MODULE_KEY, key);
    });
  }

  protected showStudio(): void {
    this.go(this.page(), null);
  }

  /** Without a workspace, the module shown last in this tab, while it is installed, else the first one (#2526). */
  protected showModuleFor(installed: InstalledModuleKeys): void {
    this.go(this.page(), helpModuleFor(installed, null, '', this.lastModule()));
  }

  protected showModule(key: string): void {
    this.go(this.page(), key);
  }

  /**
   * A page of the help that the frame loaded, or a section opened on it, goes into the address as a step of its own,
   * so that Back pages through the help as on a page of its own: in a frame, a link in the help replaces the page and
   * leaves no step in the browser's history (`layout.html`).
   */
  protected loaded(address: string): void {
    const page = this.help.pageOf(address);
    if (!page) return;
    this.shown.set({ request: this.request(), page });
    if (page !== this.page()) this.go(page, this.module());
  }

  /** The start page of the help shown: the studio's, or the start address of the module's. */
  protected goHome(): void {
    const module = this.moduleRequest();
    if (module && !this.content().studioShown()) {
      this.moduleRequest.set({ key: module.key });
    } else if (this.page() === HelpService.START_PAGE && !module) {
      this.request.set({ page: HelpService.START_PAGE });
    } else {
      this.go(HelpService.START_PAGE, null);
    }
  }

  private go(page: string, module: string | null): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { page, module } });
  }
}
