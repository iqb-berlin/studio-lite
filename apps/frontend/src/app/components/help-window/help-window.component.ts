import {
  Component, computed, ElementRef, inject, signal, viewChild
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { CdkDrag, CdkDragEnd, CdkDragHandle } from '@angular/cdk/drag-drop';
import { MatIconAnchor, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { HelpPageRequest, HelpService, HelpWindowPlace } from '../../services/help.service';
import { TrackIframeActivityDirective } from '../../directives/track-iframe-activity.directive';

/** A frame of the help window, made for one request. */
interface HelpFrame {
  request: HelpPageRequest;
  src: SafeResourceUrl;
}

/**
 * The help window (#2525): the studio's help beside what is being worked on. It floats above the page, which stays
 * usable, and below the studio's dialogs, menus and tooltips; it is no dialog, so that a question a dialog asks (#2505)
 * still comes while it is open. It is moved by its title bar and sized at its corner.
 */
@Component({
  selector: 'studio-lite-help-window',
  templateUrl: './help-window.component.html',
  styleUrls: ['./help-window.component.scss'],
  imports: [
    CdkDrag, CdkDragHandle, MatIconButton, MatIconAnchor, MatIcon, MatTooltip, TranslateModule,
    TrackIframeActivityDirective
  ],
  host: {
    '(document:pointerup)': 'released()',
    '(document:pointercancel)': 'released()'
  }
})
export class HelpWindowComponent {
  protected help = inject(HelpService);
  private sanitizer = inject(DomSanitizer);
  private readonly window = viewChild.required<ElementRef<HTMLElement>>('window');
  /** The window's size when it was pressed on itself, where its corner is, rather than on what it holds. */
  private pressedAt?: { width: number; height: number };
  protected readonly startPage = HelpService.START_PAGE;
  protected readonly dragging = signal(false);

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

  protected readonly newTabHref = computed(() => this.help.href(this.help.page()));

  /** Where the window was left, kept within a browser window that may have become smaller since. */
  protected readonly place = computed<HelpWindowPlace | null>(() => {
    const place = this.help.place();
    return place && HelpWindowComponent.withinView(place);
  });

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
    this.keepPlace();
    // the place goes into the window's position, not into the transform the dragging left
    event.source.reset();
  }

  protected loaded(frame: HTMLIFrameElement): void {
    try {
      this.help.loaded(frame.contentWindow?.location.href ?? '');
    } catch {
      // a page of another origin, reached by a link in the help: none of the help's own
    }
  }

  private keepPlace(): void {
    const {
      left, top, width, height
    } = this.window().nativeElement.getBoundingClientRect();
    this.help.placeAt(HelpWindowComponent.withinView({
      left, top, width, height
    }));
  }

  /** The place moved so far into the browser window that the title bar can still be reached. */
  private static withinView(place: HelpWindowPlace): HelpWindowPlace {
    const reachable = 120;
    return {
      ...place,
      left: Math.round(Math.min(Math.max(place.left, reachable - place.width), window.innerWidth - reachable)),
      top: Math.round(Math.min(Math.max(place.top, 0), window.innerHeight - 48))
    };
  }
}
