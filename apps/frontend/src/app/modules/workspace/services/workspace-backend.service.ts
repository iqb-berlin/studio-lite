import { catchError, map, tap } from 'rxjs/operators';
import {
  HttpClient, HttpContext, HttpErrorResponse, HttpEvent, HttpEventType, HttpParams, HttpStatusCode
} from '@angular/common/http';
import {
  MonoTypeOperatorFunction, Observable, of, Subject
} from 'rxjs';
import { Inject, Injectable } from '@angular/core';
import {
  MissingsProfilesDto,
  CodingReportDto,
  CodeBookContentSetting,
  CodingBookRequestDto,
  CreateReviewDto,
  CreateUnitDto,
  RequestReportDto,
  ResourcePackageSizeDto,
  ReviewFullDto,
  ReviewInListDto,
  UnitDefinitionDto, UnitDefinitionSummaryDto,
  UnitDownloadSettingsDto,
  UnitExportContentsDto,
  UnitInListDto,
  UnitOverviewDto,
  UnitMetadataValues,
  UnitPropertiesDto,
  UnitSchemeDto,
  UsersInWorkspaceDto,
  WorkspaceGroupFullDto,
  UnitItemDto,
  UnitRichNotesDto,
  CreateUnitRichNoteDto,
  UpdateUnitRichNoteDto,
  UpdateUnitRichNoteUnitItemsDto,
  UnitRichNoteTagDto,
  UnitLockDto
} from '@studio-lite-lib/api-dto';
import { succeeded } from '../../../utils/succeeded.utils';
import { backgroundRequestContext, ERRORS_SHOWN_BY_CALLER } from '../../../interceptors/request-classification';

/**
 * The answer to asking for the edit lock of a unit (#87): granted, with the lock; refused, with the
 * lock of the session that holds the unit; or null when the request failed for another reason, which
 * the error box reports.
 */
export type UnitLockAnswer = { granted: boolean; lock: UnitLockDto } | null;

/**
 * A change of a unit the server refused because this session does not hold the unit's edit lock (#2386):
 * the unit, and the lock of the session that holds it now, if any does.
 */
export type UnitLockRefusal = { unitId: number; lock?: UnitLockDto };

/**
 * Every call the workspace area makes: the units and their parts, the exports (units, coding book,
 * metadata report), the drop box, and what the workspace itself says about states and profiles.
 *
 * The downloads answer with a blob rather than JSON, and the export dialogs read their progress
 * from the request -- which is why they go through here and not through a plain link.
 */
/**
 * What `getUnitList` answers where the request failed: without units, but told apart from the list of a workspace
 * that has none, so that no page takes its units for deleted.
 */
export const FAILED_UNIT_LIST: UnitInListDto[] = [];

@Injectable({
  providedIn: 'root'
})
export class WorkspaceBackendService {
  private readonly lockRefusalsSubject = new Subject<UnitLockRefusal>();
  /**
   * The changes of a unit the server refused for the unit's edit lock (#2386). The workspace shows them, not
   * the error box: saving is no longer possible, and the caller only learns that the change failed.
   */
  readonly lockRefusals$ = this.lockRefusalsSubject.asObservable();

  constructor(
    @Inject('SERVER_URL') private readonly serverUrl: string,
    private http: HttpClient
  ) {}

  getWorkspaceGroupStates(workspaceGroupId: number):Observable<WorkspaceGroupFullDto> {
    return this.http
      .get<WorkspaceGroupFullDto>(`${this.serverUrl}workspace-groups/${workspaceGroupId}`)
      .pipe(
        catchError(() => of({
          id: 0,
          name: '',
          settings: {
            states: [],
            defaultEditor: '',
            defaultPlayer: '',
            defaultSchemer: ''
          }
        }))
      );
  }

  getMissingsProfiles():Observable<MissingsProfilesDto[]> {
    return this.http
      .get<MissingsProfilesDto[]>(`${this.serverUrl}settings/missings-profiles`)
      .pipe(
        catchError(() => of([]))
      );
  }

