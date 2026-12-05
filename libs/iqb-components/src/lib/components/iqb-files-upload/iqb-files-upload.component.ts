import {
  Component, EventEmitter, Input, OnInit, Output, HostBinding, input, signal
} from '@angular/core';
import {
  HttpClient, HttpContext, HttpEventType, HttpHeaders, HttpParams, HttpErrorResponse, HttpEvent
} from '@angular/common/http';
import { Subscription } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';

import { MatCard } from '@angular/material/card';
import { BytesPipe } from '../../pipes/bytes.pipe';
import { UploadStatus } from '../../enums/upload-status.enum';
import { UploadSlots } from '../../utils/upload-slots';

/**
 * One file on its way to the server: it holds the request, reports its progress, and shows the
 * outcome. Several of them sit in an {@link IqbFilesUploadQueueComponent}, which is where the
 * request settings come from, and the slots that limit how many of them are sent at once.
 */
@Component({
  selector: 'iqb-files-upload',
  templateUrl: './iqb-files-upload.component.html',
  exportAs: 'iqbFilesUpload',
  styleUrls: ['./iqb-files-upload.scss'],
  imports: [MatCard, MatProgressBar, MatIcon, BytesPipe]
})

export class IqbFilesUploadComponent implements OnInit {
  @HostBinding('class') myclass = 'iqb-files-upload';

  constructor(
    private myHttpClient: HttpClient,
    private translateService: TranslateService
  ) { }

  // ''''''''''''''''''''''''
  private _status: UploadStatus | undefined;
  get status(): UploadStatus {
    return <UploadStatus> this._status;
  }

  set status(newstatus: UploadStatus) {
    this._status = newstatus;
    this.statusChangedEvent.emit(this);
  }

  // ''''''''''''''''''''''''
  /** What the row says about the file: set with each change of status, in the language of the page. */
  readonly statusText = signal('');

  /* Http request input bindings */
  @Input()
  httpUrl: string | undefined = 'http://127.0.0.1:8080';

  @Input()
  httpRequestHeaders: HttpHeaders | {
    [header: string]: string | string[];
  } = new HttpHeaders().set('Content-Type', 'multipart/form-data');

  @Input()
  httpRequestParams: HttpParams | {
    [param: string]: string | string[];
  } = new HttpParams();

  @Input()
  fileAlias: string | undefined = 'file';

  /** Goes with the request, e.g. to tell an interceptor which errors this upload shows itself. */
  @Input()
  httpContext: HttpContext | undefined;

  /**
   * The text for an error the caller knows how to put, in place of the generic one: undefined leaves it
   * to the generic one.
   */
  @Input()
  describeError: ((error: HttpErrorResponse) => string | undefined) | undefined;

  /** If given, the file is sent only once it has one of these slots; without, it is sent at once. */
  readonly uploadSlots = input<UploadSlots>();

  @Input()
  tokenName: string | undefined = '';

  @Input()
  token: string | undefined = '';

  @Input()
  folderName: string | undefined = '';

  @Input()
  folder: string | undefined = '';

  @Input()
  get file(): File {
    return this._file;
  }

  set file(file: File) {
    this._file = file;
    this._filedate = this._file.lastModified;
    this.total = this._file.size;
  }

  @Input()
  set id(id: number) {
    this._id = id;
  }

  get id(): number {
    return <number> this._id;
  }

  @Output() removeFileRequestEvent = new EventEmitter<IqbFilesUploadComponent>();
  @Output() statusChangedEvent = new EventEmitter<IqbFilesUploadComponent>();

  progressPercentage = 0;
  loaded = 0;
  private total = 0;
  private _file!: File;
  private _filedate!: number;
  private _id: number | undefined;
  private fileUploadSubscription: Subscription | undefined;
  private readonly giveBackSlot = signal<(() => void) | undefined>(undefined);
  private readonly removed = signal(false);

  ngOnInit() {
    this._status = UploadStatus.ready;
    this.statusText.set(this.translateService.instant('files-upload.ready'));
    this.upload();
  }

