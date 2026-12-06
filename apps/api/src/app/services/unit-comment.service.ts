import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository, In, IsNull
} from 'typeorm';
import {
  UnitCommentDto, CreateUnitCommentDto, UpdateUnitCommentDto, UpdateUnitCommentVisibilityDto,
  UnitCommentVoterDto
} from '@studio-lite-lib/api-dto';
import { byText } from '@studio-lite/shared-code';
import UnitComment from '../entities/unit-comment.entity';
import UnitCommentVote from '../entities/unit-comment-vote.entity';
import { UnitCommentNotFoundException } from '../exceptions/unit-comment-not-found.exception';
import { ItemCommentService } from './item-comment.service';
import { ItemUuidLookup } from '../interfaces/item-uuid-lookup.interface';
import { unitIdOf } from '../utils/unit-ids';
import { eachWithLimit } from '../utils/each-with-limit';

/**
 * The comments on units: the discussion tree, hiding a comment, votes, and the copy that goes along
 * when a unit is copied.
 *
 * Copying is the part with a catch: a copied comment has to point at the ITEMS of the new unit, so
 * the copy is handed a lookup from old to new item uuid ({@link ItemUuidLookup}) and rewrites its
 * connections with it.
 */
@Injectable()
export class UnitCommentService {
  private readonly logger = new Logger(UnitCommentService.name);

  constructor(
    @InjectRepository(UnitComment)
    private unitCommentsRepository: Repository<UnitComment>,
    @InjectRepository(UnitCommentVote)
    private unitCommentVoteRepository: Repository<UnitCommentVote>,
    private itemCommentService: ItemCommentService
  ) {}

  async findOnesComments(unitId: number, userId?: number): Promise<UnitCommentDto[]> {
    this.logger.log(`Returning comments for unit with id: ${unitId}`);
    const comments = await this.unitCommentsRepository
      .find({
        where: { unitId: unitId },
        order: { createdAt: 'ASC' }
      });

    const votes = await this.unitCommentVoteRepository.find({
      where: comments.length > 0 ? { commentId: In(comments.map(c => c.id)) } : { commentId: -1 }
    });

    return Promise.all(comments.map(async comment => {
      const commentVotes = votes.filter(v => v.commentId === comment.id);
      return {
        ...comment,
        upVotes: commentVotes.filter(v => v.vote === 'up').length,
        downVotes: commentVotes.filter(v => v.vote === 'down').length,
        userVote: userId ? commentVotes.find(v => v.userId === userId)?.vote || null : null,
        itemUuids: (await this.itemCommentService.findUnitItemComments(unitId, comment.id))
          .map(i => i.unitItemUuid)
      };
    }));
  }

  async copyComments(oldUnitId: number, newUnitId: number, itemUuidLookups: ItemUuidLookup[]): Promise<void> {
    const comments = await this.findOnesComments(oldUnitId);
    await this.createComments(comments, newUnitId, itemUuidLookups);
  }

  private async copyComment(comment: UnitCommentDto,
                            newUnitId: number,
                            comments: UnitCommentDto[],
                            parentId: number | null,
                            itemUuidLookups: ItemUuidLookup[]): Promise<number> {
    const newComment = this.unitCommentsRepository
      .create({
        ...comment,
        id: undefined,
        parentId: parentId,
        unitId: newUnitId
      });
    await this.unitCommentsRepository.save(newComment);
    if (comment.itemUuids && comment.itemUuids.length) {
      await this.createCommentConnections(newComment.id, newUnitId, comment.itemUuids, itemUuidLookups);
    }
    if (parentId === null) {
      const childComments = comments.filter(c => c.parentId === comment.id);
      await eachWithLimit(childComments, 1, async child => {
        await this.copyComment(child, newUnitId, comments, newComment.id, itemUuidLookups);
      });
    }
    return newComment.id;
  }

