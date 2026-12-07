import {
  CanActivate, ExecutionContext, Injectable
} from '@nestjs/common';
import { UnitLockService } from '../services/unit-lock.service';
import { WorkspaceUserService } from '../services/workspace-user.service';
import { unitIdOf } from '../utils/unit-ids';

/**
 * The edit lock (#87, #2384) on a route that group admins may use without write access in the workspace --
 * notes and deleting items. Whoever may write takes the lock as for any change ({@link UnitLockHeldGuard}).
 * A group admin cannot take one, and is only refused while another session holds the unit.
 *
 * It runs after {@link UnitInWorkspaceGuard} and the access guard.
 */
@Injectable()
export class UnitLockHeldOrFreeGuard implements CanActivate {
  constructor(
    private unitLockService: UnitLockService,
    private workspaceUserService: WorkspaceUserService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const unitId = unitIdOf(req.params.unit_id);
    const sessionId = req.user.sessionId;
    if (await this.workspaceUserService.canWrite(req.user.id, Number(req.params.workspace_id))) {
      await this.unitLockService.requireHeld(unitId, sessionId);
    } else {
      await this.unitLockService.requireNotHeldByOthers(unitId, sessionId);
    }
    return true;
  }
}
