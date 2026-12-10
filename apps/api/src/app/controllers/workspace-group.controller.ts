import {
  Body,
  Controller, Delete, Get, Param, ParseDatePipe, ParseIntPipe, Patch, Post, Query, UseGuards
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse
} from '@nestjs/swagger';
import {
  CreateWorkspaceDto, NameDto, UnitInViewDto, UnitItemInViewDto, UnitLockDto, UserInListDto, WorkspaceGroupFullDto,
  WorkspaceInListDto, WorkspaceReportDto
} from '@studio-lite-lib/api-dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkspaceGroupService } from '../services/workspace-group.service';
import { WorkspaceGroupId } from '../decorators/workspace-group.decorator';
import { IsWorkspaceGroupAdminGuard } from '../guards/is-workspace-group-admin.guard';
import { WorkspaceGroupAccessGuard } from '../guards/workspace-group-access.guard';
import { WorkspaceReportClass } from '../classes/workspace-report.class';
import { WorkspaceService } from '../services/workspace.service';
import { UnitService } from '../services/unit.service';
import { UnitItemService } from '../services/unit-item.service';
import { UsersService } from '../services/users.service';
import { IsAdminGuard } from '../guards/is-admin.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { SessionId } from '../decorators/session-id.decorator';
import { BackgroundRequest } from '../decorators/background-request.decorator';

/**
 * `workspace-groups/:workspace_group_id` -- a single group: read by its members, its admin and any
 * administrator, and changed by its admin or an administrator. What is in it -- its workspaces,
 * units and items -- is its admin's as well; who administers it is an administrator's to say.
 * All groups at once are {@link WorkspaceGroupsController}.
 *
 * The group itself passes for its members ({@link WorkspaceGroupAccessGuard}); the report over its
 * workspaces only for its admin or an administrator.
 */
