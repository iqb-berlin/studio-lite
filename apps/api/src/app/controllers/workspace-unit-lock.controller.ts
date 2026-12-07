import {
  Controller, Delete, Get, Param, ParseIntPipe, Post, UseGuards
} from '@nestjs/common';
import {
  ApiBearerAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiOkResponse, ApiParam, ApiResponse, ApiTags
} from '@nestjs/swagger';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkspaceGuard } from '../guards/workspace.guard';
import { WorkspaceAccessGuard } from '../guards/workspace-access.guard';
import { WriteAccessGuard } from '../guards/write-access.guard';
import { UnitInWorkspaceGuard } from '../guards/unit-in-workspace.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { UserId } from '../decorators/user-id.decorator';
import { SessionId } from '../decorators/session-id.decorator';
import { BackgroundRequest } from '../decorators/background-request.decorator';

/**
 * `workspaces/:workspace_id/units/…/lock` -- the edit lock of a unit (#87): taking it, giving it back,
 * and the locks of all units of the workspace.
 *
 * Taking the lock takes write access: whoever may not change the unit has nothing to lock it for.
 * A review login is assigned to no workspace, so the guards refuse it all three routes.
 */
@Controller('workspaces/:workspace_id/units')
export class WorkspaceUnitLockController {
  constructor(private unitLockService: UnitLockService) {}

  /**
   * The locks of the workspace's units that count: the session's own and those of active sessions.
   * The list is asked for whenever the unit list loads, so it must not count as an interaction --
   * otherwise it would keep its own session active.
   */
  @BackgroundRequest()
  @Get('locks')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, WorkspaceAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse({ type: [UnitLockDto] })
  @ApiTags('workspace unit lock')
  async findAll(
    @Param('workspace_id', ParseIntPipe) workspaceId: number,
    @SessionId() sessionId: string
  ): Promise<UnitLockDto[]> {
    return this.unitLockService.listForWorkspace(workspaceId, sessionId);
  }

  /** Takes the lock of the unit, or confirms that the session holds it. 423 names the holder otherwise. */
  @Post(':unit_id/lock')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WriteAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiParam({ name: 'unit_id', type: Number })
  @ApiCreatedResponse({ type: UnitLockDto })
  @ApiResponse({ status: 423, description: 'Another session is editing the unit; the body names it.' })
  @ApiForbiddenResponse({ description: 'No write privileges in the workspace.' })
  @ApiTags('workspace unit lock')
  async acquire(
    @Param('workspace_id', ParseIntPipe) workspaceId: number,
    @Param('unit_id', ParseIntPipe) unitId: number,
    @UserId() userId: number,
    @SessionId() sessionId: string
  ): Promise<UnitLockDto> {
    return this.unitLockService.acquire(unitId, userId, sessionId, workspaceId);
  }

  /** Gives the session's lock of the unit back. Does nothing when the session holds none. */
  @Delete(':unit_id/lock')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WorkspaceAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiParam({ name: 'unit_id', type: Number })
  @ApiOkResponse({ description: 'The session holds no lock of the unit any more.' })
  @ApiTags('workspace unit lock')
  async release(
    @Param('unit_id', ParseIntPipe) unitId: number,
    @SessionId() sessionId: string
  ): Promise<void> {
    await this.unitLockService.release(unitId, sessionId);
  }
}
