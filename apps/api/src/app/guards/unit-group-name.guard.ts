import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { WorkspaceService } from '../services/workspace.service';
import { ManageOrGroupAdminAccessGuard } from './manage-or-group-admin-access.guard';

/**
 * A unit can be put into any group its workspace has, by whoever may change the unit. A group name the
 * workspace does not have yet makes a new group -- the list of groups takes in the names on the units --,
 * and that is left to those who manage the groups, as on `PATCH …/group-name`: whoever manages the
 * workspace, an administrator and the admin of its group (#2566). A body without a group, or with an
 * empty one, passes.
 */
@Injectable()
export class UnitGroupNameGuard implements CanActivate {
  constructor(
    private workspaceService: WorkspaceService,
    private manageOrGroupAdminAccessGuard: ManageOrGroupAdminAccessGuard
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const groupName: unknown = req.body?.groupName;
    if (groupName === undefined || groupName === null || groupName === '') return true;
    const groups = await this.workspaceService.findAllWorkspaceGroups(Number(req.params.workspace_id));
    if (typeof groupName === 'string' && groups.includes(groupName)) return true;
    return this.manageOrGroupAdminAccessGuard.canActivate(context);
  }
}
