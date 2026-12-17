import {
  Component, computed, effect, ElementRef, inject, signal, untracked, viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { CdkDrag, CdkDragEnd, CdkDragHandle } from '@angular/cdk/drag-drop';
import { MatIconAnchor, MatIconButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatOptgroup, MatOption } from '@angular/material/core';
import { MatFormField } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { map } from 'rxjs';
import {
  HelpModuleRequest, HelpPageRequest, HelpService, HelpWindowPlace
} from '../../services/help.service';
import { TrackIframeActivityDirective } from '../../directives/track-iframe-activity.directive';
import { AppService } from '../../services/app.service';
import { ModuleService } from '../../services/module.service';
import { WorkspaceService } from '../../modules/workspace/services/workspace.service';
import { VeronaModuleClass } from '../../models/verona-module.class';
import { helpModuleFor, shownTab } from '../../utils/help-module.utils';

/** A frame of the help window, made for one request. */
interface HelpFrame {
  request: HelpPageRequest | HelpModuleRequest;
  src: SafeResourceUrl;
}

/** The installed modules of one kind, as the window offers their helps. */
interface HelpModuleGroup {
  label: string;
  modules: { key: string; label: string }[];
}

type ModuleKinds = Record<'editors' | 'players' | 'schemers' | 'widgets', VeronaModuleClass[]>;

/**
 * The help window (#2525): the studio's help beside what is being worked on. It floats above the page, which stays
 * usable, and below the studio's dialogs, menus and tooltips; it is no dialog, so that a question a dialog asks (#2505)
 * still comes while it is open. It is moved by its title bar and sized at its corner.
 *
 * Logged in, the window shows the help of an installed Verona module instead, chosen below the title bar (#2526); not
 * where it shows a chapter alone, as in a review (#2524).
 */
@Component({
  selector: 'studio-lite-help-window',
  templateUrl: './help-window.component.html',
  styleUrls: ['./help-window.component.scss'],
  imports: [
    CdkDrag, CdkDragHandle, MatIconButton, MatIconAnchor, MatIcon, MatTooltip, TranslateModule,
    TrackIframeActivityDirective, MatButtonToggleGroup, MatButtonToggle, MatFormField, MatSelect, MatOptgroup, MatOption
  ],
  host: {
    '(document:pointerup)': 'released()',
    '(document:pointercancel)': 'released()',
    '(window:resize)': 'resized()'
  }
})
export class HelpWindowComponent {
  protected help = inject(HelpService);
  private sanitizer = inject(DomSanitizer);
  private appService = inject(AppService);
  private moduleService = inject(ModuleService);
  private workspaceService = inject(WorkspaceService);
  private router = inject(Router);
  private readonly window = viewChild.required<ElementRef<HTMLElement>>('window');
  /** The window's size when it was pressed on itself, where its corner is, rather than on what it holds. */
  private pressedAt?: { width: number; height: number };
  protected readonly dragging = signal(false);
  /** The size of the browser window, which a smaller window or zooming in changes. */
  private readonly view = signal(HelpWindowComponent.viewSize());

  /**
   * One frame per request: a page asked for is loaded in a frame of its own. A frame sent to another page would add a
   * step to the browser's history, and Back would then page through the help instead of stepping back in the studio.
   * The address is one of the studio's own help pages (HelpService.href).
   */
  protected readonly frames = computed<HelpFrame[]>(() => {
    const request = this.help.request();
    return request ?
      [{ request, src: this.sanitizer.bypassSecurityTrustResourceUrl(this.help.href(request.page)) }] :
      [];
  });

  /** The list of modules needs a login, and so does the help of a module. */
  protected readonly loggedIn = toSignal(
    this.appService.authDataChanged.pipe(map(authData => authData.userId > 0)),
    { initialValue: this.appService.authData.userId > 0 }
  );

  /** Whether the studio's help is shown: also where a module's was chosen, while no one is logged in. */
  protected readonly studioShown = computed(() => this.help.source() === 'studio' || !this.loggedIn());

  private readonly modulesLoaded = signal(false);
  private modulesLoading?: Promise<void>;

  private readonly installed = computed<ModuleKinds>(() => {
    this.moduleService.listVersion();
    this.moduleService.widgetVersion();
    return {
      editors: Object.values(this.moduleService.editors),
      players: Object.values(this.moduleService.players),
      schemers: Object.values(this.moduleService.schemers),
      widgets: Object.values(this.moduleService.widgets)
    };
  });

  protected readonly moduleGroups = computed<HelpModuleGroup[]>(() => {
    const installed = this.installed();
    return (Object.keys(installed) as (keyof ModuleKinds)[])
      .map(kind => ({
        label: `help.${kind}`,
        modules: installed[kind].map(module => ({ key: module.key, label: module.nameAndVersion }))
      }))
      .filter(group => group.modules.length);
  });

  private readonly shownModule = computed<VeronaModuleClass | null>(() => {
    const key = this.help.moduleRequest()?.key;
    return Object.values(this.installed()).flat().find(module => module.key === key) ?? null;
  });

  private readonly moduleAddress = computed(() => {
    const module = this.shownModule();
    return module && this.help.moduleAddress(module);
  });

  /**
   * One frame per request, as for the studio's help. The address is an `https:` one (`moduleHelpAddress`), shown in a
   * sandboxed frame.
   */
  protected readonly moduleFrames = computed<HelpFrame[]>(() => {
    const request = this.help.moduleRequest();
    const address = this.moduleAddress();
    return request && address ? [{ request, src: this.sanitizer.bypassSecurityTrustResourceUrl(address) }] : [];
  });

  /** What stands in the window for the help of a module: the help, or why there is none. */
  protected readonly moduleState = computed<'loading' | 'missing' | 'no-help' | 'help'>(() => {
    if (!this.modulesLoaded()) return 'loading';
    if (!this.shownModule()) return 'missing';
    return this.moduleAddress() ? 'help' : 'no-help';
  });

  protected readonly newTabHref = computed(() => (
    this.studioShown() ? this.help.href(this.help.page()) : this.moduleAddress()
  ));

  constructor() {
    // the help of a module shown before a reload needs the list of modules again
    effect(() => {
      if (this.loggedIn() && this.help.moduleRequest()) untracked(() => this.loadModules());
    });
  }

  /** Switches between the studio's help and that of a module, which is chosen for the page shown. */
  protected chooseSource(source: 'studio' | 'module'): void {
    if (source === 'studio') {
      this.help.showStudio();
      return;
    }
    const request = this.help.request();
    this.loadModules().then(() => {
      // a page of the studio's help asked for while the modules were loading stands, the studio's help chosen again too
      if (this.help.request() === request && this.help.source() === 'studio') {
        this.help.showModule(this.preselectedModule());
      }
    });
  }

  protected chooseModule(key: string): void {
    this.help.showModule(key);
  }

  /** The start page of the help shown: the studio's, the chapter shown alone, or the start address of the module's. */
  protected goHome(): void {
    const module = this.help.moduleRequest();
    if (module && !this.studioShown()) {
      this.help.showModule(module.key);
    } else {
      this.help.show(this.help.home());
    }
  }

  private preselectedModule(): string {
    const installed = this.installed();
    return helpModuleFor(
      {
        editors: installed.editors.map(module => module.key),
        players: installed.players.map(module => module.key),
        schemers: installed.schemers.map(module => module.key),
        widgets: installed.widgets.map(module => module.key)
      },
      this.workspaceService.settingsLoaded() ? this.workspaceService.workspaceSettings : null,
      shownTab(this.router.parseUrl(this.router.url)),
      this.help.lastModule()
    );
  }

  private loadModules(): Promise<void> {
    this.modulesLoading ??= Promise
      .all([this.moduleService.loadList(), this.moduleService.loadWidgets()])
      .then(() => this.modulesLoaded.set(true));
    return this.modulesLoading;
  }

  /** Where the window was left, kept within the browser window, also while that becomes smaller. */
  protected readonly place = computed<HelpWindowPlace | null>(() => {
    const place = this.help.place();
    return place && HelpWindowComponent.withinView(place, this.view());
  });

  protected resized(): void {
    this.view.set(HelpWindowComponent.viewSize());
  }

  /**
   * A size is kept when it was dragged to at the window's corner, which belongs to the window itself. The browser sizes
   * the window as well: to fit a smaller browser window, or below the band that comes and goes. That is no choice of
   * anyone's, and a place kept then would hold the window where the band later needs to be.
   */
  protected pressed(event: PointerEvent): void {
    if (event.target !== event.currentTarget) return;
    const { width, height } = this.window().nativeElement.getBoundingClientRect();
    this.pressedAt = { width, height };
  }

  protected released(): void {
    if (!this.pressedAt) return;
    const { width, height } = this.window().nativeElement.getBoundingClientRect();
    if (width !== this.pressedAt.width || height !== this.pressedAt.height) this.keepPlace();
    this.pressedAt = undefined;
  }

  protected dropped(event: CdkDragEnd): void {
    this.dragging.set(false);
    // moved, not sized: a size kept stays, also where a smaller browser window shows the window smaller for now
    this.keepPlace(this.help.place());
    // the place goes into the window's position, not into the transform the dragging left
    event.source.reset();
  }

  protected loaded(frame: HTMLIFrameElement): void {
    try {
      const page = frame.contentWindow;
      this.help.loaded(page?.location.href ?? '');
      // a section opened on the page shown, as by the search in the help (#2575), loads no page
      page?.addEventListener('hashchange', () => this.help.loaded(page.location.href));
    } catch {
      // a page of another origin, reached by a link in the help: none of the help's own
    }
  }

  private keepPlace(size?: { width: number; height: number } | null): void {
    const {
      left, top, width, height
    } = this.window().nativeElement.getBoundingClientRect();
    this.help.placeAt(HelpWindowComponent.withinView({
      left, top, width: size?.width ?? width, height: size?.height ?? height
    }, HelpWindowComponent.viewSize()));
  }

  private static viewSize(): { width: number; height: number } {
    return { width: window.innerWidth, height: window.innerHeight };
  }

  /**
   * The place moved so far into the browser window that the title bar can still be reached. The window is shown no
   * wider than the browser window leaves room for, and no narrower than 280 px (help-window.component.scss): the part
   * of the title bar left in view is reckoned from the width shown, not from the one kept.
   */
  private static withinView(place: HelpWindowPlace, view: { width: number; height: number }): HelpWindowPlace {
    const reachable = 120;
    const shownWidth = Math.max(280, Math.min(place.width, view.width - 16));
    return {
      ...place,
      left: Math.round(Math.min(Math.max(place.left, reachable - shownWidth), view.width - reachable)),
      top: Math.round(Math.min(Math.max(place.top, 0), view.height - 48))
    };
  }
}