  getUnitList(workspaceId: number, params?: HttpParams): Observable <UnitInListDto[]> {
    return this.http
      .get<UnitInListDto[]>(`${this.serverUrl}workspaces/${workspaceId}/units`, { params: params })
      .pipe(
        catchError(() => of(FAILED_UNIT_LIST))
      );
  }

  getUsersList(workspaceId: number): Observable <UsersInWorkspaceDto | boolean> {
    return this.http
      .get<UsersInWorkspaceDto>(`${this.serverUrl}workspaces/${workspaceId}/users`)
      .pipe(
        catchError(() => of(false))
      );
  }

  /** Which optional export files each unit would fill; null when the question cannot be answered. */
  getUnitExportContents(workspaceId: number): Observable<UnitExportContentsDto[] | null> {
    return this.http
      .get<UnitExportContentsDto[]>(`${this.serverUrl}workspaces/${workspaceId}/units/export-contents`)
      .pipe(
        catchError(() => of(null))
      );
  }

  /** What the overview of the workspace draws of each unit: the modules it names and the size of its definition. */
  getUnitOverview(workspaceId: number): Observable<UnitOverviewDto[] | null> {
    return this.http
      .get<UnitOverviewDto[]>(`${this.serverUrl}workspaces/${workspaceId}/units/overview`)
      .pipe(
        catchError(() => of(null))
      );
  }

  addUnit(workspaceId: number, newUnit: CreateUnitDto): Observable<number | null> {
    return this.http
      .post<number>(`${this.serverUrl}workspaces/${workspaceId}/units`, newUnit)
      .pipe(
        map(returnId => Number(returnId)),
        catchError(() => of(null))
      );
  }

  /** Deletes the units; the report names those another session is editing, which stay (#2384). */
  deleteUnits(workspaceId: number, units: number[]): Observable<boolean | RequestReportDto> {
    // in the body: the ids of a large selection do not fit into the request line (#2333)
    return this.http
      .delete<RequestReportDto>(`${this.serverUrl}workspaces/${workspaceId}/units`, { body: { ids: units } })
      .pipe(
        catchError(() => of(false))
      );
  }

  submitUnits(workspaceId: number, dropBoxId: number, units: number[]): Observable<boolean | RequestReportDto> {
    return this.http
      .patch<RequestReportDto>(
        `${this.serverUrl}workspaces/${workspaceId}/units/drop-box-history`, { targetId: dropBoxId, ids: units })
      .pipe(
        catchError(() => of(false))
      );
  }

  returnSubmittedUnits(workspaceId: number, units: number[]): Observable<boolean | RequestReportDto> {
    return this.http
      .patch<RequestReportDto>(
        `${this.serverUrl}workspaces/${workspaceId}/units/drop-box-history`, { ids: units })
      .pipe(
        catchError(() => of(false))
      );
  }

  moveUnits(workspaceId: number,
            units: number[],
            targetWorkspace: number): Observable<boolean | RequestReportDto> {
    return this.http.patch<RequestReportDto>(
      `${this.serverUrl}workspaces/${workspaceId}/units/workspace-id`, { targetId: targetWorkspace, ids: units })
      .pipe(
        catchError(() => of(false))
      );
  }

  copyUnits(workspaceId: number,
            units: number[],
            addComments?: boolean
  ): Observable<boolean | RequestReportDto> {
    return this.http.post<RequestReportDto>(
      `${this.serverUrl}workspaces/${workspaceId}/units`, { ids: units, addComments })
      .pipe(
        catchError(() => of(false))
      );
  }

