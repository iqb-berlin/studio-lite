import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import UnitCommentUnitItem from '../entities/unit-comment-unit-item.entity';
import UnitComment from '../entities/unit-comment.entity';
import UnitItem from '../entities/unit-item.entity';
import { UnitCommentNotFoundException } from '../exceptions/unit-comment-not-found.exception';
import { UnitItemNotFoundException } from '../exceptions/unit-item-not-found.exception';
import { UnitLockService } from './unit-lock.service';

/**
 * Which items a comment is about -- the rows of {@link UnitCommentUnitItem}. Kept apart from
 * {@link UnitCommentService} because the connection is its own thing: a comment can be moved from
 * item to item without the comment changing.
 *
 * {@link updateCommentItems} takes the whole set a comment should point at and works out what to
 * add and what to remove, so callers can hand over the state they want rather than the difference.
 */
@Injectable()
export class ItemCommentService {
  private readonly logger = new Logger(ItemCommentService.name);

  constructor(
    @InjectRepository(UnitCommentUnitItem)
    private unitCommentUnitItemRepository: Repository<UnitCommentUnitItem>,
    @InjectRepository(UnitComment)
    private unitCommentsRepository: Repository<UnitComment>,
    @InjectRepository(UnitItem)
    private unitItemRepository: Repository<UnitItem>,
    private unitLockService: UnitLockService
  ) {}

  async findCommentItems(commentId: number): Promise<UnitCommentUnitItem[]> {
    this.logger.log(`Returning items for comment with id: ${commentId}`);
    return this.unitCommentUnitItemRepository
      .find({
        where: { unitCommentId: commentId },
        order: { createdAt: 'ASC' }
      });
  }

  async createCommentItemConnection(unitId: number, itemUuid: string, commentId: number): Promise<number> {
    this.logger.log(`Creating a comment connection for item with uuid ${itemUuid}`);

    const comment = await this.unitCommentsRepository.findOne({
      where: { id: commentId }
    });
    if (!comment) {
      this.logger.warn(`Comment with id ${commentId} not found`);
      throw new UnitCommentNotFoundException(commentId, 'createCommentItemConnection');
    }

    // An item of another unit is not found here: a comment is only about the items of its own unit,
    // as a note is (#1778). A uuid of any unit used to be tied to the comment (#1815).
    const item = await this.unitItemRepository.findOne({
      where: { uuid: itemUuid, unitId: unitId }
    });
    if (!item) {
      this.logger.warn(`Unit item with uuid ${itemUuid} not found`);
      throw new UnitItemNotFoundException(itemUuid, 'createCommentItemConnection');
    }

    // Check if connection already exists
    const existingConnection = await this.unitCommentUnitItemRepository.findOne({
      where: {
        unitCommentId: commentId,
        unitItemUuid: itemUuid
      }
    });

    if (existingConnection) {
      this.logger.log(`Connection already exists for item ${itemUuid} and comment ${commentId}`);
      return commentId;
    }

    const timeStamp = new Date();
    const unitCommentUnitItem = this.unitCommentUnitItemRepository
      .create({
        unitCommentId: commentId,
        unitItemUuid: itemUuid,
        unitId: unitId,
        createdAt: timeStamp,
        changedAt: timeStamp
      });

    await this.unitCommentUnitItemRepository.save(unitCommentUnitItem);
    this.logger.log(`Successfully created connection for item ${itemUuid} and comment ${commentId}`);
    return commentId;
  }

  async removeCommentItemConnection(itemUuid: string, commentId: number): Promise<void> {
    this.logger.log(`Deleting comment connection for item with uuid: ${itemUuid}`);
    await this.unitCommentUnitItemRepository.delete({
      unitCommentId: commentId,
      unitItemUuid: itemUuid
    });
  }

  findItemCommentsByUnitId(unitId: number): Promise<UnitCommentUnitItem[]> {
    this.logger.log(`Returning item comments for unit with uuid: ${unitId}`);
    return this.unitCommentUnitItemRepository
      .find({
        where: { unitId: unitId },
        order: { createdAt: 'ASC' }
      });
  }

  findUnitItemComments(unitId: number, commentId: number): Promise<UnitCommentUnitItem[]> {
    this.logger.log(`Returning item comments for unit with uuid: ${unitId}`);
    return this.unitCommentUnitItemRepository
      .find({
        where: { unitId: unitId, unitCommentId: commentId },
        order: { createdAt: 'ASC' },
        select: { unitItemUuid: true }
      });
  }

  /**
   * Points the comment at these items. Answers the uuids of those it could not point at, since the unit
   * has no such item (any more), so that the person who wrote the comment learns it (#2384).
   *
   * With `sessionId`, an actual change is refused while another session is editing the unit (#87): it may
   * be deleting the very items. Every new comment calls this, with no items at all, and is not refused.
   */
  async updateCommentItems(
    unitId: number,
    commentId: number,
    unitItemUuids: string[],
    sessionId?: string
  ): Promise<string[]> {
    const missing: string[] = [];
    let commentItems: UnitCommentUnitItem[];
    try {
      commentItems = await this.findCommentItems(commentId);
    } catch (error) {
      this.logger.error(`Error in updateCommentItems: ${error.message}`);
      throw error;
    }
    const { removed, added } = ItemCommentService.compare(commentItems, unitItemUuids);
    // a refusal, not a failure: answered with 423 and not logged as an error
    if (sessionId && (removed.length || added.length)) {
      await this.unitLockService.requireNotHeldByOthers(unitId, sessionId);
    }
    try {
      // Handle removals
      await Promise.all(removed.map(async unitItemUuid => {
        try {
          await this.removeCommentItemConnection(unitItemUuid, commentId);
        } catch (error) {
          this.logger.error(`Failed to remove connection for item ${unitItemUuid}: ${error.message}`);
          // Don't throw here, continue with other operations
        }
      }));

      // Handle additions
      await Promise.all(added.map(async unitItemUuid => {
        try {
          await this.createCommentItemConnection(unitId, unitItemUuid, commentId);
        } catch (error) {
          if (error instanceof UnitItemNotFoundException) missing.push(unitItemUuid);
          this.logger.error(`Failed to create connection for item ${unitItemUuid}: ${error.message}`);
          // Don't throw here, continue with other operations
        }
      }));
    } catch (error) {
      this.logger.error(`Error in updateCommentItems: ${error.message}`);
      throw error;
    }
    // in the order asked for, as the additions run side by side
    return unitItemUuids.filter(uuid => missing.includes(uuid));
  }

  static compare(
    savedItems: UnitCommentUnitItem[],
    newUuids: string[]
  ): { unchanged: string[]; removed: string[]; added: string[]; } {
    const savedUuids = savedItems.map(i => i.unitItemUuid);
    const unchanged = savedUuids
      .filter(uuid => newUuids.includes(uuid));
    const removed = savedUuids
      .filter(uuid => !newUuids.includes(uuid));
    const added = newUuids
      .filter(uuid => !savedUuids.includes(uuid));
    return { unchanged, removed, added };
  }
}
