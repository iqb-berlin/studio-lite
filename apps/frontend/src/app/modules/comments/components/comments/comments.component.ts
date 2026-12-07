import {
  Component, EventEmitter, Input, OnDestroy, OnInit, Output
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import {
  switchMap, Subject, takeUntil, of, Observable, tap
} from 'rxjs';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { UnitItemDto } from '@studio-lite-lib/api-dto';
import { FormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BackendService } from '../../services/backend.service';
import { ActiveComment } from '../../models/active-comment.interface';
import { DeleteDialogComponent } from '../../../../components/delete-dialog/delete-dialog.component';
import { Comment } from '../../models/comment.interface';
import { CommentEditorComponent } from '../comment-editor/comment-editor.component';
import { ScrollCommentIntoViewDirective } from '../../directives/scroll-comment-into-view.directive';
import { CommentComponent } from '../comment/comment.component';
import { FilteredCommentsPipe } from '../../pipes/filtered-comments.pipe';
import { FilteredRootCommentsPipe } from '../../pipes/filtered-root-comments.pipe';
import { RootCommentsWithRepliesPipe } from '../../pipes/root-comments-with-replies.pipe';
import { CommentFilterComponent } from '../comment-filter/comment-filter.component';
import { HiddenCommentsCountPipe } from '../../pipes/hidden-comments-count.pipe';
import { CommentService } from '../../services/comment.service';
import { VoterOverviewComponent } from '../voter-overview/voter-overview.component';

/**
 * The discussion on a unit: the threads, the filters over them, and the editor for a new comment.
 *
 * Used in both places comments are written -- a workspace and a review -- and told which by the
 * review id it is given. It brings its own service instances, so two of these side by side keep
 * their own state.
 */
@Component({
  selector: 'studio-lite-comments',
  templateUrl: './comments.component.html',
  styleUrls: ['./comments.component.scss'],

  imports: [
    MatProgressSpinner, CommentComponent, ScrollCommentIntoViewDirective, CommentEditorComponent, TranslateModule,
    FilteredCommentsPipe, FormsModule, FilteredRootCommentsPipe, RootCommentsWithRepliesPipe, CommentFilterComponent,
    HiddenCommentsCountPipe
  ],
  providers: [CommentService, BackendService]
})
export class CommentsComponent implements OnInit, OnDestroy {
  @Input() userId!: number;
  @Input() userName!: string;
  @Input() unitId!: number;
  @Input() workspaceId!: number;
  @Input() unitItems!: UnitItemDto[];
  @Input() reviewId = 0;
  @Input() newCommentOnly = false;
  @Input() adminMode = false;
  /** Whether the items of the comments are kept as they are: another session edits the unit (#2387). */
  @Input() itemsDisabled = false;
  /** Whether the editor for a new comment takes the focus when it appears (see CommentEditorComponent.autoFocus) */
  @Input() focusEditor = true;
  @Output() onCommentsUpdated = new EventEmitter<void>();

  comments: Comment[] = [];
  activeComment: ActiveComment | null = null;
  latestCommentId: Subject<number> = new Subject();
  isCommentProcessing: boolean = false;
  filteredItems: string[] = [];
  voteFilters: string[] = [];

  private latestComment!: Comment;
  private ngUnsubscribe = new Subject<void>();

  constructor(
    private translateService: TranslateService,
    private backendService: BackendService,
    public dialog: MatDialog,
    private snackBar: MatSnackBar,
    public commentService: CommentService
  ) {
    this.latestCommentId.subscribe(() => this.onCommentsUpdated.emit());
  }

  ngOnInit(): void {
    this.getUpdatedComments()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => {
        setTimeout(() => {
          this.setLatestCommentId();
        });
      });
  }

  updateCommentVisibility(commentId: number, hidden: boolean): void {
    const updateComment = { hidden: hidden, userId: this.userId };
    this.backendService
      .updateCommentVisibility(commentId, updateComment, this.workspaceId, this.unitId, this.reviewId)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        tap(result => {
          if (!result) {
            this.snackBar.open(
              this.translateService.instant('comment.visibility-not-updated'),
              this.translateService.instant('error'),
              { duration: 3000 }
            );
          } else {
            this.snackBar.open(
              this.translateService.instant('comment.visibility-updated'),
              '',
              { duration: 1000 }
            );
          }
        }),
        switchMap(() => this.getUpdatedComments())
      )
      .subscribe(() => {});
  }

  updateComment({ text, commentId, items }: { text: string; commentId: number; items: string[] }): void {
    this.isCommentProcessing = true;
    if (!this.newCommentOnly) {
      const updateComment = { body: text, userId: this.userId };

      this.backendService
        .updateComment(commentId, updateComment, this.workspaceId, this.unitId, this.reviewId)
        .pipe(
          takeUntil(this.ngUnsubscribe),
          switchMap(result => {
            if (!result) {
              this.snackBar.open(
                this.translateService.instant('comment.not-updated'),
                this.translateService.instant('error'),
                { duration: 3000 }
              );
              return of(null);
            }
            this.snackBar.open(
              this.translateService.instant('comment.updated'),
              '',
              { duration: 1000 }
            );
            return this.backendService
              .updateCommentItemConnections(
                { userId: this.userId, unitItemUuids: items },
                this.workspaceId,
                this.unitId,
                this.reviewId,
                commentId
              );
          }),
          tap(result => {
            this.reportItems(result);
            this.setActiveComment(null);
          }),
          switchMap(() => this.getUpdatedComments())
        )
        .subscribe(() => {
          this.setLatestCommentId();
          this.isCommentProcessing = false;
        });
    }
  }

  /**
   * Says what became of the comment's items (#2384): which were deleted while it was written, so that it is saved
   * without them, or that none were assigned, since another session is editing the unit.
   */
  private reportItems(result: string[] | 'locked' | false | null): void {
    if (result === 'locked') {
      this.snackBar.open(this.translateService.instant('comment.items-locked'), '', { duration: 5000 });
      return;
    }
    if (!Array.isArray(result) || !result.length) return;
    const items = result
      .map(uuid => this.unitItems?.find(item => item.uuid === uuid)?.id || uuid)
      .join(', ');
    this.snackBar.open(this.translateService.instant('comment.items-missing', { items }), '', { duration: 5000 });
  }

  deleteComment({ commentId, numberOfReplies }: { commentId: number; numberOfReplies: number; }): void {
    this.openDeleteDialog(commentId, numberOfReplies > 0);
  }

  private openDeleteDialog(commentId: number, withReplies: boolean): void {
    this.dialog
      .open(DeleteDialogComponent, {
        width: '400px',
        data: {
          title: this.translateService.instant(
            withReplies ? 'comments.comments-delete-title' : 'comments.comment-delete-title'
          ),
          content: this.translateService.instant(
            withReplies ? 'comments.comments-delete-question' : 'comments.comment-delete-question')
        }
      })
      .afterClosed()
      .pipe(
        takeUntil(this.ngUnsubscribe),
        switchMap(result => {
          if (result) {
            this.isCommentProcessing = true;
            return this.backendService
              .deleteComment(commentId, this.workspaceId, this.unitId, this.reviewId);
          }
          return of(null);
        }),
        switchMap(() => this.getUpdatedComments())
      ).subscribe(() => {
        this.setLatestCommentId();
        this.isCommentProcessing = false;
      });
  }

  setActiveComment(activeComment: ActiveComment | null): void {
    this.activeComment = activeComment;
  }

  private setLatestCommentId(): void {
    if (this.latestComment) {
      this.latestCommentId.next(this.latestComment.id);
    }
  }

  addComment({ text, parentId, items }: { text: string; parentId: number | null; items: string[]; }): void {
    this.isCommentProcessing = true;
    const comment = {
      body: text,
      userName: this.userName,
      userId: this.userId,
      parentId: parentId,
      unitId: this.unitId
    };

    this.backendService
      .createComment(comment, this.workspaceId, this.unitId, this.reviewId)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        switchMap(commentId => {
          if (!commentId) {
            this.snackBar.open(
              this.translateService.instant('comment.not-sent'),
              this.translateService.instant('error'),
              { duration: 3000 }
            );
            return of(null);
          }
          this.snackBar.open(
            this.translateService.instant('comment.sent'),
            '',
            { duration: 1000 });
          return this.backendService
            .updateCommentItemConnections(
              { userId: this.userId, unitItemUuids: items },
              this.workspaceId,
              this.unitId,
              this.reviewId,
              commentId
            );
        }),
        tap(result => {
          this.reportItems(result);
          this.setActiveComment(null);
          if (this.newCommentOnly) {
            this.onCommentsUpdated.emit();
          }
        }),
        switchMap(() => this.getUpdatedComments())
      )
      .subscribe(() => {
        this.setLatestCommentId();
        this.isCommentProcessing = false;
      });
  }

  private setComments(comments: Comment[]): void {
    this.comments = comments;
  }

  private getUpdatedComments(): Observable<boolean> {
    if (this.newCommentOnly) return of(true);
    return this.backendService.getComments(this.workspaceId, this.unitId, this.reviewId)
      .pipe(
        switchMap(comments => {
          this.setComments(comments);
          if (this.comments.length) {
            this.latestComment = this.comments
              .reduce((previousComment, currentComment) => (
                previousComment.changedAt > currentComment.changedAt ? previousComment : currentComment));
            if (this.reviewId <= 0) {
              const updateUnitUser = {
                lastSeenCommentChangedAt: this.latestComment.changedAt,
                userId: this.userId
              };
              return this.backendService.updateComments(updateUnitUser, this.workspaceId, this.unitId);
            }
            return of(true);
          }
          return of(false);
        })
      );
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  toggleVisibility(comment : Comment): void {
    this.updateCommentVisibility(comment.id, !comment.hidden);
  }

  onVoteComment({ commentId, vote }: { commentId: number; vote: 'up' | 'down' | null }): void {
    this.backendService
      .toggleVote(this.workspaceId, this.unitId, this.reviewId, commentId, vote)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        switchMap(() => this.getUpdatedComments())
      )
      .subscribe();
  }

  onShowVoters(commentId: number): void {
    this.backendService
      .getCommentVoters(this.workspaceId, this.unitId, this.reviewId, commentId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(voters => {
        this.dialog.open(VoterOverviewComponent, {
          width: '450px',
          data: { voters }
        });
      });
  }
}
