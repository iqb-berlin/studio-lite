import {
  CanActivate, ExecutionContext, Injectable
} from '@nestjs/common';
import { UnitLockService } from '../services/unit-lock.service';
import { unitIdOf } from '../utils/unit-ids';

/**
 * Refuses with 423 while another active session is editing the unit (#87, #2384), for what takes no lock of
 * its own: deleting the unit, which would leave the editor saving into nothing, and deleting one of its items
 * from the group admin page, where no lock can be taken.
 *
 * It runs after {@link UnitInWorkspaceGuard}.
 */
@Injectable()
export class UnitLockFreeGuard implements CanActivate {
  constructor(private unitLockService: UnitLockService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    await this.unitLockService.requireNotHeldByOthers(unitIdOf(req.params.unit_id), req.user.sessionId);
    return true;
  }
}
