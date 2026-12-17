import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitGroupNameGuard } from './unit-group-name.guard';
import { WorkspaceService } from '../services/workspace.service';
import { ManageOrGroupAdminAccessGuard } from './manage-or-group-admin-access.guard';

// A developer typed a group the workspace did not have, and the group was there: the list of groups takes in
// the names on the units (#2566)
describe('UnitGroupNameGuard', () => {
  let guard: UnitGroupNameGuard;
  let workspaceService: DeepMocked<WorkspaceService>;
  let manageGuard: DeepMocked<ManageOrGroupAdminAccessGuard>;

  const contextFor = (body: unknown): ExecutionContext => createMock<ExecutionContext>({
    switchToHttp: () => ({
      getRequest: () => ({ user: { id: 1 }, params: { workspace_id: '3' }, body })
    })
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: WorkspaceService, useValue: createMock<WorkspaceService>() },
        { provide: ManageOrGroupAdminAccessGuard, useValue: createMock<ManageOrGroupAdminAccessGuard>() },
        UnitGroupNameGuard
      ]
    }).compile();

    guard = module.get(UnitGroupNameGuard);
    workspaceService = module.get(WorkspaceService);
    manageGuard = module.get(ManageOrGroupAdminAccessGuard);
    workspaceService.findAllWorkspaceGroups.mockResolvedValue(['Block 1', 'Block 2']);
    manageGuard.canActivate.mockRejectedValue(new ForbiddenException());
  });

  it.each([
    ['without a group', { key: 'U1' }],
    ['with no group', { key: 'U1', groupName: '' }],
    ['with a group of null', { groupName: null }]
  ])('should pass a body %s without asking about the groups', async (_, body) => {
    expect(await guard.canActivate(contextFor(body))).toBe(true);
    expect(workspaceService.findAllWorkspaceGroups).not.toHaveBeenCalled();
    expect(manageGuard.canActivate).not.toHaveBeenCalled();
  });

  it('should put a unit into a group of its workspace for whoever got this far', async () => {
    expect(await guard.canActivate(contextFor({ groupName: 'Block 2' }))).toBe(true);
    expect(workspaceService.findAllWorkspaceGroups).toHaveBeenCalledWith(3);
    expect(manageGuard.canActivate).not.toHaveBeenCalled();
  });

  it('should leave a new group to whoever manages the groups', async () => {
    const context = contextFor({ groupName: 'Block 3' });
    manageGuard.canActivate.mockResolvedValue(true);

    expect(await guard.canActivate(context)).toBe(true);
    // compared by identity: a mock as the expected argument of toHaveBeenCalledWith matches anything
    expect(manageGuard.canActivate.mock.calls[0][0]).toBe(context);
  });

  it('should refuse a new group to anyone else', async () => {
    await expect(guard.canActivate(contextFor({ groupName: 'Block 3' }))).rejects.toThrow(ForbiddenException);
  });

  it('should take a group name that is no text for a new group', async () => {
    await expect(guard.canActivate(contextFor({ groupName: 1 }))).rejects.toThrow(ForbiddenException);
  });
});
