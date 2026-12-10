import {
  Directive, ElementRef, inject, NgZone, OnDestroy, signal
} from '@angular/core';
import {
  fromEvent, merge, Subject, takeUntil, throttleTime
} from 'rxjs';
import { HeartbeatService } from '../services/heartbeat.service';

/**
 * Counts work inside an iframe as activity. Input in a hosted module reaches no listener of the
 * studio's own, so someone editing a unit for an hour would look idle and be logged out; this
 * listens inside the frame and pulses the heartbeat.
 *
 * The input is reported to the server as well, as input in the studio around the frame is: the server
 * measures from it whether the session is active, and another session may take the unit of an idle
 * one (#2415).
 *
 * Re-attached on every load of the frame, since a new document has no listeners of the old one.
 */
@Directive({
  selector: 'iframe[studioLiteTrackIframeActivity]',
  standalone: true
})
export class TrackIframeActivityDirective implements OnDestroy {
  private elementRef = inject(ElementRef<HTMLIFrameElement>);
  private heartbeatService = inject(HeartbeatService, { optional: true });
  private ngZone = inject(NgZone);
  private ngUnsubscribe = new Subject<void>();
  private iframeUnsubscribe = new Subject<void>();
  private readonly inputsState = signal(0);
  /**
   * How often a key, a mouse button or a touch went down in the frame; moving the mouse is no input. Whoever hosts
   * a module tells by it whether a change the module reports follows work in it, or comes from the module alone --
   * Aspect reports a unit it converted on loading, say (#2443).
   */
  readonly inputs = this.inputsState.asReadonly();

  constructor() {
    this.elementRef.nativeElement.addEventListener('load', () => this.attachListeners());
    // Initial attach for already loaded iframes (like srcdoc iframes)
    this.attachListeners();
  }

  private attachListeners() {
    const win = this.elementRef.nativeElement.contentWindow;
    if (!win) return;

    // Clean up previous listeners if this is a reload
    this.iframeUnsubscribe.next();
    this.iframeUnsubscribe.complete();
    this.iframeUnsubscribe = new Subject<void>();

    this.ngZone.runOutsideAngular(() => {
      merge(
        fromEvent(win, 'mousemove', { passive: true }),
        fromEvent(win, 'keydown', { passive: true }),
        fromEvent(win, 'mousedown', { passive: true }),
        fromEvent(win, 'touchstart', { passive: true })
      ).pipe(
        throttleTime(1000),
        takeUntil(merge(this.ngUnsubscribe, this.iframeUnsubscribe))
      ).subscribe(() => {
        // throttled again on the way to the server
        this.heartbeatService?.registerUserActivity();
      });
      // each one, and on the way down, before a module can stop it from reaching the window
      merge(
        fromEvent(win, 'keydown', { capture: true, passive: true }),
        fromEvent(win, 'mousedown', { capture: true, passive: true }),
        fromEvent(win, 'touchstart', { capture: true, passive: true })
      ).pipe(
        takeUntil(merge(this.ngUnsubscribe, this.iframeUnsubscribe))
      ).subscribe(() => this.inputsState.update(inputs => inputs + 1));
    });
  }

  ngOnDestroy() {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
    this.iframeUnsubscribe.next();
    this.iframeUnsubscribe.complete();
  }
}
