import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import {
  CreateReviewDto,
  ReviewConfigDto,
  ReviewFullDto,
  ReviewInListDto,
  ReviewDto, UnitPropertiesDto
} from '@studio-lite-lib/api-dto';
import { v4 as uuIdv4 } from 'uuid';
import { byText } from '@studio-lite/shared-code';
import Review from '../entities/review.entity';
import ReviewUnit from '../entities/review-unit.entity';
import WorkspaceUser from '../entities/workspace-user.entity';
import Workspace from '../entities/workspace.entity';
import Unit from '../entities/unit.entity';
import { UnitService } from './unit.service';
import { ReviewUnprocessableException } from '../exceptions/review-unprocessable.exception';
import { unitPropertiesWithoutMetadata } from '../utils/unit-properties-without-metadata';

/**
 * The reviews of a workspace: what they contain, who may open them, and what a reviewer is served.
 *
 * A review is reached by a link -- a generated uuid -- and a password, which is how someone without
 * a studio account gets in. That is also why the read paths here resolve the review's workspace
 * first: a reviewer names a unit id, and only the review says which workspace it may come from.
 *
 * The same holds for managing reviews under `workspaces/:workspace_id/reviews`: the guards check
 * the level in the workspace of the path, so creating, reading, changing and deleting are held to
 * that workspace here, and so are the units a review is given. Before, the workspace came from the
 * body and the review from its id alone, so a maintainer of one workspace reached every other
 * one (#1717).
 */
