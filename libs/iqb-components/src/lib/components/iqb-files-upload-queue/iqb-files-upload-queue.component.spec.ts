import { QueryList } from '@angular/core';
import {
  ComponentFixture, TestBed, fakeAsync, flushMicrotasks
} from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TranslateModule } from '@ngx-translate/core';
import { IqbFilesUploadQueueComponent } from '@studio-lite-lib/iqb-components';
import { IqbFilesUploadComponent } from '../iqb-files-upload/iqb-files-upload.component';
import { UploadStatus } from '../../enums/upload-status.enum';

describe('IqbFilesUploadQueueComponent', () => {
  let fixture: ComponentFixture<IqbFilesUploadQueueComponent>;
  let component: IqbFilesUploadQueueComponent;
  let httpMock: HttpTestingController;

  // Not async: set up in an async beforeEach, what the uploads defer escapes fakeAsync
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(IqbFilesUploadQueueComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should remove a file by id', () => {
    const file = new File(['a'], 'a.txt', { type: 'text/plain' });
    const upload = { id: 0 } as IqbFilesUploadComponent;

    component.files = [file];
    component.removeFile(upload);

    expect(component.files.length).toBe(0);
  });

  it('should emit completion when all uploads are done', () => {
    const uploadCompleteSpy = jest.spyOn(component.uploadCompleteEvent, 'emit');
    const queryList = new QueryList<IqbFilesUploadComponent>();

    queryList.reset([
      { status: UploadStatus.ok } as IqbFilesUploadComponent,
      { status: UploadStatus.error } as IqbFilesUploadComponent
    ]);

    component.fileUploads = queryList;
    component.analyseStatus();

    expect(uploadCompleteSpy).toHaveBeenCalled();
    expect(component.disableClearButton).toBe(false);
  });

  it('should not emit completion while an upload is busy', () => {
    const uploadCompleteSpy = jest.spyOn(component.uploadCompleteEvent, 'emit');
    const queryList = new QueryList<IqbFilesUploadComponent>();

    queryList.reset([
      { status: UploadStatus.busy } as IqbFilesUploadComponent,
      { status: UploadStatus.ok } as IqbFilesUploadComponent
    ]);

    component.fileUploads = queryList;
    component.analyseStatus();

    expect(uploadCompleteSpy).not.toHaveBeenCalled();
    expect(component.disableClearButton).toBe(true);
  });

  // All files sent at once held up every other request to the API for seconds (#2268)
  it('should send at most the given number of files at once and the next when one is answered', fakeAsync(() => {
    const uploadCompleteSpy = jest.spyOn(component.uploadCompleteEvent, 'emit');
    component.httpUrl = '/upload';
    component.fileAlias = 'file';
    fixture.componentRef.setInput('maxParallelUploads', 2);
    ['a', 'b', 'c'].forEach(name => component.add(new File([name], `${name}.html`)));
    const answer = (request: ReturnType<HttpTestingController['expectOne']>, status: number) => {
      request.flush(null, { status, statusText: '' });
      fixture.detectChanges();
      flushMicrotasks();
    };

    fixture.detectChanges();
    flushMicrotasks();
    const firstTwo = httpMock.match('/upload');
    expect(firstTwo.map(request => (request.request.body as FormData).get('file')))
      .toEqual([expect.objectContaining({ name: 'a.html' }), expect.objectContaining({ name: 'b.html' })]);

    // an error gives the slot back as well
    answer(firstTwo[0], 409);
    const third = httpMock.expectOne('/upload');
    expect((third.request.body as FormData).get('file')).toEqual(expect.objectContaining({ name: 'c.html' }));

    answer(firstTwo[1], 200);
    expect(uploadCompleteSpy).not.toHaveBeenCalled();
    answer(third, 200);
    expect(uploadCompleteSpy).toHaveBeenCalled();
  }));
});