  async createCommentConnections(commentId: number,
                                 unitId: number,
                                 commentItemUuids: string[],
                                 itemUuidLookup: ItemUuidLookup[]): Promise<number[]> {
    // An import file can name an item it does not bring: an export without items or metadata, or an item the
    // JSON export leaves out for lacking an id. The comment comes without that link, as a rich note does (#2312).
    const newItemUuids = commentItemUuids
      .map(itemUuid => itemUuidLookup.find(lookup => lookup.oldUuid === itemUuid)?.newUuid)
      .filter((newUuid): newUuid is string => !!newUuid);
    const connectionIds: number[] = [];
    await eachWithLimit(newItemUuids, 1, async itemUuid => {
      connectionIds.push(await this.itemCommentService.createCommentItemConnection(unitId, itemUuid, commentId));
    });
    return connectionIds;
  }

  /** How many comments the unit has, without reading them: they may embed images (#2135). */
  async countComments(unitId: number): Promise<number> {
    return this.unitCommentsRepository.count({ where: { unitId } });
  }

  /** Which of the given units have at least one comment. */
  async findUnitIdsWithComments(unitIds: number[]): Promise<Set<number>> {
    if (!unitIds.length) return new Set();
    const comments = await this.unitCommentsRepository.find({
      where: { unitId: In(unitIds) },
      select: { unitId: true }
    });
    return new Set(comments.map(comment => comment.unitId));
  }

  /**
   * When the newest comment that is not the user's changed, for each of the units that has one. One
   * query for all units, where each unit read all its comments, images and all (#2288).
   */
  async findLastChangedByUnit(unitIds: number[], excludeUserId: number): Promise<Map<number, Date>> {
    if (!unitIds.length) return new Map();
    const rows = await this.unitCommentsRepository.createQueryBuilder('comment')
      .select('comment.unitId', 'unitId')
      .addSelect('MAX(comment.changedAt)', 'changedAt')
      .where('comment.unitId = ANY(:unitIds)', { unitIds })
      .andWhere('comment.userId != :excludeUserId', { excludeUserId })
      .groupBy('comment.unitId')
      .getRawMany<{ unitId: number; changedAt: Date }>();
    return new Map(rows.map(row => [row.unitId, row.changedAt]));
  }

  /**
   * Whether the comment opens a discussion of the unit -- one that can be answered. A reply is
   * answered under its root comment, as the frontend does, so a reply to a reply would be one level
   * deeper than any view shows, and outlive its root when that is deleted.
   */
  async isRootInUnit(commentId: number, unitId: number): Promise<boolean> {
    return this.unitCommentsRepository.exists({ where: { id: commentId, unitId: unitId, parentId: IsNull() } });
  }

  /**
   * A new comment on the unit, written by the author the route has established. Of the body only
   * the text, the parent and whether it is hidden are taken (#1776): author and unit used to be
   * saved as the body named them -- in another user's name, and counted as theirs for editing and
   * deleting -- and a body `id` turned the insert into an update of that comment, wherever it was.
   *
   * A reply has to answer a root comment of the same unit; any other parent is answered with a 404.
   * No parent (null, undefined or 0, as the copy of a unit has it) makes a root comment.
   */
  async createCommentAs(
    author: { id: number; name: string },
    unitId: number,
    unitComment: CreateUnitCommentDto
  ): Promise<number> {
    const { body, parentId, hidden } = unitComment;
    if (parentId) {
      const parentCommentId = unitIdOf(parentId);
      if (!parentCommentId || !await this.isRootInUnit(parentCommentId, unitId)) {
        throw new UnitCommentNotFoundException(parentCommentId, 'POST');
      }
    }
    return this.createComment({
      body, parentId: parentId || null, hidden, unitId, userId: author.id, userName: author.name
    });
  }

  async createComment(unitComment: CreateUnitCommentDto): Promise<number> {
    this.logger.log(`Creating a comment for unit with id: ${unitComment.unitId}`);
    const timeStamp = new Date();
    const newComment = this.unitCommentsRepository
      .create({ ...unitComment, createdAt: timeStamp, changedAt: timeStamp });
    await this.unitCommentsRepository.save(newComment);
    return newComment.id;
  }

