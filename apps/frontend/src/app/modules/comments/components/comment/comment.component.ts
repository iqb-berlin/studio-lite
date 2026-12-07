import {
  Component, EventEmitter, Input, OnInit, Output
} from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { MatTooltip } from '@angular/material/tooltip';
import { MatIconButton } from '@angular/material/button';
import { MatBadgeModule } from '@angular/material/badge';
import { MatMenuModule } from '@angular/material/menu';
import { UnitItemDto } from '@studio-lite-lib/api-dto';
import { ActiveComment, ActiveCommentType } from '../../models/active-comment.interface';
import { Comment } from '../../models/comment.interface';
import { IsReplyingPipe } from '../../pipes/is-replying.pipe';
import { IsEditingPipe } from '../../pipes/is-editing.pipe';
import { SafeResourceHTMLPipe } from '../../../../pipes/safe-resource-html.pipe';
import { ScrollCommentIntoViewDirective } from '../../directives/scroll-comment-into-view.directive';
import { WrappedIconComponent } from '../../../../components/wrapped-icon/wrapped-icon.component';
import { ScrollEditorIntoViewDirective } from '../../directives/scroll-editor-into-view.directive';
import { CommentEditorComponent } from '../comment-editor/comment-editor.component';
import { CommentBadgeComponent } from '../comment-badge/comment-badge.component';
import { FullTimestampPipe } from '../../pipes/full-timestamp.pipe';
import { ItemBadgeComponent } from '../item-badge/item-badge.component';
import { MapItemUuidsIdsPipe } from '../../pipes/map-item-uuids-ids.pipe';
import { SortAscendingPipe } from '../../pipes/sort-ascending.pipe';

/**
 * One comment with its replies. It decides nothing itself: what a click means -- delete, reply,
 * vote, hide -- is passed up to {@link CommentsComponent}, which owns the discussion and the calls.
 *
 * Replies are the same component again, one level down, which is what makes the thread a tree.
 */
@Component({
  selector: 'studio-lite-comment',
  templateUrl: './comment.component.html',
  styleUrls: ['./comment.component.scss'],

  imports: [
    CommentBadgeComponent, CommentEditorComponent, ScrollEditorIntoViewDirective, MatIconButton, MatTooltip,
    WrappedIconComponent, ScrollCommentIntoViewDirective, TranslateModule, SafeResourceHTMLPipe, IsEditingPipe,
    IsReplyingPipe, FullTimestampPipe, ItemBadgeComponent, MapItemUuidsIdsPipe, SortAscendingPipe, MatBadgeModule,
    MatMenuModule
  ]
})
export class CommentComponent implements OnInit {
  @Input() comment!: Comment;
  @Input() activeComment!: ActiveComment | null;
  @Input() replies!: Comment[];
  @Input() userId!: number;
  @Input() unitItems!: UnitItemDto[];
  @Input() parentId!: number | null;
  @Input() latestCommentId!: Subject<number>;
  @Input() adminMode = false;
  @Input() showHiddenComments!: BehaviorSubject<boolean>;
  /** Whether a reply can be written but not sent: a reply carries the author's name, and it is missing (#1797) */
  @Input() replyDisabled = false;
  /** Whether the items of a comment are kept as they are: another session edits the unit (#2387). */
  @Input() itemsDisabled = false;
  // A reply links to no item while the items are kept: linking it to those of the comment is a change.
  readonly noItems: string[] = [];

  @Output() setActiveComment = new EventEmitter<ActiveComment | null>();
  @Output() deleteComment = new EventEmitter<{ commentId: number; numberOfReplies: number }>();
  @Output() addComment = new EventEmitter<{ text: string; parentId: number | null, items: string[] }>();
  @Output() updateComment = new EventEmitter<{ text: string; commentId: number, items: string[] }>();
  @Output() toggleVisibility = new EventEmitter<Comment>();
  @Output() voteComment = new EventEmitter<{ commentId: number; vote: 'up' | 'down' | null }>();
  @Output() showVoters = new EventEmitter<number>();

  ownComment: boolean = false;
  // A vote belongs to a user account; a review opened through its link and password has none
  // and reaches the comments as user 0 (#1730).
  canVote: boolean = false;
  // Hiding a comment hides it from everyone who reads the discussion; a review opened through its
  // link and password may not decide that about the comments of others (#1784).
  canHide: boolean = false;
  activeCommentType = ActiveCommentType;
  replyId: number | null = null;

  ngOnInit(): void {
    this.ownComment = this.userId > 0 && this.userId === this.comment.userId;
    this.canVote = this.userId > 0;
    this.canHide = this.userId > 0;
    this.replyId = this.parentId ? this.parentId : this.comment.id;
  }

  onVote(direction: 'up' | 'down'): void {
    const newVote = this.comment.userVote === direction ? null : direction;
    this.voteComment.emit({ commentId: this.comment.id, vote: newVote });
  }
}
