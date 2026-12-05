import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import {
  ComponentFixture, TestBed, fakeAsync, flushMicrotasks
} from '@angular/core/testing';
import {
  HttpContext, HttpContextToken, HttpErrorResponse, HttpEventType, HttpProgressEvent, provideHttpClient
} from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { IqbFilesUploadComponent } from './iqb-files-upload.component';
import { UploadStatus } from '../../enums/upload-status.enum';
import { UploadSlots } from '../../utils/upload-slots';

// The row speaks the language of the page (#2302): its own texts come from the app's keys
const ENGLISH = {
  'files-upload': {
    ready: 'Ready',
    unauthorized: 'Error: access denied',
    error: 'Error: {{message}}'
  }
};

describe('IqbFilesUploadComponent', () => {
  let fixture: ComponentFixture<IqbFilesUploadComponent>;
  let component: IqbFilesUploadComponent;
  let httpMock: HttpTestingController;

  const createComponent = (): void => {
    fixture = TestBed.createComponent(IqbFilesUploadComponent);
    component = fixture.componentInstance;
  };

  // Not async: set up in an async beforeEach, what the component defers escapes fakeAsync
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    });

    httpMock = TestBed.inject(HttpTestingController);
    const translateService = TestBed.inject(TranslateService);
    translateService.setTranslation('en', ENGLISH);
    translateService.use('en');
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create and stay ready when fileAlias is missing', () => {
    createComponent();
    component.file = new File(['abc'], 'test.txt', { type: 'text/plain' });
    component.fileAlias = undefined;
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.status).toBe(UploadStatus.ready);
    expect(component.statusText()).toBe('Ready');
  });

  it('should update progress and emit removal on successful upload', () => {
    createComponent();
    component.httpUrl = '/upload';
    component.file = new File(['abc'], 'test.txt', { type: 'text/plain' });

    const removeSpy = jest.spyOn(component.removeFileRequestEvent, 'emit');

    fixture.detectChanges();

    const req = httpMock.expectOne('/upload');
    expect(req.request.method).toBe('POST');

    req.event({
      type: HttpEventType.UploadProgress,
      loaded: 5,
      total: 10
    } as HttpProgressEvent);

    expect(component.progressPercentage).toBe(50);
    expect(component.status).toBe(UploadStatus.busy);

    req.flush('ok');

    expect(component.status).toBe(UploadStatus.ok);
    expect(removeSpy).toHaveBeenCalledWith(component);
  });

  it('should surface error message on unauthorized response', () => {
    createComponent();
    component.httpUrl = '/upload';
    component.file = new File(['abc'], 'test.txt', { type: 'text/plain' });

    fixture.detectChanges();

    const req = httpMock.expectOne('/upload');
    req.flush('unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(component.status).toBe(UploadStatus.error);
    expect(component.statusText()).toBe('Error: access denied');
  });

  it('should surface the message reported by the API', () => {
    createComponent();
    component.httpUrl = '/upload';
    component.file = new File(['abc'], 'test.itcr.zip', { type: 'application/x-zip-compressed' });

    fixture.detectChanges();

    const req = httpMock.expectOne('/upload');
    req.flush(
      { statusCode: 422, message: "File 'test.itcr.zip' could not be read as a zip archive" },
      { status: 422, statusText: 'Unprocessable Entity' }
    );

    expect(component.status).toBe(UploadStatus.error);
    expect(component.statusText()).toBe("Error: File 'test.itcr.zip' could not be read as a zip archive");
  });

  it('should fall back to the generic message when the API reports none', () => {
    createComponent();
    component.httpUrl = '/upload';
    component.file = new File(['abc'], 'test.txt', { type: 'text/plain' });

    fixture.detectChanges();

    const req = httpMock.expectOne('/upload');
    req.flush(null, { status: 500, statusText: 'Internal Server Error' });

    expect(component.status).toBe(UploadStatus.error);
    expect(component.statusText()).toBe('Error: Http failure response for /upload: 500 Internal Server Error');
  });

  // The module upload says that a newer version is installed, and keeps it out of the error box (#2268)
  it('should send the context of the caller and show its text for an error it knows', () => {
    const marker = new HttpContextToken<string>(() => '');
    createComponent();
    component.httpUrl = '/upload';
    component.file = new File(['abc'], 'test.html', { type: 'text/html' });
    component.httpContext = new HttpContext().set(marker, 'from the caller');
    component.describeError = (error: HttpErrorResponse) => (error.status === 409 ? 'newer installed' : undefined);

    fixture.detectChanges();

    const req = httpMock.expectOne('/upload');
    expect(req.request.context.get(marker)).toBe('from the caller');
    req.flush({ statusCode: 409, message: 'Conflict' }, { status: 409, statusText: 'Conflict' });

    expect(component.status).toBe(UploadStatus.error);
    expect(component.statusText()).toBe('newer installed');
  });

  it('should keep the generic text for an error the caller leaves to it', () => {
    createComponent();
    component.httpUrl = '/upload';
    component.file = new File(['abc'], 'test.html', { type: 'text/html' });
    component.describeError = () => undefined;

    fixture.detectChanges();

    httpMock.expectOne('/upload').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(component.statusText()).toBe('Error: access denied');
  });

  // The module pages send only a few files at once (#2268); a cancelled file must not keep its slot
  it('should give its slot on when cancelled, and never send a file cancelled while it waits', fakeAsync(() => {
    const slots = new UploadSlots(1);
    const [sending, waiting] = ['sending.html', 'waiting.html', 'next.html'].map(name => {
      createComponent();
      component.httpUrl = '/upload';
      component.file = new File([name], name, { type: 'text/html' });
      fixture.componentRef.setInput('uploadSlots', slots);
      fixture.detectChanges();
      return component;
    });
    flushMicrotasks();
    const first = httpMock.expectOne('/upload');

    waiting.remove();
    sending.remove();
    flushMicrotasks();

    expect(first.cancelled).toBe(true);
    const next = httpMock.expectOne('/upload');
    expect((next.request.body as FormData).get('file')).toEqual(expect.objectContaining({ name: 'next.html' }));
    next.flush(null);
  }));
});
