import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  In, Not, Raw, Repository
} from 'typeorm';
import UnitUser from '../entities/unit-user.entity';
import Unit from '../entities/unit.entity';
import { inChunks } from '../utils/in-chunks';

/**
 * What each user has already seen of each unit -- the timestamp behind the "new comments" marking
 * in the unit list, and nothing else.
 */
@Injectable()
export class UnitUserService {
  private readonly logger = new Logger(UnitUserService.name);

  constructor(
    @InjectRepository(UnitUser)
    private unitUserRepository: Repository<UnitUser>,
    @InjectRepository(Unit)
    private unitRepository: Repository<Unit>
  ) {}

  async createUnitUser(
    userId: number,
    unitId: number,
    lastSeenCommentChangedAt: Date = new Date(2022, 6)
  ): Promise<void> {
    this.logger.log(`Creating UnitUser with userId ${userId} & unitId ${unitId}`);
    const unitUser = await this.unitUserRepository.create(<UnitUser>{
      userId: userId,
      unitId: unitId,
      lastSeenCommentChangedAt
    });
    await this.unitUserRepository.save(unitUser);
  }

  async findLastSeenCommentTimestamp(userId: number, unitId: number): Promise<Date> {
    const unitUser = await this.unitUserRepository.findOne({
      where: {
        userId: userId,
        unitId: unitId
      }
    });
    return unitUser ? unitUser.lastSeenCommentChangedAt : new Date(2022, 6);
  }

  /**
   * What the user has seen of the comments of each of the units that has a row. One query for all
   * units, where each unit asked for its own (#2288).
   */
  async findLastSeenByUnit(userId: number, unitIds: number[]): Promise<Map<number, Date>> {
    if (!unitIds.length) return new Map();
    const unitUsers = await this.unitUserRepository.find({
      where: { userId: userId, unitId: UnitUserService.anyOf(unitIds) },
      select: { unitId: true, lastSeenCommentChangedAt: true }
    });
    return new Map(unitUsers.map(unitUser => [unitUser.unitId, unitUser.lastSeenCommentChangedAt]));
  }

  /**
   * Sets what the user has seen of the unit's comments. A user without a row for the unit gets one:
   * a unit moved in from a workspace they are not in has none, nor has an admin outside the
   * workspace (#2297). The user is the caller's, never a body's (#1776). A timestamp that is no date
   * is refused: a new row would hold none, and the unit list would never show the comments as new.
   */
  async patchUnitUserCommentsLastSeen(
    unitId: number,
    userId: number,
    lastSeenCommentChangedAt: Date
  ): Promise<void> {
    this.logger.log('Update lastSeenCommentChangedAt of UnitUser');
    const seen = new Date(lastSeenCommentChangedAt ?? NaN);
    if (Number.isNaN(seen.getTime())) {
      throw new BadRequestException('The timestamp of the last seen comment is missing or no date.');
    }
    await this.unitUserRepository.upsert(
      { unitId, userId, lastSeenCommentChangedAt: seen },
      ['unitId', 'userId']
    );
  }

  /**
   * Forgets what the user has seen of the units of the workspaces. One query for the units and one
   * for the rows, where each unit used to be loaded in full and asked for its row (#2288).
   */
  async deleteUnitUsers(workspaceIds: number[], userId: number): Promise<void> {
    const unitIds = await this.unitIdsOf(workspaceIds);
    if (!unitIds.length) return;
    await this.unitUserRepository.delete({ userId: userId, unitId: UnitUserService.anyOf(unitIds) });
  }

  /** Forgets what everyone but the users has seen of the units of the workspace (#2288). */
  async deleteUnitUsersExcept(workspaceId: number, userIds: number[]): Promise<void> {
    const unitIds = await this.unitIdsOf([workspaceId]);
    if (!unitIds.length) return;
    await this.unitUserRepository.delete({
      unitId: UnitUserService.anyOf(unitIds),
      ...(userIds.length ? { userId: Not(In(userIds)) } : {})
    });
  }

  /**
   * Gives each of the users a row for every unit of the workspaces they have none for, with nothing
   * seen yet, as {@link createUnitUser} does for one: every comment on the unit counts as new. A row
   * that is there stays as it is. Written in packages, where each row was written on its own (#2288).
   */
  async addUnitUsers(workspaceIds: number[], userIds: number[]): Promise<void> {
    await this.addUnseen(await this.unitIdsOf(workspaceIds), userIds);
  }

  /**
   * The rows of a unit just created, one for each of the users, with nothing seen yet: one statement for all of
   * them, where the import wrote each row on its own (#2299).
   */
  async addUsersOfNewUnit(unitId: number, userIds: number[]): Promise<void> {
    await this.addUnseen([unitId], userIds);
  }

  /** A row with nothing seen for each of the users and units that has none, in packages (#2288). */
  private async addUnseen(unitIds: number[], userIds: number[]): Promise<void> {
    const rows = [...new Set(userIds)].flatMap(userId => unitIds.map(unitId => ({
      unitId, userId, lastSeenCommentChangedAt: new Date(2022, 6)
    })));
    await inChunks(rows, 1000).reduce(
      (written, chunk) => written.then(() => this.unitUserRepository.createQueryBuilder()
        .insert()
        .into(UnitUser)
        .values(chunk)
        .orIgnore()
        .execute()
        .then(() => undefined)),
      Promise.resolve()
    );
  }

  /** The units of the workspaces, each once. */
  private async unitIdsOf(workspaceIds: number[]): Promise<number[]> {
    if (!workspaceIds.length) return [];
    const units = await this.unitRepository.find({
      where: { workspaceId: UnitUserService.anyOf([...new Set(workspaceIds)]) },
      select: { id: true }
    });
    return units.map(unit => unit.id);
  }

  // One array parameter, however many ids: `In` takes one parameter per id, and a statement no more than 65,535.
  private static anyOf(ids: number[]) {
    return Raw(column => `${column} = ANY(:ids)`, { ids });
  }
}
