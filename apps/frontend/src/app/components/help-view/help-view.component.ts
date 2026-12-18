import {
  Component, computed, effect, inject, input, output, signal, untracked
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatOptgroup, MatOption } from '@angular/material/core';
import { MatFormField } from '@angular/material/form-field';
import { MatSelect } from '@angular/material/select';
import { TranslateModule } from '@ngx-translate/core';
import { map } from 'rxjs';
import { HelpModuleRequest, HelpPageRequest, HelpService } from '../../services/help.service';
import { TrackIframeActivityDirective } from '../../directives/track-iframe-activity.directive';
import { AppService } from '../../services/app.service';
import { ModuleService } from '../../services/module.service';
import { VeronaModuleClass } from '../../models/verona-module.class';
import { InstalledModuleKeys } from '../../utils/help-module.utils';

/** A frame of the help, made for one request. */
interface HelpFrame {
  request: HelpPageRequest | HelpModuleRequest;
  src: SafeResourceUrl;
}

/** The installed modules of one kind, as the help offers their helps. */
interface HelpModuleGroup {
  label: string;
  modules: { key: string; label: string }[];
}

type ModuleKinds = Record<'editors' | 'players' | 'schemers' | 'widgets', VeronaModuleClass[]>;

/**
 * What the help shows (#2525, #2526): a page of the studio's help, or, after the login, the help of an installed Verona
 * module, chosen above it; not where a chapter is shown alone, as in a review (#2524). It is the content of the help
 * window and of the help in a tab of its own (#2588), which say what is asked for and decide what a choice made in it
 * leads to.
 */
@Component({
  selector: 'studio-lite-help-view',
  templateUrl: './help-view.component.html',
  styleUrls: ['./help-view.component.scss'],
  imports: [
    TranslateModule, TrackIframeActivityDirective, MatButtonToggleGroup, MatButtonToggle, MatFormField, MatSelect,
    MatOptgroup, MatOption
  ]
})
export class HelpViewComponent {
  private help = inject(HelpService);
  private sanitizer = inject(DomSanitizer);
  private appService = inject(AppService);
  private moduleService = inject(ModuleService);

  /** The page of the studio's help asked for last. */
  readonly request = input<HelpPageRequest | null>(null);
  /** The module whose help was asked for last, while that is shown rather than the studio's. */
  readonly moduleRequest = input<HelpModuleRequest | null>(null);
  /** Whether a chapter is shown alone, without the choice of a module. */
  readonly alone = input(false);

  readonly studioChosen = output<void>();
  /** The help of a module is wanted; which one, the host decides among the modules installed. */
  readonly moduleWanted = output<InstalledModuleKeys>();
  readonly moduleChosen = output<string>();
  /** The address of a page of the studio's help that was loaded, or of a section opened on it. */
  readonly pageLoaded = output<string>();

  /**
   * One frame per request: a page asked for is loaded in a frame of its own. A frame sent to another page would add a
   * step to the browser's history, and Back would then page through the help instead of stepping back in the studio.
   * The address is one of the studio's own help pages (HelpService.href).
   */
  protected readonly frames = computed<HelpFrame[]>(() => {
    const request = this.request();
    return request ?
      [{ request, src: this.sanitizer.bypassSecurityTrustResourceUrl(this.help.href(request.page)) }] :
      [];
  });

  /** The list of modules needs a login, and so does the help of a module. */
  protected readonly loggedIn = toSignal(
    this.appService.authDataChanged.pipe(map(authData => authData.userId > 0)),
    { initialValue: this.appService.authData.userId > 0 }
  );

  protected readonly source = computed<'studio' | 'module'>(() => (this.moduleRequest() ? 'module' : 'studio'));

  /** Whether the studio's help is shown: also where a module's was chosen, while no one is logged in. */
  readonly studioShown = computed(() => !this.moduleRequest() || !this.loggedIn());

  private readonly modulesLoaded = signal(false);
  private modulesLoading?: Promise<void>;
  /** How often a help was chosen above it: a choice made while the modules load is the one that counts. */
  private readonly choices = signal(0);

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
    const key = this.moduleRequest()?.key;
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
    const request = this.moduleRequest();
    const address = this.moduleAddress();
    return request && address ? [{ request, src: this.sanitizer.bypassSecurityTrustResourceUrl(address) }] : [];
  });

  /** What stands for the help of a module: the help, or why there is none. */
  protected readonly moduleState = computed<'loading' | 'missing' | 'no-help' | 'help'>(() => {
    if (!this.modulesLoaded()) return 'loading';
    if (!this.shownModule()) return 'missing';
    return this.moduleAddress() ? 'help' : 'no-help';
  });

  constructor() {
    // the help of a module asked for at the start, as after a reload, needs the list of modules
    effect(() => {
      if (this.loggedIn() && this.moduleRequest()) untracked(() => this.loadModules());
    });
  }

  /** The studio's help, or that of a module, once the modules are known. */
  protected chooseSource(source: 'studio' | 'module'): void {
    this.choices.update(choices => choices + 1);
    if (source === 'studio') {
      this.studioChosen.emit();
      return;
    }
    const choice = this.choices();
    const request = this.request();
    this.loadModules().then(() => {
      // the studio's help chosen again while the modules were loading stands, a page of it asked for meanwhile too
      if (this.choices() === choice && this.request() === request && !this.moduleRequest()) {
        this.moduleWanted.emit(this.installedKeys());
      }
    });
  }

  protected chooseModule(key: string): void {
    this.moduleChosen.emit(key);
  }

  protected loaded(frame: HTMLIFrameElement): void {
    try {
      const page = frame.contentWindow;
      this.pageLoaded.emit(page?.location.href ?? '');
      // a section opened on the page shown, as by the search in the help (#2575), loads no page
      page?.addEventListener('hashchange', () => this.pageLoaded.emit(page.location.href));
    } catch {
      // a page of another origin, reached by a link in the help: none of the help's own
    }
  }

  private installedKeys(): InstalledModuleKeys {
    const installed = this.installed();
    return {
      editors: installed.editors.map(module => module.key),
      players: installed.players.map(module => module.key),
      schemers: installed.schemers.map(module => module.key),
      widgets: installed.widgets.map(module => module.key)
    };
  }

  private loadModules(): Promise<void> {
    this.modulesLoading ??= Promise
      .all([this.moduleService.loadList(), this.moduleService.loadWidgets()])
      .then(() => this.modulesLoaded.set(true));
    return this.modulesLoading;
  }
}
