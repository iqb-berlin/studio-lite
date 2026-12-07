import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse, ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags, ApiForbiddenResponse
} from '@nestjs/swagger';
import {
  CreateUnitRichNoteDto,
  UnitRichNotesDto,
  UpdateUnitRichNoteDto, UpdateUnitRichNoteUnitItemsDto
} from '@studio-lite-lib/api-dto';
import { UnitRichNoteService } from '../services/unit-rich-note.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkspaceGuard } from '../guards/workspace.guard';
import { ReadOrGroupAdminAccessGuard } from '../guards/read-or-group-admin-access.guard';
import { WriteOrGroupAdminAccessGuard } from '../guards/write-or-group-admin-access.guard';
import { UnitId } from '../decorators/unit-id.decorator';
import { ItemRichNoteService } from '../services/item-rich-note.service';
import { UnitInWorkspaceGuard } from '../guards/unit-in-workspace.guard';
import { RichNoteInUnitGuard } from '../guards/rich-note-in-unit.guard';
import { UnitLockHeldOrFreeGuard } from '../guards/unit-lock-held-or-free.guard';

/**
 * `workspaces/:workspace_id/units/:unit_id/rich-notes` -- the formatted notes on a unit, and which
 * items each of them is about (`:note_id/items`).
 *
 * Reading and writing both let the group admin through, so someone administering the workspace
 * from outside can read and correct notes without being assigned to it.
 *
 * Every route first holds the unit to the workspace of the path ({@link UnitInWorkspaceGuard},
 * #1775). Every route on a single note then asks {@link RichNoteInUnitGuard}, last, whether the
 * note belongs to that unit (#1778). Either way a mismatch is answered with a 404.
 */
@Controller('workspaces/:workspace_id/units/:unit_id/rich-notes')
export class WorkspaceUnitRichNoteController {
  constructor(
    private unitRichNoteService: UnitRichNoteService,
    private itemRichNoteService: ItemRichNoteService
  ) {}

  @Get()
  @UseGuards(JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, ReadOrGroupAdminAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse({ description: 'Rich notes for unit retrieved successfully.' })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace unit rich note')
  async findNotes(@Param('unit_id', ParseIntPipe) unitId: number): Promise<UnitRichNotesDto> {
    return this.unitRichNoteService.findNotes(unitId);
  }

  /** How many notes the unit has, without the notes -- for the technical validation (#2135). */
  @Get('count')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, ReadOrGroupAdminAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse({ description: 'The number of rich notes of the unit.', type: Number })
  @ApiForbiddenResponse({ description: 'No privileges in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace unit rich note')
  async countNotes(@Param('unit_id', ParseIntPipe) unitId: number): Promise<number> {
    return this.unitRichNoteService.countNotes(unitId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, WorkspaceGuard, UnitInWorkspaceGuard, WriteOrGroupAdminAccessGuard, UnitLockHeldOrFreeGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiCreatedResponse({
    description: 'Sends back the id of the new rich note in database',
    type: Number
  })
  @ApiForbiddenResponse({ description: 'No write privileges in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace unit rich note')
  async createNote(
    @Param('unit_id', ParseIntPipe) unitId: number,
    @Body() createUnitRichNoteDto: CreateUnitRichNoteDto
  ) {
    // The unit is the one of the path, which UnitInWorkspaceGuard has held to the workspace. The
    // body's unitId used to be saved as sent, and could name a unit of any other workspace (#1775).
    return this.unitRichNoteService.createNote({ ...createUnitRichNoteDto, unitId });
  }

  @Patch(':id')
  @UseGuards(
    JwtAuthGuard,
    WorkspaceGuard,
    UnitInWorkspaceGuard,
    WriteOrGroupAdminAccessGuard,
    RichNoteInUnitGuard,
    UnitLockHeldOrFreeGuard
  )
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse({ description: 'Rich note successfully updated.' })
  @ApiNotFoundResponse({ description: 'Rich note not found.' })
  @ApiForbiddenResponse({ description: 'Not authorized to update rich note.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace unit rich note')
  async patchNote(@Param('id', ParseIntPipe) id: number, @Body() note: UpdateUnitRichNoteDto) {
    return this.unitRichNoteService.patchNote(id, note);
  }

  @Patch(':note_id/items')
  @UseGuards(
    JwtAuthGuard,
    WorkspaceGuard,
    UnitInWorkspaceGuard,
    WriteOrGroupAdminAccessGuard,
    RichNoteInUnitGuard,
    UnitLockHeldOrFreeGuard
  )
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiParam({ name: 'unit_id', type: Number })
  @ApiParam({ name: 'note_id', type: Number })
  @ApiOkResponse({ description: 'Rich note item connections for successfully updated.' })
  @ApiNotFoundResponse({ description: 'Rich note item connections not found.' })
  @ApiForbiddenResponse({ description: 'Not authorized to update rich note item connections.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  async patchNoteItems(@Param('note_id', ParseIntPipe) noteId: number,
    @UnitId() unitId: number,
    @Body() connections: UpdateUnitRichNoteUnitItemsDto) {
    return this.itemRichNoteService.updateNoteItems(unitId, noteId, connections.itemReferences);
  }

  @Delete(':id')
  @UseGuards(
    JwtAuthGuard,
    WorkspaceGuard,
    UnitInWorkspaceGuard,
    WriteOrGroupAdminAccessGuard,
    RichNoteInUnitGuard,
    UnitLockHeldOrFreeGuard
  )
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse({ description: 'Rich note successfully deleted.' })
  @ApiNotFoundResponse({ description: 'Rich note not found.' })
  @ApiForbiddenResponse({ description: 'Not authorized to delete rich note.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace unit rich note')
  async removeNote(@Param('id', ParseIntPipe) id: number) {
    return this.unitRichNoteService.removeNote(id);
  }
}
