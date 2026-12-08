import { ExecutionContext } from '@nestjs/common';
import { workspaceGroupIdFromRequest } from './workspace-group.decorator';

describe('WorkspaceGroupIdDecorator', () => {
  const groupIdOf = (workspaceGroupId: string) => workspaceGroupIdFromRequest(null, {
    switchToHttp: jest.fn().mockReturnThis(),
    getRequest: jest.fn().mockReturnValue({ params: { workspace_group_id: workspaceGroupId } })
  } as unknown as ExecutionContext);

  it('should return workspace_group_id as integer from request params', () => {
    expect(groupIdOf('123')).toBe(123);
  });

  // as the group guards read it: parsed with parseInt, `7x` was group 7 for the route (#2431)
  it('should return 0 for a workspace_group_id not spelled like an id', () => {
    expect(groupIdOf('7x')).toBe(0);
    expect(groupIdOf('1.5e1')).toBe(0);
  });
});
