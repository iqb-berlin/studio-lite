import { EntityManager, In, MoreThanOrEqual } from 'typeorm';
import { AccessLevel } from '@studio-lite/shared-code';
import { UnitLock } from '../entities/unit-lock.entity';
import Unit from '../entities/unit.entity';
import WorkspaceUser from '../entities/workspace-user.entity';

/**
 * Removes the edit locks (#87) in the workspaces whose holders may no longer write there: taken out of the
 * workspace, or left with a lower level. They cannot give such a lock back -- the route that does it refuses
 * them --, and as long as their session stays active elsewhere, nobody else could take it (#2384).
 *
 * Asked by both places that change who may do what in a workspace: for a workspace, and for a user.
 */
export async function removeLocksWithoutWriteAccess(manager: EntityManager, workspaceIds: number[]): Promise<void> {
  if (!workspaceIds.length) return;
  const locks: { unitId: number, userId: number, sessionId: string, workspaceId: number }[] = await manager
    .getRepository(UnitLock)
    .createQueryBuilder('lock')
    .innerJoin(Unit, 'unit', 'unit.id = lock.unitId')
    .select('lock.unitId', 'unitId')
    .addSelect('lock.userId', 'userId')
    .addSelect('lock.sessionId', 'sessionId')
    .addSelect('unit.workspaceId', 'workspaceId')
    .where('unit.workspaceId IN (:...workspaceIds)', { workspaceIds })
    .getRawMany();
  if (!locks.length) return;
  const writers = await manager.getRepository(WorkspaceUser).find({
    where: { workspaceId: In(workspaceIds), accessLevel: MoreThanOrEqual(AccessLevel.Developer) },
    select: { workspaceId: true, userId: true }
  });
  const withoutAccess = locks.filter(lock => !writers.some(writer => writer.userId === lock.userId &&
    writer.workspaceId === lock.workspaceId));
  // each with its holder: a lock another session has taken since stays
  await Promise.all(withoutAccess.map(lock => manager.getRepository(UnitLock)
    .delete({ unitId: lock.unitId, sessionId: lock.sessionId })));
}