  /**
   * Turns the stream of a download into what a caller can bind to: a percentage while it runs (or
   * the bytes so far when the size is unknown), the blob when it arrives, and -1 for nothing at all.
   * An export can take minutes, so the dialog has to be able to show that something is happening.
   * A failed download is -1 as well, as a failed upload is in {@link uploadUnits} (#1994).
   */
  private static mapDownloadEvent(event: HttpEvent<Blob>): Blob | number | null {
    if (event) {
      if (event.type === HttpEventType.DownloadProgress) {
        return event.total ? Math.round(100 * (event.loaded / event.total)) : event.loaded;
      }
      if (event.type === HttpEventType.Response) {
        return event.body;
      }
      return 0;
    }
    return -1;
  }

  /**
   * The units in the format of the settings, XML or JSON. The settings go in the body for both: the
   * ids of a large selection do not fit into the request line (#2333).
   */
  downloadUnits(
    workspaceId: number, settings: UnitDownloadSettingsDto
  ): Observable<Blob | number | null> {
    return this.http.post<Blob>(
      `${this.serverUrl}workspaces/${workspaceId}/download-units`,
      settings,
      {
        headers: { Accept: 'application/zip' },
        responseType: 'blob' as 'json',
        reportProgress: true,
        observe: 'events'
      }
    ).pipe(
      map(WorkspaceBackendService.mapDownloadEvent),
      catchError(() => of(-1))
    );
  }

  getCodingBook(workspaceId: number, missingsProfile:string, contentOptions: CodeBookContentSetting,
                unitList:number[]): Observable<Blob | null> {
    if (workspaceId > 0) {
      // in the body: the ids of a large selection do not fit into the request line (#2300)
      const body: CodingBookRequestDto = { ids: unitList, contentSetting: contentOptions };
      return this.http
        .post(`${this.serverUrl}workspaces/${workspaceId}/units/coding-book`, body, {
          headers: {
            Accept: 'Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          },
          responseType: 'blob'
        })
        .pipe(
          catchError(() => of(null))
        );
    }
    return of(null);
  }

  getUnitProperties(workspaceId: number, unitId: number): Observable<UnitPropertiesDto | null> {
    if (workspaceId > 0 && unitId > 0) {
      return this.http
        .get<UnitPropertiesDto>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/properties`)
        .pipe(
          catchError(() => of(null))
        );
    }
    return of(null);
  }

  getUnitDefinition(workspaceId: number, unitId: number): Observable<UnitDefinitionDto | null> {
    if (workspaceId > 0 && unitId > 0) {
      return this.http
        .get<UnitDefinitionDto>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/definition`)
        .pipe(
          catchError(() => of(null))
        );
    }
    return of(null);
  }