  /**
   * The comments on a unit just created, one after the other (#2334): a copy or an import works on several
   * units at the same time, and each comment written at once took a connection of its own.
   */
  async createComments(comments: UnitCommentDto[], unitId: number, itemUuids: ItemUuidLookup[]): Promise<void> {
    const parentComments = comments.filter(c => !c.parentId);
    await eachWithLimit(parentComments, 1, async comment => {
      await this.copyComment(comment, unitId, comments, comment.parentId, itemUuids);
    });
  }

  async removeComment(id: number): Promise<void> {
    this.logger.log(`Deleting comment with id: ${id}`);
    const allChildren = await this.unitCommentsRepository.find({
      where: { parentId: id },
      select: { id: true }
    });
    await this.unitCommentsRepository.delete([id, ...allChildren.map(ch => ch.id)]);
  }

  async findOneComment(id: number): Promise<UnitCommentDto> {
    this.logger.log(`Accessing comment with id: ${id}`);
    const comment = await this.unitCommentsRepository.findOne({ where: { id: id } });
    if (comment) {
      return comment;
    }
    throw new UnitCommentNotFoundException(id, 'DELETE');
  }

  async patchCommentBody(id: number, comment: UpdateUnitCommentDto): Promise<void> {
    this.logger.log(`Updating comment with id: ${id}`);
    const commentToUpdate = await this.unitCommentsRepository.findOne({ where: { id: id } });
    if (commentToUpdate) {
      commentToUpdate.body = comment.body;
      commentToUpdate.changedAt = new Date();
      await this.unitCommentsRepository.save(commentToUpdate);
    } else {
      throw new UnitCommentNotFoundException(id, 'PATCH');
    }
  }

  async patchCommentVisibility(id: number, comment: UpdateUnitCommentVisibilityDto): Promise<void> {
    this.logger.log(`Updating visibility of comment with id: ${id}`);
    const commentToUpdate = await this.unitCommentsRepository.findOne({ where: { id: id } });
    if (commentToUpdate) {
      commentToUpdate.hidden = comment.hidden;
      await this.unitCommentsRepository.save(commentToUpdate);
    } else {
      throw new UnitCommentNotFoundException(id, 'PATCH');
    }
  }

  /**
   * A vote belongs to a user account. A review opened through its link and password has none --
   * its token carries user 0 -- so it is refused here instead of failing on the vote table's
   * foreign key to `user` (#1730).
   */
  async toggleVote(commentId: number, userId: number, vote: 'up' | 'down' | null): Promise<void> {
    if (!userId) throw new ForbiddenException('Voting needs a user account');
    this.logger.log(`User ${userId} toggling vote on comment ${commentId} to ${vote}`);
    if (!vote) {
      await this.unitCommentVoteRepository.delete({ commentId, userId });
    } else {
      const existingVote = await this.unitCommentVoteRepository.findOne({ where: { commentId, userId } });
      if (existingVote) {
        existingVote.vote = vote;
        await this.unitCommentVoteRepository.save(existingVote);
      } else {
        const newVote = this.unitCommentVoteRepository.create({ commentId, userId, vote });
        await this.unitCommentVoteRepository.save(newVote);
      }
    }
  }

  async getCommentVoters(commentId: number): Promise<UnitCommentVoterDto[]> {
    const votesWithUsers = await this.unitCommentVoteRepository.find({
      where: { commentId },
      relations: { user: true }
    });

    const voters = votesWithUsers.map(v => {
      const lastName = v.user.lastName ? v.user.lastName.trim() : '';
      const firstName = v.user.firstName ? v.user.firstName.trim() : '';
      const name = v.user.name ? v.user.name.trim() : '';
      const displayName = lastName || name;
      const userName = firstName ? `${displayName}, ${firstName}` : displayName;
      return { userName, vote: v.vote };
    });
    // by the name shown: a voter without a last name is listed under the login name (#1872)
    return voters.sort(byText(voter => voter.userName));
  }
}
