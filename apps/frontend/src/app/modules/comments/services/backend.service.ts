import { Inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import {
  HttpClient, HttpContext, HttpErrorResponse, HttpStatusCode
} from '@angular/common/http';
import { catchError, map } from 'rxjs/operators';
import { UpdateUnitCommentUnitItemsDto, UpdateUnitUserDto, UnitCommentVoterDto } from '@studio-lite-lib/api-dto';
import { Comment } from '../models/comment.interface';
import { succeeded } from '../../../utils/succeeded.utils';
import { ERRORS_SHOWN_BY_CALLER } from '../../../interceptors/request-classification';

/**
 * The comment calls, for both places comments are written: a workspace and a review. Which of the
 * two a call goes to follows from the review id -- zero means the workspace -- so the components of
 * the comment module can be used in either without knowing where they are.
 */
@Injectable()
export class BackendService {
  constructor(
    @Inject('SERVER_URL') private readonly serverUrl: string,
    private httpClient: HttpClient
  ) {}

  getComments(workspaceId: number, unitId: number, reviewId: number): Observable<Comment[]> {
    return this.httpClient
      .get<Comment[]>(this.commentsUrl(workspaceId, unitId, reviewId))
      .pipe(
        catchError(() => of([])),
        map(comments => comments)
      );
  }

  /**
   * Whether a unit of a workspace has comments, counted by the server rather than read: they may
   * embed images. undefined when the server does not answer, which {@link getComments} would report
   * as no comments at all (#2135).
   */
  hasComments(workspaceId: number, unitId: number): Observable<boolean | undefined> {
    return this.httpClient
      .get<number>(`${this.commentsUrl(workspaceId, unitId, 0)}/count`)
      .pipe(
        map(count => count > 0),
        catchError(() => of(undefined))
      );
  }

  updateComments(updateUnitUser: UpdateUnitUserDto, workspaceId: number, unitId: number): Observable<boolean> {
    return this.httpClient
      .patch(`${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments`, updateUnitUser)
      .pipe(succeeded());
  }

  createComment(
    comment: Partial<Comment>, workspaceId: number, unitId: number, reviewId: number
  ): Observable<number | null> {
    const url = reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments`;
    return this.httpClient
      .post<number>(url, comment)
      .pipe(
        catchError(() => of(null)),
        map(returnId => (returnId === null ? null : Number(returnId)))
      );
  }

  updateComment(
    id: number, body: Partial<Comment>, workspaceId: number, unitId: number, reviewId: number
  ): Observable<boolean> {
    const url = reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments/${id}` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments/${id}`;
    return this.httpClient
      .patch(url, body)
      .pipe(succeeded());
  }

  updateCommentVisibility(
    id: number, body: Partial<Comment>, workspaceId: number, unitId: number, reviewId: number
  ): Observable<boolean> {
    const url = reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments/${id}/hidden` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments/${id}/hidden`;
    return this.httpClient
      .patch(url, body)
      .pipe(succeeded());
  }

  deleteComment(id: number, workspaceId: number, unitId: number, reviewId: number): Observable<boolean> {
    const url = reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments/${id}` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments/${id}`;
    return this.httpClient
      .delete(url)
      .pipe(succeeded());
  }

  /**
   * Points the comment at the items. Answers the uuids of those the unit no longer has (#2384), `'locked'` when
   * another session is editing the unit and the items stay as they were (#87), and false on any other error.
   */
  updateCommentItemConnections(
    comment: UpdateUnitCommentUnitItemsDto, workspaceId: number, unitId: number, reviewId: number, commentId: number
  ): Observable<string[] | 'locked' | false> {
    const url = reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments/${commentId}/items` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments/${commentId}/items`;
    return this.httpClient
      .patch<string[] | null>(url, comment, {
        context: new HttpContext().set(ERRORS_SHOWN_BY_CALLER, [HttpStatusCode.Locked])
      })
      .pipe(
        map(missing => missing ?? []),
        catchError((error: HttpErrorResponse) => of(
          error.status === HttpStatusCode.Locked ? 'locked' as const : false as const
        ))
      );
  }

  toggleVote(
    workspaceId: number, unitId: number, reviewId: number, commentId: number, vote: 'up' | 'down' | null
  ): Observable<boolean> {
    const url = reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments/${commentId}/vote` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments/${commentId}/vote`;
    return this.httpClient
      .post(url, { vote })
      .pipe(succeeded());
  }

  getCommentVoters(
    workspaceId: number, unitId: number, reviewId: number, commentId: number
  ): Observable<UnitCommentVoterDto[]> {
    const url = reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments/${commentId}/votes` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments/${commentId}/votes`;
    return this.httpClient
      .get<UnitCommentVoterDto[]>(url)
      .pipe(
        catchError(() => of([]))
      );
  }

  private commentsUrl(workspaceId: number, unitId: number, reviewId: number): string {
    return reviewId > 0 ?
      `${this.serverUrl}reviews/${reviewId}/units/${unitId}/comments` :
      `${this.serverUrl}workspaces/${workspaceId}/units/${unitId}/comments`;
  }
}