@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(
    @InjectRepository(Review)
    private reviewRepository: Repository<Review>,
    @InjectRepository(ReviewUnit)
    private reviewUnitRepository: Repository<ReviewUnit>,
    @InjectRepository(WorkspaceUser)
    private workspaceUsersRepository: Repository<WorkspaceUser>,
    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
    @InjectRepository(Unit)
    private unitRepository: Repository<Unit>,
    private unitService: UnitService
  ) {}

  /** The review, if it belongs to the workspace; one of another workspace counts as missing. */
  private async findInWorkspace(reviewId: number, workspaceId: number): Promise<Review> {
    const review = await this.reviewRepository.findOne({ where: { id: reviewId, workspaceId } });
    if (!review) throw new NotFoundException();
    return review;
  }

  async findAll(workspaceId: number): Promise<ReviewInListDto[]> {
    this.logger.log(`Retrieving reviews for workspaceId ${workspaceId}`);
    const reviews = await this.reviewRepository.find({
      where: { workspaceId: workspaceId },
      select: {
        id: true,
        name: true,
        link: true,
        changedAt: true,
        createdAt: true
      }
    });
    const unitCounts = await this.countUnits(reviews.map(review => review.id));
    return reviews
      .map(review => ({ ...review, unitCount: unitCounts.get(review.id) ?? 0 }))
      .sort(byText(review => review.name));
  }

  /**
   * How many units each of the reviews holds, counted by the database: those of its workspace, as `findOne` lists
   * them -- a unit moved away keeps its entry. A review without units is absent.
   */
  private async countUnits(reviewIds: number[]): Promise<Map<number, number>> {
    if (!reviewIds.length) return new Map();
    const rows = await this.reviewUnitRepository
      .createQueryBuilder('reviewUnit')
      .innerJoin(Review, 'review', 'review.id = reviewUnit.reviewId')
      .innerJoin(Unit, 'unit', 'unit.id = reviewUnit.unitId AND unit.workspaceId = review.workspaceId')
      .select('reviewUnit.reviewId', 'reviewId')
      .addSelect('COUNT(*)', 'count')
      .where('reviewUnit.reviewId = ANY(:reviewIds)', { reviewIds })
      .groupBy('reviewUnit.reviewId')
      .getRawMany<{ reviewId: number; count: string }>();
    return new Map(rows.map(row => [row.reviewId, Number(row.count)]));
  }

  /** Creates the review in the workspace of the path; a `workspaceId` in the body is ignored. */
  async create(workspaceId: number, createReview: CreateReviewDto): Promise<number> {
    if (!createReview.name) {
      throw new ReviewUnprocessableException(0, 'POST');
    }
    const timeStamp = new Date();
    // Only what the body may decide: nothing validates it, and an `id` sent along had `save`
    // overwrite that review, also one of another workspace, which then moved into this one (#2030).
    const newReview = this.reviewRepository.create({
      name: createReview.name,
      workspaceId,
      link: uuIdv4(),
      createdAt: timeStamp,
      changedAt: timeStamp
    });
    await this.reviewRepository.save(newReview);
    return newReview.id;
  }

  /**
   * The review with its units. With `workspaceId` -- the management routes -- only a review of that
   * workspace is found. Without it, the review route, which `ReviewGuard` has already tied to the
   * review of a review login, or to a workspace the logged-in user may enter. That route serves
   * whoever opens the review, so it leaves out the review's password, which only the management
   * routes need (#1784).
   */
  async findOne(reviewId: number, workspaceId?: number): Promise<ReviewFullDto> {
    this.logger.log(`Returning data for review with id: ${reviewId}`);
    const found = workspaceId === undefined ?
      await this.reviewRepository.findOne({ where: { id: reviewId } }) :
      await this.findInWorkspace(reviewId, workspaceId);
    if (!found) throw new NotFoundException();
    const { password, ...withoutPassword } = found;
    const review = workspaceId === undefined ? withoutPassword : found;
    const units = await this.reviewUnitRepository.find({
      where: { reviewId: reviewId },
      order: { order: 'ASC' }
    });
    const workspaceData = await this.workspaceRepository.findOne({
      where: {
        id: review.workspaceId
      },
      relations: { workspaceGroup: true }
    });
    return {
      ...review,
      workspaceName: workspaceData.name,
      workspaceGroupId: workspaceData.workspaceGroup.id,
      workspaceGroupName: workspaceData.workspaceGroup.name,
      // The same units isUnitInReview lets through: a unit moved to another workspace since would
      // stand in the review's navigation and fail as soon as it is opened. Its entry stays until the
      // review is saved again -- a unit handed back from a drop box before that is part of it again,
      // but saving writes what the dialog shows, and it no longer shows this unit.
      units: await this.unitsOfWorkspace(units.map(u => u.unitId), review.workspaceId)
    };
  }

  /** The unit's properties, without its metadata when the review does not show metadata (#1784). */
  async findUnitProperties(unitId: number, reviewId: number): Promise<UnitPropertiesDto> {
    const review = await this.reviewRepository
      .findOne({ where: { id: reviewId }, select: { workspaceId: true, settings: true } });
    const properties = await this.unitService.findOnesProperties(unitId, review.workspaceId);
    return review.settings?.reviewConfig?.showMetadata === true ?
      properties :
      unitPropertiesWithoutMetadata(properties);
  }

  /**
   * The review's settings for what it shows and allows; empty for a review without any, or one that
   * does not exist. A setting counts as on only when it is true (see ReviewConfigGuard).
   */
  async reviewConfigOf(reviewId: number): Promise<ReviewConfigDto> {
    const review = await this.reviewRepository.findOne({ where: { id: reviewId }, select: { settings: true } });
    return review?.settings?.reviewConfig ?? {};
  }

  /** The workspace the review belongs to, or `null` for a review that does not exist. */
  async workspaceIdOf(reviewId: number): Promise<number | null> {
    const review = await this.reviewRepository.findOne({ where: { id: reviewId }, select: { workspaceId: true } });
    return review?.workspaceId ?? null;
  }

  /** The password of the review, or `null` for a review that does not exist. */
  async passwordOf(reviewId: number): Promise<string | null> {
    const review = await this.reviewRepository.findOne({ where: { id: reviewId }, select: { password: true } });
    return review?.password ?? null;
  }

  async findOneForAuth(reviewId: number): Promise<ReviewDto> {
    this.logger.log(`Returning data for review for auth: ${reviewId}`);
    const review = await this.reviewRepository.findOne({ where: { id: reviewId } });
    return {
      id: review.id,
      name: review.name,
      workspaceId: review.workspaceId,
      changedAt: review.changedAt,
      createdAt: review.createdAt
    };
  }

  async findAllByUser(userId: number): Promise<ReviewDto[]> {
    this.logger.log(`Retrieving reviews by userId ${userId}`);
    const workspaces = await this.workspaceUsersRepository.find({
      where: { userId: userId }
    });
    const workspacesIdList = workspaces.map(ws => ws.workspaceId);
    const workspaceList = await this.workspaceRepository.find({
      where: {
        id: In(workspacesIdList)
      },
      relations: { workspaceGroup: true }
    });
    const workspaceInfo: { [key: string]: {
      name: string;
      groupId: number;
      groupName: string;
    } } = {};
    workspaceList.forEach(ws => {
      workspaceInfo[ws.id] = {
        name: ws.name,
        groupId: ws.workspaceGroup.id,
        groupName: ws.workspaceGroup.name
      };
    });
    const reviews = await this.reviewRepository.find({
      where: {
        workspaceId: In(workspacesIdList),
        units: MoreThan(0)
      },
      select: {
        id: true,
        name: true,
        workspaceId: true,
        changedAt: true,
        createdAt: true
      }
    });
    return reviews.sort(byText(review => review.name)).map(r => <ReviewDto>{
      ...r,
      workspaceName: workspaceInfo[r.workspaceId].name,
      workspaceGroupId: workspaceInfo[r.workspaceId].groupId,
      workspaceGroupName: workspaceInfo[r.workspaceId].groupName
    });
  }

  async patch(workspaceId: number, reviewId: number, newData: ReviewFullDto): Promise<void> {
    this.logger.log(`Patching data for review with id: ${reviewId}`);
    if (!newData.name) {
      throw new ReviewUnprocessableException(newData.id, 'PATCH');
    }
    const timeStamp = new Date();
    const reviewToUpdate = await this.findInWorkspace(reviewId, workspaceId);
    const propsToUpdate = ['name', 'password', 'settings'];
    propsToUpdate.forEach(prop => {
      if (Object.prototype.hasOwnProperty.call(newData, prop)) {
        reviewToUpdate[prop] = newData[prop];
      }
    });
    await this.reviewRepository.save({ ...reviewToUpdate, changedAt: timeStamp });
    if (Object.prototype.hasOwnProperty.call(newData, 'units')) {
      // Only units of the review's workspace are kept (#1717). One of another workspace would be
      // served to everyone with the review's link; and a unit moved away since -- submitting it
      // to a drop box does that too -- stays in the saved list the dialog sends back, so refusing
      // the save would leave the review unsavable for a unit nobody can see in it any more.
      const unitIds = await this.unitsOfWorkspace(newData.units, workspaceId);
      const leftOut = [...new Set(newData.units.map(Number))].filter(id => !unitIds.includes(id));
      if (leftOut.length) {
        this.logger.warn(`Review units not in workspace ${workspaceId} left out: ${leftOut.join(', ')}`);
      }
      await this.reviewUnitRepository.delete({ reviewId: reviewId });
      this.logger.log(`Set units for review with id: ${reviewId}`);
      const newReviewUnits = unitIds.map((unitId, index) => this.reviewUnitRepository.create({
        reviewId: reviewId,
        unitId: unitId,
        order: index
      }));
      // Await the inserts: responding before they are written lets clients
      // re-read the review without its new units, and insert errors would
      // otherwise be swallowed after a 200.
      await this.reviewUnitRepository.save(newReviewUnits);
    }
  }

  async remove(workspaceId: number, id: number): Promise<void> {
    await this.findInWorkspace(id, workspaceId);
    await this.reviewRepository.delete(id);
  }

  /** The given units that belong to the workspace, in their order and each once. */
  private async unitsOfWorkspace(unitIds: number[], workspaceId: number): Promise<number[]> {
    const distinctIds = [...new Set(unitIds.map(Number))];
    if (!distinctIds.length) return [];
    const units = await this.unitRepository.find({
      where: { id: In(distinctIds), workspaceId },
      select: { id: true }
    });
    const inWorkspace = new Set(units.map(unit => unit.id));
    return distinctIds.filter(id => inWorkspace.has(id));
  }

  /**
   * Whether this unit is part of this review. What the review routes are narrowed by: they are
   * addressed with a unit id from the path, and only the review says which units that may be.
   */
  async isUnitInReview(reviewId: number, unitId: number): Promise<boolean> {
    const reviewUnit = await this.reviewUnitRepository.findOne({
      where: { reviewId: reviewId, unitId: unitId },
      select: { unitId: true }
    });
    if (!reviewUnit) return false;
    // The unit has to be in the review's workspace as well. The review routes load a unit by its
    // id, and a unit moved out of the workspace since keeps its place in the review (#1717).
    const review = await this.reviewRepository.findOne({ where: { id: reviewId }, select: { workspaceId: true } });
    if (!review) return false;
    return this.unitRepository.exists({ where: { id: unitId, workspaceId: review.workspaceId } });
  }

  async getReviewByKeyAndPassword(name: string, password: string): Promise<number | null> {
    const review = await this.reviewRepository.findOne({
      where: { link: name, password: password },
      select: { id: true }
    });
    if (review) return review.id;
    return null;
  }
}
