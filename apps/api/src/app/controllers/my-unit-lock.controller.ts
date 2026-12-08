import {
  Controller, Delete, Get, Param, ParseIntPipe, UseGuards
} from '@nestjs/common';
import {
  ApiBearerAuth, ApiOkResponse, ApiParam, ApiTags
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { UnitLockService } from '../services/unit-lock.service';
import { SessionId } from '../decorators/session-id.decorator';
import { BackgroundRequest } from '../decorators/background-request.decorator';

/**
 * `my-unit-locks` -- the edit locks the session holds, in whatever workspace (#2414). A tab gives its lock
 * back when it leaves the unit. A lock that no tab holds any more -- the tab was closed, or giving it back
 * failed -- would stay for as long as the session is active elsewhere in the studio, so the studio asks
 * for the session's locks and gives back those that none of its tabs holds.
 *
 * Both routes run in the background: the studio asks every minute, and that is no interaction of the
 * person, so it must not keep the session active.
 */
@Controller('my-unit-locks')
export class MyUnitLockController {
  constructor(private unitLockService: UnitLockService) {}

  /** The units whose locks the session holds. */
  @BackgroundRequest()
  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOkResponse({ type: [Number], description: 'The ids of the units whose locks the session holds.' })
  @ApiTags('unit lock')
  async findAll(@SessionId() sessionId: string): Promise<number[]> {
    return this.unitLockService.listForSession(sessionId);
  }

  /** Gives the session's lock of the unit back. Does nothing when the session holds none. */
  @BackgroundRequest()
  @Delete(':unit_id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'unit_id', type: Number })
  @ApiOkResponse({ description: 'The session holds no lock of the unit any more.' })
  @ApiTags('unit lock')
  async release(
    @Param('unit_id', ParseIntPipe) unitId: number,
    @SessionId() sessionId: string
  ): Promise<void> {
    await this.unitLockService.release(unitId, sessionId);
  }
}
