import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * The id of the session the request comes from, taken from the token (`sid`). Every token carries one;
 * that of a review login names no row in `user_session`.
 */
export const SessionId = createParamDecorator((data: unknown, ctx: ExecutionContext): string => {
  const request = ctx.switchToHttp().getRequest();
  return request.user?.sessionId;
});
