import {
  Component, computed, ElementRef, inject, signal, viewChild
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Router } from '@angular/router';
import { CdkDrag, CdkDragEnd, CdkDragHandle } from '@angular/cdk/drag-drop';
import { MatIconAnchor, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { HelpService, HelpWindowPlace } from '../../services/help.service';
import { WorkspaceService } from '../../modules/workspace/services/workspace.service';
import { helpModuleFor, InstalledModuleKeys, shownTab } from '../../utils/help-module.utils';
import { HelpViewComponent } from '../help-view/help-view.component';

/**
 * The help window (#2525): the studio's help beside what is being worked on. It floats above the page, which stays
 * usable, and below the studio's dialogs, menus and tooltips; it is no dialog, so that a question a dialog asks (#2505)
 * still comes while it is open. It is moved by its title bar and sized at its corner.
 *
 * Logged in, the window shows the help of an installed Verona module instead, chosen below the title bar (#2526); not
 * where it shows a chapter alone, as in a review (#2524). What it shows, it shows in a tab of its own as well (#2588).
 */
@Component({
  selector: 'studio-lite-help-window',
  templateUrl: './help-window.component.html',
  styleUrls: ['./help-window.component.scss'],
  imports: [
    CdkDrag, CdkDragHandle, MatIconButton, MatIconAnchor, MatIcon, MatTooltip, TranslateModule, HelpViewComponent
  ],
  host: {
    '(document:pointerup)': 'released()',
    '(document:pointercancel)': 'released()',
    '(window:resize)': 'resized()'
  }
})
export class HelpWindowComponent {
  protected help = inject(HelpService);
  private workspaceService = inject(WorkspaceService);
  private router = inject(Router);
  private document = inject(DOCUMENT);
  private readonly window = viewChild.required<ElementRef<HTMLElement>>('window');
  /** What the window shows, below its title bar. */
  private readonly content = viewChild.required(HelpViewComponent);
  /** The window's size when it was pressed on itself, where its corner is, rather than on what it holds. */
  private pressedAt?: { width: number; height: number };
  protected readonly dragging = signal(false);
  /** The size of the browser window, which a smaller window or zooming in changes. */
  private readonly view = signal(HelpWindowComponent.viewSize());

  /**
   * What the window shows, in a tab of its own (#2588): the studio's page for the help, with the choice of a module, at
   * the page shown and the module whose help is shown. A chapter shown alone, as in a review, is the page of the help
   * alone, as the window has no choice of a module there either.
   */
  protected readonly newTabHref = computed(() => {
    if (this.help.alone()) return this.help.href(this.help.page());
    const url = this.router.serializeUrl(this.router.createUrlTree(['/help'], {
      queryParams: { page: this.help.page(), module: this.help.moduleRequest()?.key }
    }));
    return new URL(`#${url}`, this.document.baseURI).href;
  });

  /** The module the window offers first when the help of a module is wanted (`helpModuleFor`). */
  protected showModuleFor(installed: InstalledModuleKeys): void {
    this.help.showModule(helpModuleFor(
      installed,
      this.workspaceService.settingsLoaded() ? this.workspaceService.workspaceSettings : null,
      shownTab(this.router.parseUrl(this.router.url)),
      this.help.lastModule()
    ));
  }

  /** The start page of the help shown: the studio's, the chapter shown alone, or the start address of the module's. */
  protected goHome(): void {
    const module = this.help.moduleRequest();
    if (module && !this.content().studioShown()) {
      this.help.showModule(module.key);
    } else {
      this.help.show(this.help.home());
    }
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
