import { MyUnitLockController } from './my-unit-lock.controller';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { ReviewAccountGuard } from '../guards/review-account.guard';
import { BACKGROUND_REQUEST_KEY } from '../decorators/background-request.decorator';

describe('MyUnitLockController', () => {
  // Only the session's own locks are listed and given back, so a login is all it takes -- but a user's: a review
  // login names its session itself, and with another's id it would reach that session's locks (#2414).
  it('should take a user login to list and give back the own locks', () => {
    expect(Reflect.getMetadata('__guards__', MyUnitLockController.prototype.findAll))
      .toEqual([JwtAuthGuard, ReviewAccountGuard]);
    expect(Reflect.getMetadata('__guards__', MyUnitLockController.prototype.release))
      .toEqual([JwtAuthGuard, ReviewAccountGuard]);
  });

  // Asked every minute by every tab: counted as activity, it would keep its own session, and with it the
  // locks, active (#2414).
  it('should not count asking for or giving back the own locks as activity', () => {
    expect(Reflect.getMetadata(BACKGROUND_REQUEST_KEY, MyUnitLockController.prototype.findAll)).toBe('always');
    expect(Reflect.getMetadata(BACKGROUND_REQUEST_KEY, MyUnitLockController.prototype.release)).toBe('always');
  });
});
