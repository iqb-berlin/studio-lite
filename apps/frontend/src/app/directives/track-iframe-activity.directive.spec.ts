import {
  Component, ElementRef, Injector, runInInjectionContext, ViewChild
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { TrackIframeActivityDirective } from './track-iframe-activity.directive';
import { HeartbeatService } from '../services/heartbeat.service';

@Component({
  template: '<iframe #iframe studioLiteTrackIframeActivity></iframe>',
  standalone: true,
  imports: [TrackIframeActivityDirective]
})
class TestHostComponent {
  @ViewChild('iframe') iframe!: ElementRef<HTMLIFrameElement>;
}

describe('TrackIframeActivityDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let heartbeatServiceMock: DeepMocked<HeartbeatService>;

  beforeEach(async () => {
    heartbeatServiceMock = createMock<HeartbeatService>();

    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        { provide: HeartbeatService, useValue: heartbeatServiceMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
  });

  it('should attach listeners to iframe contentWindow on load', done => {
    const iframe = fixture.componentInstance.iframe.nativeElement;
    // Mock contentWindow
    const mockWindow = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    } as unknown as Window;

    Object.defineProperty(iframe, 'contentWindow', { get: () => mockWindow });

    // Trigger load
    iframe.dispatchEvent(new Event('load'));

    // Check if mousemove listener was attached (called by RxJS fromEvent)
    expect(mockWindow.addEventListener).toHaveBeenCalledWith('mousemove', expect.any(Function), expect.any(Object));
    done();
  });

  // Inside an @if the frame is created before it is in the page, and has no window yet.
  it('should wait for the window of a frame that is not in the page yet', () => {
    const iframe = document.createElement('iframe');
    const injector = Injector.create({
      providers: [{ provide: ElementRef, useValue: new ElementRef(iframe) }],
      parent: TestBed.inject(Injector)
    });
    const directive = runInInjectionContext(injector, () => new TrackIframeActivityDirective());

    document.body.appendChild(iframe);
    iframe.dispatchEvent(new Event('load'));
    iframe.contentWindow?.dispatchEvent(new Event('keydown'));

    expect(heartbeatServiceMock.registerUserActivity).toHaveBeenCalled();
    directive.ngOnDestroy();
    iframe.remove();
  });

  // Input in the frame renewed the pulse in the browser only: someone working in the editor alone looked
  // idle to the server after 30 minutes, and another session could take the unit they edited (#2415).
  it('should report input in the frame to the server, not only in the browser', () => {
    const iframe = fixture.componentInstance.iframe.nativeElement;
    iframe.dispatchEvent(new Event('load'));

    iframe.contentWindow?.dispatchEvent(new Event('mousedown'));

    expect(heartbeatServiceMock.registerUserActivity).toHaveBeenCalledTimes(1);
    expect(heartbeatServiceMock.refreshActivityPulse).not.toHaveBeenCalled();
  });

  // A host tells by it whether a change a module reports follows work in it (#2443)
  it('should count each key, mouse button and touch in the frame, and no mouse move', () => {
    const iframe = fixture.componentInstance.iframe.nativeElement;
    iframe.dispatchEvent(new Event('load'));
    const directive = fixture.debugElement.query(element => element.name === 'iframe')
      .injector.get(TrackIframeActivityDirective);

    ['mousemove', 'keydown', 'keydown', 'mousedown', 'touchstart', 'mousemove']
      .forEach(type => iframe.contentWindow?.dispatchEvent(new Event(type)));

    expect(directive.inputs()).toBe(4);
  });

  it('should count an input whose way to the window a module stops', () => {
    const iframe = fixture.componentInstance.iframe.nativeElement;
    iframe.dispatchEvent(new Event('load'));
    const directive = fixture.debugElement.query(element => element.name === 'iframe')
      .injector.get(TrackIframeActivityDirective);
    const frameDocument = iframe.contentDocument as Document;
    const field = frameDocument.createElement('input');
    frameDocument.body.appendChild(field);
    field.addEventListener('keydown', event => event.stopPropagation());

    field.dispatchEvent(new Event('keydown', { bubbles: true }));

    expect(directive.inputs()).toBe(1);
  });
});
