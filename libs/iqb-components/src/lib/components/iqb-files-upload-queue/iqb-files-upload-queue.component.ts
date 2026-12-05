import {
  Component, EventEmitter, OnDestroy, QueryList, ViewChildren, Input, Output, computed, input
} from '@angular/core';
import {
  HttpContext, HttpErrorResponse, HttpHeaders, HttpParams
} from '@angular/common/http';
import { MatButton } from '@angular/material/button';
import { TranslateModule } from '@ngx-translate/core';
import { IqbFilesUploadComponent } from '../iqb-files-upload/iqb-files-upload.component';
import { UploadStatus } from '../../enums/upload-status.enum';
import { UploadSlots } from '../../utils/upload-slots';

/**
 * A queue of files to upload, one {@link IqbFilesUploadComponent} per file. It holds the request
 * settings all of them share -- URL, headers, field name -- so a caller configures the upload once
 * and then only adds files, which {@link IqbFilesUploadInputForDirective} does for a file input.
 */
@Component({
  selector: 'iqb-files-upload-queue',
  templateUrl: 'iqb-files-upload-queue.component.html',
  exportAs: 'iqbFilesUploadQueue',
  imports: [IqbFilesUploadComponent, MatButton, TranslateModule]
})
export class IqbFilesUploadQueueComponent implements OnDestroy {
  @ViewChildren(IqbFilesUploadComponent) fileUploads: QueryList<IqbFilesUploadComponent> | undefined;

  files: Array<File> = [];
  disableClearButton = true;

  /* Http request input bindings */
  @Input()
  httpUrl: string | undefined;

  @Input()
  httpRequestHeaders: HttpHeaders | {
    [header: string]: string | string[];
  } = new HttpHeaders().set('Content-Type', 'multipart/form-data');

  @Input()
  httpRequestParams: HttpParams | {
    [param: string]: string | string[];
  } = new HttpParams();

  @Input()
  fileAlias: string | undefined;

  /** Handed to every upload; see {@link IqbFilesUploadComponent.httpContext}. */
  @Input()
  httpContext: HttpContext | undefined;

  /** Handed to every upload; see {@link IqbFilesUploadComponent.describeError}. */
  @Input()
  describeError: ((error: HttpErrorResponse) => string | undefined) | undefined;

  /** At most this many files are sent at once, the others wait in their order; without, all are sent at once. */
  readonly maxParallelUploads = input<number>();

  /** Shared by all uploads of the queue. */
  readonly uploadSlots = computed(() => {
    const size = this.maxParallelUploads();
    return size ? new UploadSlots(size) : undefined;
  });

  @Input()
  tokenName: string | undefined;

  @Input()
  token: string | undefined;

  @Input()
  folderName: string | undefined;

  @Input()
  folder: string | undefined;

  @Output() uploadCompleteEvent = new EventEmitter<IqbFilesUploadQueueComponent>();

  // +++++++++++++++++++++++++++++++++++++++++++++++++
  add(file: File) {
    this.files.push(file);
  }

  // +++++++++++++++++++++++++++++++++++++++++++++++++
  removeAll() {
    this.files.splice(0, this.files.length);
  }

  // +++++++++++++++++++++++++++++++++++++++++++++++++
  ngOnDestroy() {
    if (this.files) {
      this.removeAll();
    }
  }

  // +++++++++++++++++++++++++++++++++++++++++++++++++
  removeFile(fileToRemove: IqbFilesUploadComponent) {
    this.files.splice(fileToRemove.id, 1);
  }

  /*    // +++++++++++++++++++++++++++++++++++++++++++++++++
    updateStatus() {
      this.numberOfErrors = 0;
      this.numberOfUploads = 0;

      this.fileUploads.forEach((fileUpload) => {

        fileUpload.upload();
      });
    } */

  // +++++++++++++++++++++++++++++++++++++++++++++++++
  analyseStatus() {
    let someoneiscomplete = false;
    let someoneisbusy = false;
    if (this.fileUploads) {
      this.fileUploads.forEach(fileUpload => {
        if ((fileUpload.status === UploadStatus.ok) || (fileUpload.status === UploadStatus.error)) {
          someoneiscomplete = true;
        } else if (fileUpload.status === UploadStatus.busy) {
          someoneisbusy = true;
          // forEach
        }
      });
    }
    if (someoneiscomplete && !someoneisbusy) {
      this.uploadCompleteEvent.emit();
      this.disableClearButton = false;
    }
  }
}
