import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { unitIdOf } from '../utils/unit-ids';

/** The decorator's body, named so a test can call it without going through Nest. */
export const workspaceGroupIdFromRequest = (data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  const params = request.params;
  return unitIdOf(params.workspace_group_id);
};

/**
 * The `workspace_group_id` route parameter as a number, read as the group guards read it: spelled like a unit id
 * (see {@link unitIdOf}), anything else 0. Read with `parseInt` here and with `Number` in the guards, `7x` was
 * group 7 for the route and no group for the guard, which then asked whether the user administers any (#2431).
 */
export const WorkspaceGroupId = createParamDecorator(workspaceGroupIdFromRequest);
