import {
  EntityManager, In, MoreThanOrEqual, Repository, SelectQueryBuilder
} from 'typeorm';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { AccessLevel } from '@studio-lite/shared-code';
import { removeLocksWithoutWriteAccess } from './locks-without-write-access';
import { UnitLock } from '../entities/unit-lock.entity';
import WorkspaceUser from '../entities/workspace-user.entity';

describe('removeLocksWithoutWriteAccess', () => {
  let manager: DeepMocked<EntityManager>;
  let unitLockRepository: DeepMocked<Repository<UnitLock>>;
  let workspaceUserRepository: DeepMocked<Repository<WorkspaceUser>>;
  let query: DeepMocked<SelectQueryBuilder<UnitLock>>;

  // locks of units in workspaces 3 and 4
  const lock = (unitId: number, userId: number, workspaceId: number) => ({
    unitId, userId, sessionId: `session-${userId}`, workspaceId
  });

  beforeEach(() => {
    manager = createMock<EntityManager>();
    unitLockRepository = createMock<Repository<UnitLock>>();
    workspaceUserRepository = createMock<Repository<WorkspaceUser>>();
    query = createMock<SelectQueryBuilder<UnitLock>>();
    ['innerJoin', 'select', 'addSelect', 'where'].forEach(step => {
      (query[step as 'select'] as jest.Mock).mockReturnValue(query);
    });
    unitLockRepository.createQueryBuilder.mockReturnValue(query);
    manager.getRepository.mockImplementation((entity => (entity === UnitLock ?
      unitLockRepository : workspaceUserRepository)) as EntityManager['getRepository']);
  });

  // #2384: taken out of the workspace, the holder could not give the lock back, and nobody else could take it
  it('should remove the locks of holders who may no longer write in the workspace of the unit', async () => {
    query.getRawMany.mockResolvedValue([lock(1, 10, 3), lock(2, 11, 3), lock(3, 10, 4)]);
    // user 10 writes in workspace 3 only, user 11 nowhere any more
    workspaceUserRepository.find.mockResolvedValue([{ userId: 10, workspaceId: 3 } as WorkspaceUser]);

    await removeLocksWithoutWriteAccess(manager, [3, 4]);

    expect(workspaceUserRepository.find).toHaveBeenCalledWith({
      where: { workspaceId: In([3, 4]), accessLevel: MoreThanOrEqual(AccessLevel.Developer) },
      select: { workspaceId: true, userId: true }
    });
    expect(unitLockRepository.delete).toHaveBeenCalledTimes(2);
    expect(unitLockRepository.delete).toHaveBeenCalledWith({ unitId: 2, sessionId: 'session-11' });
    expect(unitLockRepository.delete).toHaveBeenCalledWith({ unitId: 3, sessionId: 'session-10' });
  });
});