@Controller('workspace-groups/:workspace_group_id')
export class WorkspaceGroupController {
  constructor(
    private workspaceGroupService: WorkspaceGroupService,
    private workspaceService: WorkspaceService,
    private unitService: UnitService,
    private unitItemService: UnitItemService,
    private usersService: UsersService,
    private unitLockService: UnitLockService
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, WorkspaceGroupAccessGuard)
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Workspace-group retrieved successfully.' })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  @ApiForbiddenResponse({ description: 'No workspace in the group.' })
  @ApiNotFoundResponse({ description: 'Workspace-group not found.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiTags('workspace-group')
  async findOne(@WorkspaceGroupId() id: number): Promise<WorkspaceGroupFullDto> {
    return this.workspaceGroupService.findOne(id);
  }

  /** The report over the workspaces of the group, which the interface turns into an Excel file (#2181). */
  @Get('report')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiOkResponse({ type: [WorkspaceReportDto] })
  @ApiUnauthorizedResponse({ description: 'Authentication is required.' })
  @ApiForbiddenResponse({ description: 'Not the admin of the group.' })
  @ApiTags('workspace-group')
  async findReport(@WorkspaceGroupId() id: number): Promise<WorkspaceReportDto[]> {
    return WorkspaceReportClass.build(this.workspaceService, this.unitService, id);
  }

  @Patch()
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiOkResponse({ description: 'Workspace-group updated successfully.' })
  @ApiBadRequestResponse({ description: 'The settings are no object, or a field in them has the wrong type.' })
  @ApiUnauthorizedResponse({ description: 'No privileges in the workspace-group' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiTags('workspace-group')
  async patch(@WorkspaceGroupId() id: number, @Body() workspaceGroupFullDto: WorkspaceGroupFullDto) {
    return this.workspaceGroupService.patch(id, workspaceGroupFullDto);
  }

  /**
   * A new workspace in this group, for its admin. The group is the one in the path, which the guard
   * has checked; of the body only the name is taken (#2029, #1216).
   */
  @Post('workspaces')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiCreatedResponse({
    description: 'Sends back the id of the new Workspace in database',
    type: Number
  })
  @ApiUnprocessableEntityResponse({ description: 'Creating of workspace in group is forbidden' })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace-group.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error.' })
  @ApiTags('workspace-group')
  async createWorkspace(@WorkspaceGroupId() id: number, @Body() body: NameDto): Promise<number> {
    return this.workspaceService.create(<CreateWorkspaceDto>{ groupId: id, name: body.name });
  }

  @Get('workspaces')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiOkResponse({ description: 'Workspaces of workspace-group retrieved successfully.' })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace-group.' })
  @ApiTags('workspace-group')
  async findWorkspaces(@WorkspaceGroupId() id: number): Promise<WorkspaceInListDto[]> {
    return this.workspaceService.findAllByGroup(id);
  }

  @Get('units')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiOkResponse({ description: 'Units of workspace-group retrieved successfully.' })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace-group.' })
  @ApiTags('workspace-group')
  async findUnits(@WorkspaceGroupId() id: number): Promise<UnitInViewDto[]> {
    return this.unitService.findAllForGroup(id);
  }

  @Get('unit-items')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiOkResponse({ description: 'Unit items of workspace-group retrieved successfully.' })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace-group.' })
  @ApiTags('workspace-group')
  async findUnitItems(@WorkspaceGroupId() id: number): Promise<UnitItemInViewDto[]> {
    return this.unitItemService.findAllForGroup(id);
  }

  /**
   * The table of the group's units asks for them every minute while it is open (#2448), so the list must not
   * count as an interaction: it would keep the admin's session active, and with it the session's locks.
   */
  @BackgroundRequest()
  @Get('unit-locks')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiOkResponse({ description: 'The edit locks of the units of the workspace-group that count (#2416).' })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace-group.' })
  @ApiTags('workspace-group')
  async findUnitLocks(@WorkspaceGroupId() id: number, @SessionId() sessionId: string): Promise<UnitLockDto[]> {
    return this.unitLockService.listForGroup(id, sessionId);
  }

  @Delete('unit-locks/:unit_id')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiParam({ name: 'unit_id', type: Number })
  @ApiQuery({
    name: 'acquiredAt',
    type: String,
    description: 'When the lock to take was taken, as the list of the locks names it.'
  })
  @ApiOkResponse({
    description: 'The edit lock of the unit taken at acquiredAt is taken from its holder; nothing for a unit ' +
      'outside the workspace-group (#2416).'
  })
  @ApiBadRequestResponse({ description: 'acquiredAt is missing or no date.' })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace-group.' })
  @ApiConflictResponse({ description: 'The unit has no lock taken at acquiredAt: it was given back or taken since.' })
  @ApiTags('workspace-group')
  async revokeUnitLock(
    @WorkspaceGroupId() id: number,
    @Param('unit_id', ParseIntPipe) unitId: number,
    @Query('acquiredAt', ParseDatePipe) acquiredAt: Date
  ): Promise<void> {
    await this.unitLockService.revoke(id, unitId, acquiredAt);
  }

  @Get('admins')
  @UseGuards(JwtAuthGuard, IsAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiOkResponse({ description: 'List of admins for workspace-group retrieved successfully.' })
  @ApiForbiddenResponse({ description: 'No admin privileges.' })
  @ApiTags('workspace-group')
  async findAdmins(@WorkspaceGroupId() id: number): Promise<UserInListDto[]> {
    return this.usersService.findAllWorkspaceGroupAdmins(id);
  }

  @Patch('admins')
  @UseGuards(JwtAuthGuard, IsAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_group_id', type: Number })
  @ApiOkResponse({ description: 'List of admins for workspace-group updated successfully.' })
  @ApiForbiddenResponse({ description: 'No admin privileges.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error.' })
  @ApiTags('workspace-group')
  async patchAdmins(@WorkspaceGroupId() id: number, @Body() users: number[]) {
    return this.usersService.setWorkspaceGroupAdmins(id, users);
  }
}
