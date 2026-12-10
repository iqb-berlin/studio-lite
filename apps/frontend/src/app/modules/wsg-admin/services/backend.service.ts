import { Injectable, Inject } from '@angular/core';
import {
  HttpClient, HttpContext, HttpErrorResponse, HttpParams, HttpStatusCode
} from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import {
  UserFullDto,
  UserInListDto,
  UsersWorkspaceInListDto,
  UserWorkspaceAccessDto,
  WorkspaceGroupFullDto,
  WorkspaceUserInListDto,
  UnitInViewDto,
  UnitItemInViewDto,
  UnitLockDto,
  WorkspaceReportDto
} from '@studio-lite-lib/api-dto';
import { succeeded } from '../../../utils/succeeded.utils';
import { backgroundRequestContext, ERRORS_SHOWN_BY_CALLER } from '../../../interceptors/request-classification';

/** How taking a unit from whoever edits it ended: `changed` when the lock shown is gone (#2416). */
export type UnitLockRevocation = 'revoked' | 'changed' | 'failed';

/**
 * Every call the group administration makes: the workspaces of a group, who works in them and at
 * which level, and the units and items across the group.
 *
 * The group admin's counterpart to the administrator's backend service of the same name.
 */
@Injectable({
  providedIn: 'root'
})
export class BackendService {
  constructor(
    @Inject('SERVER_URL') private readonly serverUrl: string,
    private http: HttpClient
  ) {}

  getUsers(): Observable<UserInListDto[]> {
    return this.http
      .get<UserInListDto[]>(`${this.serverUrl}users`)
      .pipe(
        catchError(() => of([]))
      );
  }

  getAllUnitsForGroup(groupId: number): Observable<UnitInViewDto[] | boolean> {
    return this.http.get<UnitInViewDto[]>(`${this.serverUrl}workspace-groups/${groupId}/units`)
      .pipe(
        catchError(() => of(false))
      );
  }

  getAllUnitItemsForGroup(groupId: number): Observable<UnitItemInViewDto[] | boolean> {
    return this.http.get<UnitItemInViewDto[]>(`${this.serverUrl}workspace-groups/${groupId}/unit-items`)
      .pipe(
        catchError(() => of(false))
      );
  }

  /**
   * The units of the group that someone edits, with who and since when (#2416), or null when the request failed.
   * Asked for every minute while the table is open (#2448), so it runs in the background: it must not keep the
   * session active.
   */
  getUnitLocksForGroup(groupId: number): Observable<UnitLockDto[] | null> {
    return this.http.get<UnitLockDto[]>(`${this.serverUrl}workspace-groups/${groupId}/unit-locks`, {
      context: backgroundRequestContext()
    })
      .pipe(
        catchError(() => of(null))
      );
  }

  /**
   * Takes the unit from whoever edits it (#2416): only the lock taken at `acquiredAt`, the one the table shows.
   * Given back or taken by another session since, it is gone, and the 409 for it is the caller's to show.
   */
  revokeUnitLock(groupId: number, unitId: number, acquiredAt: Date): Observable<UnitLockRevocation> {
    return this.http
      .delete(`${this.serverUrl}workspace-groups/${groupId}/unit-locks/${unitId}`, {
        params: new HttpParams().set('acquiredAt', new Date(acquiredAt).toISOString()),
        context: new HttpContext().set(ERRORS_SHOWN_BY_CALLER, [HttpStatusCode.Conflict])
      })
      .pipe(
        map((): UnitLockRevocation => 'revoked'),
        catchError((error: HttpErrorResponse) => of<UnitLockRevocation>(
          error.status === HttpStatusCode.Conflict ? 'changed' : 'failed'
        ))
      );
  }