  /** Whether the unit has a definition, and its format -- without the definition (#2135). */
  getUnitDefinitionSummary(workspaceId: number, unitId: number): Observable<UnitDefinitionSummaryDto | null> {
    if (workspaceId > 0 && unitId > 0) {
      return this.http
        .get<UnitDefinitionSummaryDto>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/definition-summary`)
        .pipe(
          catchError(() => of(null))
        );
    }
    return of(null);
  }

  getUnitScheme(workspaceId: number, unitId: number): Observable<UnitSchemeDto | null> {
    if (workspaceId > 0 && unitId > 0) {
      return this.http
        .get<UnitSchemeDto>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/scheme`)
        .pipe(
          catchError(() => of(null))
        );
    }
    return of(null);
  }

  setUnitProperties(workspaceId: number, unitData: UnitPropertiesDto): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitData.id}/properties`,
        unitData,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(this.reportLockRefusal(unitData.id), succeeded());
  }

  /** The unit's metadata, its profiles and items, wherever the server holds them (#2200). */
  getUnitMetadata(workspaceId: number, unitId: number): Observable<UnitMetadataValues | null> {
    if (!(workspaceId > 0 && unitId > 0)) return of(null);
    return this.http
      .get<UnitMetadataValues>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/metadata`)
      .pipe(
        catchError(() => of(null))
      );
  }

  /**
   * Saves the unit's metadata and answers them as the server stored them, the items it created with
   * their uuids; null when the save failed (#1830, #2200).
   */
  setUnitMetadata(
    workspaceId: number,
    unitId: number,
    metadata: UnitMetadataValues
  ): Observable<UnitMetadataValues | null> {
    return this.http
      .patch<UnitMetadataValues>(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/metadata`,
        metadata,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(
        this.reportLockRefusal(unitId),
        catchError(() => of(null))
      );
  }

  uploadUnits(workspaceId: number, files: FileList | null): Observable<RequestReportDto | number> {
    if (files) {
      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i]);
      }
      return this.http.post<RequestReportDto>(`${this.serverUrl}workspaces/${workspaceId}`, formData, {
        reportProgress: true,
        observe: 'events'
      }).pipe(
        map(event => {
          if (event) {
            if (event.type === HttpEventType.UploadProgress) {
              return event.total ? Math.round(100 * (event.loaded / event.total)) : event.loaded;
            }
            if (event.type === HttpEventType.Response) {
              return event.body || {
                source: 'upload-units',
                messages: [{ objectKey: '', messageKey: 'unit-upload.request-error' }]
              };
            }
            return 0;
          }
          return -1;
        }),
        // the caller ends the loading indicator on -1; a failed upload left it turning (#1994)
        catchError(() => of(-1))
      );
    }
    return of(-1);
  }

  setUnitDefinition(workspaceId: number, unitId: number, unitData: UnitDefinitionDto): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/definition`,
        unitData,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(this.reportLockRefusal(unitId), succeeded());
  }

  setUnitScheme(workspaceId: number, unitId: number, unitData: UnitSchemeDto): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/scheme`,
        unitData,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(this.reportLockRefusal(unitId), succeeded());
  }

  getReviewList(workspaceId: number): Observable <ReviewInListDto[]> {
    return this.http
      .get<ReviewInListDto[]>(`${this.serverUrl}workspaces/${workspaceId}/reviews`)
      .pipe(
        catchError(() => of([]))
      );
  }

  getReview(workspaceId: number, reviewId: number): Observable <ReviewFullDto | null> {
    return this.http
      .get<ReviewFullDto>(`${this.serverUrl}workspaces/${workspaceId}/reviews/${reviewId}`)
      .pipe(
        map(r => r),
        catchError(() => of(null))
      );
  }

  setReview(workspaceId: number, reviewId: number, reviewData: ReviewFullDto): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}workspaces/${workspaceId}/reviews/${reviewId}`, reviewData)
      .pipe(succeeded());
  }

  addReview(workspaceId: number, newReview: CreateReviewDto): Observable<number | null> {
    return this.http
      .post<number>(`${this.serverUrl}workspaces/${workspaceId}/reviews`, newReview)
      .pipe(
        map(returnId => Number(returnId)),
        catchError(() => of(null))
      );
  }

  deleteReview(workspaceId: number, review: number): Observable<boolean> {
    return this.http
      .delete(`${this.serverUrl}workspaces/${workspaceId}/reviews/${review}`)
      .pipe(succeeded());
  }

  /**
   * Where a module of this workspace finds the resource packages (#1358): `<package name>/<path>`
   * appended, the package that serves the name in the workspace's group.
   */
  getDirectDownloadLink(workspaceId: number): string {
    return `${this.serverUrl}workspaces/${workspaceId}/packages/`;
  }

  /**
   * The package names units of the workspace can give and find served, for the preview's check of
   * what a unit needs (#1602, #1358). Null when they could not be read: unknown is not missing, and
   * the preview then warns about nothing.
   */
  getResourcePackageNames(workspaceId: number): Observable<string[] | null> {
    return this.http
      .get<string[]>(`${this.serverUrl}workspaces/${workspaceId}/resource-packages`)
      .pipe(catchError(() => of(null)));
  }

  /** The package names served in a workspace, each with the package serving it and its size -- null on an error. */
  getResourcePackageSizes(workspaceId: number): Observable<ResourcePackageSizeDto[] | null> {
    return this.http
      .get<ResourcePackageSizeDto[]>(`${this.serverUrl}workspaces/${workspaceId}/resource-packages/sizes`)
      .pipe(catchError(() => of(null)));
  }

  getUnitGroups(workspaceId: number): Observable <string[]> {
    return this.http
      .get<string[]>(`${this.serverUrl}workspaces/${workspaceId}/groups`)
      .pipe(
        catchError(() => of([]))
      );
  }

  addUnitGroup(workspaceId: number, newGroup: string): Observable <boolean> {
    return this.http
      .patch(`${this.serverUrl}workspaces/${workspaceId}/group-name`, {
        groupName: newGroup
      })
      .pipe(succeeded());
  }

  deleteUnitGroup(workspaceId: number, group: string): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspaces/${workspaceId}/group-name`,
        { groupName: group, operation: 'remove' })
      .pipe(succeeded());
  }

  renameUnitGroup(workspaceId: number, oldGroupName: string, newGroupName: string): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspaces/${workspaceId}/group-name`,
        { groupName: oldGroupName, newGroupName: newGroupName, operation: 'rename' })
      .pipe(succeeded());
  }

  /** Puts the units into the group; the report names those another session is editing, which keep theirs (#2384). */
  setGroupUnits(workspaceId: number, groupName: string, units: number[]): Observable<RequestReportDto | false> {
    return this.http
      .patch<RequestReportDto>(
        `${this.serverUrl}workspaces/${workspaceId}/units/group-name`,
        { name: groupName, ids: units })
      .pipe(catchError(() => of(false as const)));
  }

  getCodingReport(workspaceId: number): Observable<CodingReportDto[]> {
    return this.http
      .get<CodingReportDto[]>(`${this.serverUrl}workspaces/${workspaceId}/units/scheme`);
  }

  getUnitItems(workspaceId: number, unitId: number): Observable <UnitItemDto[]> {
    // Asked for without a unit selected, e.g. once the last unit of a workspace is gone. The API
    // answers unit 0 with a 404 (#1775), which the interceptor would show as an error.
    if (!(workspaceId > 0 && unitId > 0)) return of([]);
    const queryParams = new HttpParams().set('withoutMetadata', true);
    return this.http
      .get<UnitItemDto[]>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/items`, { params: queryParams })
      .pipe(
        catchError(() => of([]))
      );
  }

  // --- Unit Rich Notes ---
  getUnitRichNotes(workspaceId: number, unitId: number): Observable<UnitRichNotesDto | null> {
    // Without a unit there are no notes -- an empty list, not null, so the view drops those of the
    // unit shown before (see getUnitItems).
    if (!(workspaceId > 0 && unitId > 0)) return of({ tags: [], notes: [] });
    return this.http
      .get<UnitRichNotesDto>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/rich-notes`)
      .pipe(
        catchError(() => of(null))
      );
  }

  /**
   * Whether the unit has rich notes, counted by the server rather than read: they may embed images.
   * undefined when the server does not answer (#2135).
   */
  hasUnitRichNotes(workspaceId: number, unitId: number): Observable<boolean | undefined> {
    return this.http
      .get<number>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/rich-notes/count`)
      .pipe(
        map(count => count > 0),
        catchError(() => of(undefined))
      );
  }

  addUnitRichNote(workspaceId: number, unitId: number, newNote: CreateUnitRichNoteDto): Observable<number | null> {
    return this.http
      .post<number>(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/rich-notes`,
        newNote,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(
        this.reportLockRefusal(unitId),
        map(returnId => Number(returnId)),
        catchError(() => of(null))
      );
  }

  patchUnitRichNote(
    workspaceId: number, unitId: number, noteId: number, noteData: UpdateUnitRichNoteDto
  ): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/rich-notes/${noteId}`,
        noteData,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(this.reportLockRefusal(unitId), succeeded());
  }

  patchUnitRichNoteItems(
    workspaceId: number, unitId: number, noteId: number, itemsData: UpdateUnitRichNoteUnitItemsDto
  ): Observable<boolean> {
    return this.http
      .patch(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/rich-notes/${noteId}/items`,
        itemsData,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(this.reportLockRefusal(unitId), succeeded());
  }

  deleteUnitRichNote(workspaceId: number, unitId: number, noteId: number): Observable<boolean> {
    return this.http
      .delete(
        `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/rich-notes/${noteId}`,
        WorkspaceBackendService.unitChangeOptions()
      )
      .pipe(this.reportLockRefusal(unitId), succeeded());
  }

  getUnitRichNoteTags(workspaceGroupId?: number): Observable<UnitRichNoteTagDto[]> {
    let params = new HttpParams();
    if (workspaceGroupId) {
      params = params.set('workspaceGroupId', workspaceGroupId.toString());
    }
    return this.http
      .get<UnitRichNoteTagDto[]>(`${this.serverUrl}settings/unit-rich-note-tags`, { params })
      .pipe(
        catchError(() => of([]))
      );
  }

  /**
   * The locks of the workspace's units that count (#87), or null when the request failed. Asked for whenever
   * a unit is opened, so it runs in the background: it must not keep the session active.
   */
  getUnitLocks(workspaceId: number): Observable<UnitLockDto[] | null> {
    return this.http
      .get<UnitLockDto[]>(`${this.serverUrl}workspaces/${workspaceId}/units/locks`, {
        context: backgroundRequestContext()
      })
      .pipe(
        catchError(() => of(null))
      );
  }

  /** Asks for the edit lock of the unit. A refusal (423) names the holder and is shown by the caller. */
  lockUnit(workspaceId: number, unitId: number): Observable<UnitLockAnswer> {
    return this.http
      .post<UnitLockDto>(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/lock`, {}, {
        context: new HttpContext().set(ERRORS_SHOWN_BY_CALLER, [HttpStatusCode.Locked])
      })
      .pipe(
        map(lock => ({ granted: true, lock })),
        catchError((error: HttpErrorResponse) => {
          const holder = WorkspaceBackendService.holderOf(error);
          return of(error.status === HttpStatusCode.Locked && holder ? { granted: false, lock: holder } : null);
        })
      );
  }

  /**
   * Gives back the edit lock of the unit. A unit deleted or moved away while it was edited has no lock
   * here any more: its 404 counts as given back and is shown to no one.
   */
  unlockUnit(workspaceId: number, unitId: number): Observable<boolean> {
    return this.http
      .delete(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/lock`, {
        context: new HttpContext().set(ERRORS_SHOWN_BY_CALLER, [HttpStatusCode.NotFound])
      })
      .pipe(
        map(() => true),
        catchError((error: HttpErrorResponse) => of(error.status === HttpStatusCode.NotFound))
      );
  }

  /** A change of a unit: its refusal for the unit's edit lock is reported by {@link reportLockRefusal}. */
  private static unitChangeOptions(): { context: HttpContext } {
    return { context: new HttpContext().set(ERRORS_SHOWN_BY_CALLER, [HttpStatusCode.Locked]) };
  }

  /**
   * Passes a refusal for the unit's edit lock (423) on to {@link lockRefusals$}. The error goes on as it
   * is: the caller answers it as it answers any failure.
   */
  private reportLockRefusal<T>(unitId: number): MonoTypeOperatorFunction<T> {
    return tap({
      error: (error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== HttpStatusCode.Locked) return;
        this.lockRefusalsSubject.next({ unitId, lock: WorkspaceBackendService.holderOf(error) });
      }
    });
  }

  /**
   * The lock of the session that holds the unit, as a refusal for the lock (423) names it; the answer
   * carries only the unit's id when no session holds it.
   */
  private static holderOf(error: HttpErrorResponse): UnitLockDto | undefined {
    const lock = (error.error as { custom?: Partial<UnitLockDto> } | null)?.custom;
    return lock?.acquiredAt ? lock as UnitLockDto : undefined;
  }
}
