import {
  CanActivate, ExecutionContext, Injectable
} from '@nestjs/common';
import { UnitLockService } from '../services/unit-lock.service';
import { unitIdOf } from '../utils/unit-ids';

/**
 * A change of a unit takes the unit's edit lock (#87, #2384): only the session that holds it may save the
 * unit, a tab left open elsewhere and a call to the API as little as another person. Refused with 423,
 * naming the session that holds the unit, if any.
 *
 * It runs after {@link UnitInWorkspaceGuard} and the access guard: whoever may not write gets a 403, not a 423.
 */
@Injectable()
export class UnitLockHeldGuard implements CanActivate {
  constructor(private unitLockService: UnitLockService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    await this.unitLockService.requireHeld(unitIdOf(req.params.unit_id), req.user.sessionId);
    return true;
  }
}