  deleteWorkspaceUnit(workspaceId: number, unitId: number): Observable<boolean> {
    return this.http
      .delete(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}`)
      .pipe(succeeded());
  }

  deleteUnitItem(workspaceId: number, unitId: number, uuid: string): Observable<boolean> {
    return this.http
      .delete(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/items/${uuid}`)
      .pipe(succeeded());
  }

  getUsersFull(): Observable<UserFullDto[]> {
    let queryParams = new HttpParams();
    queryParams = queryParams.append('full', true);
    return this.http
      .get<UserFullDto[]>(`${this.serverUrl}users`, { params: queryParams })
      .pipe(
        catchError(() => of([]))
      );
  }

  // A failure is answered with null, not with an empty list: saving a role onto that list would
  // remove the user from every other workspace of the group (#2074).
  getWorkspacesByUser(workspaceGroupId: number, userId: number): Observable<UsersWorkspaceInListDto[] | null> {
    return this.http
      .get<UsersWorkspaceInListDto[]>(
        `${this.serverUrl}workspace-groups/${workspaceGroupId}/users/${userId}/workspaces`
      )
      .pipe(
        catchError(() => of(null))
      );
  }

  setWorkspacesByUser(
    workspaceGroupId: number,
    userId: number,
    accessTo: UserWorkspaceAccessDto[]): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}workspace-groups/${workspaceGroupId}/users/${userId}/workspaces`, accessTo)
      .pipe(succeeded());
  }

  getWorkspaces(workspaceGroupId: number): Observable<UsersWorkspaceInListDto[]> {
    return this.http
      .get<UsersWorkspaceInListDto[]>(`${this.serverUrl}workspace-groups/${workspaceGroupId}/workspaces`)
      .pipe(
        catchError(() => of([]))
      );
  }

  addWorkspace(workspaceGroupId: number, name: string): Observable<boolean> {
    return this.http
      .post<boolean>(`${this.serverUrl}workspace-groups/${workspaceGroupId}/workspaces`, { name })
      .pipe(succeeded());
  }

  renameWorkspace(workspaceId: number, newName: string): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}workspaces/${workspaceId}/name`, { name: newName })
      .pipe(succeeded());
  }

  selectWorkspaceDropBox(workspaceId: number, dropBoxId: number): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}workspaces/${workspaceId}/drop-box`, { dropBoxId })
      .pipe(succeeded());
  }

  deleteWorkspaces(workspaces: number[]): Observable<boolean> {
    let queryParams = new HttpParams();
    workspaces.forEach(id => { queryParams = queryParams.append('id', id); });
    return this.http
      .delete(`${this.serverUrl}workspaces`, { params: queryParams })
      .pipe(succeeded());
  }

  moveWorkspaces(workspaceGroupId: number, workspaces: number[]): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}workspaces/group-id`, { targetId: workspaceGroupId, ids: workspaces })
      .pipe(succeeded());
  }

  // *******************************************************************
  // A failure is answered with null, not with an empty list: saving a role onto that list would
  // remove everyone else from the workspace (#2074).
  getUsersByWorkspace(workspaceId: number): Observable<WorkspaceUserInListDto[] | null> {
    return this.http
      .get<WorkspaceUserInListDto[]>(`${this.serverUrl}workspaces/${workspaceId}/access`)
      .pipe(
        catchError(() => of(null))
      );
  }

  setUsersByWorkspace(workspaceId: number, accessTo: UserWorkspaceAccessDto[]): Observable<boolean> {
    return this.http
      .patch(`${this.serverUrl}workspaces/${workspaceId}/access`, accessTo)
      .pipe(succeeded());
  }

  getWorkspaceGroupData(workspaceGroupId: number): Observable<WorkspaceGroupFullDto | null> {
    return this.http
      .get<WorkspaceGroupFullDto>(
        `${this.serverUrl}workspace-groups/${workspaceGroupId}`
      )
      .pipe(
        catchError(() => of(null))
      );
  }

  // A failure is answered with null: passed on as an error, it never reached the handler that takes
  // the spinner down (#2106).
  getWorkspaceReport(workspaceGroupId: number): Observable<WorkspaceReportDto[] | null> {
    return this.http.get<WorkspaceReportDto[]>(`${this.serverUrl}workspace-groups/${workspaceGroupId}/report`).pipe(
      catchError(() => of(null))
    );
  }
}