  // ==================================================================
  upload(): void {
    const fileAlias = this.fileAlias;
    if (this.status === UploadStatus.ready && fileAlias) {
      // busy already while it waits for a slot: the queue counts it as not yet done
      this.status = UploadStatus.busy;
      this.statusText.set(this.translateService.instant('files-upload.busy'));
      const slots = this.uploadSlots();
      if (slots) {
        slots.take().then(giveBack => {
          this.giveBackSlot.set(giveBack);
          if (this.removed()) {
            this.releaseSlot();
          } else {
            this.send(fileAlias);
          }
        });
      } else {
        this.send(fileAlias);
      }
    }
  }

  private send(fileAlias: string): void {
    const formData = new FormData();
    formData.set(fileAlias, this._file, this._file.name);
    if ((typeof this.tokenName !== 'undefined') && (typeof this.token !== 'undefined')) {
      if (this.tokenName.length > 0) {
        formData.append(this.tokenName, this.token);
      }
    }
    if ((typeof this.folderName !== 'undefined') && (typeof this.folder !== 'undefined')) {
      if (this.folderName.length > 0) {
        formData.append(this.folderName, this.folder);
      }
    }
    if (!this.httpUrl) {
      this.releaseSlot();
      return;
    }
    this.fileUploadSubscription = this.myHttpClient.post(this.httpUrl, formData, {
      // headers: this.httpRequestHeaders,
      observe: 'events',
      context: this.httpContext,
      params: this.httpRequestParams,
      reportProgress: true,
      responseType: 'json'
    }).subscribe((event: HttpEvent<unknown>) => {
      if (event.type === HttpEventType.UploadProgress) {
        this.progressPercentage = event.total ? Math.floor((event.loaded * 100) / event.total) : 0;
        this.loaded = event.loaded;
        this.total = event.total ? event.total : 0;
        this.status = UploadStatus.busy;
      } else if (event.type === HttpEventType.Response) {
        this.releaseSlot();
        const responseText = event.body as string;
        if (responseText && (responseText.length > 5) && (responseText.substr(0, 2) === 'e:')) {
          this.statusText.set(responseText.substr(2));
          this.status = UploadStatus.error;
        } else {
          this.statusText.set(responseText);
          this.status = UploadStatus.ok;
          this.remove();
        }
      }
    }, (errorObj: HttpErrorResponse) => {
      if (this.fileUploadSubscription) {
        this.fileUploadSubscription.unsubscribe();
      }
      this.releaseSlot();

      this.status = UploadStatus.error;
      const describedError = this.describeError?.(errorObj);
      if (describedError) {
        this.statusText.set(describedError);
      } else if (errorObj.status === 401) {
        this.statusText.set(this.translateService.instant('files-upload.unauthorized'));
      } else if (errorObj.status === 503) {
        this.statusText.set(this.translateService.instant('files-upload.server-problem'));
      } else if (errorObj.error instanceof ErrorEvent) {
        this.statusText.set(this.translateService.instant(
          'files-upload.error',
          { message: (<ErrorEvent>errorObj.error).message }
        ));
      } else {
        // The API reports why an upload was rejected in the response body; prefer that
        // over Angular's generic "Http failure response for <url>: <status>".
        const serverMessage = (errorObj.error as { message?: string } | null)?.message;
        this.statusText.set(this.translateService.instant(
          'files-upload.error',
          { message: serverMessage || errorObj.message }
        ));
      }
    });
  }

  private releaseSlot(): void {
    this.giveBackSlot()?.();
    this.giveBackSlot.set(undefined);
  }

  // ==================================================================
  // Also cancels a file that still waits for its slot: it is then never sent.
  remove(): void {
    this.removed.set(true);
    if (this.fileUploadSubscription) {
      this.fileUploadSubscription.unsubscribe();
    }
    this.releaseSlot();
    this.removeFileRequestEvent.emit(this);
  }
}
