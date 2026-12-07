import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query, Res,
  StreamableFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse, ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
  ApiTags
} from '@nestjs/swagger';
import {
  WorkspaceFullDto,
  RequestReportDto,
  WorkspaceSettingsDto,
  UnitDownloadSettingsDto,
  UsersInWorkspaceDto, UserWorkspaceFullDto, GroupNameDto, RenameGroupNameDto, NameDto
} from '@studio-lite-lib/api-dto';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { WorkspaceService } from '../services/workspace.service';
import { WorkspaceImportService } from '../services/workspace-import.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkspaceId } from '../decorators/workspace.decorator';
import { UnitDownloadClass } from '../classes/unit-download.class';
import { UnitService } from '../services/unit.service';
import { UnitMetadataService } from '../services/unit-metadata.service';
import { UnitDefinitionService } from '../services/unit-definition.service';
import { VeronaModulesService } from '../services/verona-modules.service';
import { SettingService } from '../services/setting.service';
import { UsersService } from '../services/users.service';
import { UnitCommentService } from '../services/unit-comment.service';
import { UnitRichNoteService } from '../services/unit-rich-note.service';
import { ResourcePackageService } from '../services/resource-package.service';
import { ReadOrGroupAdminAccessGuard } from '../guards/read-or-group-admin-access.guard';
import { WorkspaceGuard } from '../guards/workspace.guard';
import { IsWorkspaceGroupAdminGuard } from '../guards/is-workspace-group-admin.guard';
import { ManageOrGroupAdminAccessGuard } from '../guards/manage-or-group-admin-access.guard';

/**
 * `workspaces/:workspace_id` -- the workspace itself: reading it, its people and its unit groups,
 * exporting its units, renaming it, and setting its drop box and its settings.
 *
 * The units in it have their own controller ({@link WorkspaceUnitController}), as do its reviews,
 * comments, notes and items. What is decided here is the frame around them.
 *
 * The guards are not uniform, and each says who the route is for: reading and exporting also admit
 * the group admin, changing unit groups takes manage access, and the settings -- which decide the
 * modules and metadata profiles of every unit in the workspace -- are the group admin's alone.
 */
@Controller('workspaces/:workspace_id')
export class WorkspaceController {
  constructor(
    private workspaceService: WorkspaceService,
    private workspaceImportService: WorkspaceImportService,
    private unitService: UnitService,
    private unitMetadataService: UnitMetadataService,
    private unitDefinitionService: UnitDefinitionService,
    private unitCommentService: UnitCommentService,
    private veronaModuleService: VeronaModulesService,
    private settingService: SettingService,
    private unitRichNoteService: UnitRichNoteService,
    private usersService: UsersService,
    private resourcePackageService: ResourcePackageService
  ) {}

  /**
   * The workspace -- or, with `download`, a zip of its units in the XML format, whose settings
   * come along as a JSON string in the query. The studio exports through
   * {@link downloadSelectedUnits}, with the settings in the body; this way stays for the method team
   * (API test 78).
   */
  @Get()
  @UseGuards(JwtAuthGuard, ReadOrGroupAdminAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'Forbidden.' })
  @ApiForbiddenResponse({ description: 'User has no privileges in the workspace.' })
  @ApiNotFoundResponse({
    description: 'The requested workspace_id does not exist. Only administrators get this; anyone else gets 403.'
  })
  @ApiQuery({
    name: 'download',
    type: Boolean,
    required: false
  })
  @ApiQuery({
    name: 'settings',
    type: String,
    required: false
  })
  @ApiTags('workspace')
  async find(
    @WorkspaceId() workspaceId: number,
    @Query('download') download: boolean,
    @Query('settings') settings: string,
    @Res({ passthrough: true }) res: Response
  ): Promise<WorkspaceFullDto | StreamableFile> {
    if (download) {
      let unitDownloadSettings: UnitDownloadSettingsDto;
      try {
        unitDownloadSettings = JSON.parse(settings);
      } catch {
        throw new BadRequestException('Invalid settings JSON');
      }
      return this.downloadUnits(workspaceId, unitDownloadSettings, 'xml', 'text/html', res);
    }
    return this.workspaceService.findOne(workspaceId);
  }

  /**
   * The export of {@link find}, with the settings in the body: in XML when they ask for it, in JSON
   * otherwise, each sent as before. A POST although it changes nothing -- what it needs is a request
   * body. The XML export took the query, into which a large selection did not fit (#2333).
   */
  @Post('download-units')
  @UseGuards(JwtAuthGuard, ReadOrGroupAdminAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiBody({ type: UnitDownloadSettingsDto })
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'Forbidden.' })
  @ApiForbiddenResponse({ description: 'User has no privileges in the workspace.' })
  @ApiTags('workspace')
  async downloadSelectedUnits(
    @WorkspaceId() workspaceId: number,
    @Body() settings: UnitDownloadSettingsDto,
    @Res({ passthrough: true }) res: Response
  ): Promise<StreamableFile> {
    return settings?.exportFormat === 'xml' ?
      this.downloadUnits(workspaceId, settings, 'xml', 'text/html', res) :
      this.downloadUnits(workspaceId, settings, 'json', 'application/zip', res);
  }

  /** The zip of the workspace's units in the given format, sent as an attachment of the given type. */
  private async downloadUnits(
    workspaceId: number,
    settings: UnitDownloadSettingsDto,
    exportFormat: 'xml' | 'json',
    contentType: string,
    res: Response
  ): Promise<StreamableFile> {
    const file = await UnitDownloadClass.get(
      workspaceId,
      this.unitService,
      this.unitMetadataService,
      this.unitDefinitionService,
      this.unitCommentService,
      this.veronaModuleService,
      this.settingService,
      this.unitRichNoteService,
      settings,
      exportFormat,
      this.resourcePackageService
    );
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': 'attachment; filename="studio-export-units.zip"'
    });
    return new StreamableFile(file as unknown as Uint8Array);
  }

  @Get('users/:user_id')
  @UseGuards(JwtAuthGuard, ReadOrGroupAdminAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiParam({ name: 'user_id', type: Number })
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'No privileges in the workspace.' })
  @ApiNotFoundResponse({ description: 'User_id not found' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace')
  async findByUser(@WorkspaceId() workspaceId: number,
    @Param('user_id') userId: number
  ): Promise<UserWorkspaceFullDto> {
    return this.workspaceService.findOneByUser(workspaceId, userId);
  }

  @Get('users')
  @UseGuards(JwtAuthGuard, WorkspaceGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'No privileges in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace')
  async findUsers(@WorkspaceId() workspaceId: number): Promise<UsersInWorkspaceDto> {
    return this.usersService.findAllWorkspaceUsers(workspaceId);
  }

  @Get('groups')
  @UseGuards(JwtAuthGuard, WorkspaceGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'No privileges in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error.' })
  @ApiTags('workspace')
  async findGroups(@WorkspaceId() workspaceId: number): Promise<string[]> {
    return this.workspaceService.findAllWorkspaceGroups(workspaceId);
  }

  /**
   * Creates, renames or removes a unit group; the body's `operation` says which, and the method's
   * name says only the last of the three. A group is not a table of its own -- it is a name in the
   * workspace settings and the same name on each unit -- so every one of the three writes both
   * sides, and removing a group leaves its units with no group rather than deleting them.
   */
  @Patch('group-name')
  @UseGuards(JwtAuthGuard, ManageOrGroupAdminAccessGuard)
  @ApiBearerAuth()
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'No privileges in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiTags('workspace')
  async deleteUnitGroup(
    @WorkspaceId() workspaceId: number,
    @Body() body: GroupNameDto | RenameGroupNameDto
  ) {
    return this.workspaceService.patchGroupName(workspaceId, body);
  }

  @Post()
  @UseGuards(JwtAuthGuard, ManageOrGroupAdminAccessGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @UseInterceptors(FilesInterceptor('files'))
  @ApiTags('workspace')
  @ApiCreatedResponse({
    type: RequestReportDto
  })
  @ApiForbiddenResponse({ description: 'Forbidden. No sufficient privileges to upload units in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  async addUnitFiles(@WorkspaceId() workspaceId: number,
    @UploadedFiles() files): Promise<RequestReportDto> {
    return this.workspaceImportService.uploadFiles(workspaceId, files);
  }

  @Patch('settings')
  @UseGuards(JwtAuthGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'No privileges in the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiTags('workspace')
  async patchSettings(@WorkspaceId() workspaceId: number,
    @Body() workspaceSetting: WorkspaceSettingsDto) {
    return this.workspaceService.patchSettings(workspaceId, workspaceSetting);
  }

  // Renaming and choosing the drop box are group administration -- the frontend offers both only
  // in the group-admin area. They used to ask WorkspaceGuard alone, which every member passes,
  // down to a commenter (#1715). WorkspaceGuard stays in front so that a workspace which does not
  // exist is refused before the group is looked up.
  @Patch('name')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'No group-admin privileges for the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiTags('workspace')
  async patchName(@WorkspaceId() workspaceId: number, @Body() body: NameDto) {
    return this.workspaceService.patchName(workspaceId, body.name);
  }

  @Patch('drop-box')
  @UseGuards(JwtAuthGuard, WorkspaceGuard, IsWorkspaceGroupAdminGuard)
  @ApiBearerAuth()
  @ApiOkResponse()
  @ApiForbiddenResponse({ description: 'No group-admin privileges for the workspace.' })
  @ApiInternalServerErrorResponse({ description: 'Internal error. ' })
  @ApiParam({ name: 'workspace_id', type: Number })
  @ApiTags('workspace')
  async patchDropBox(@WorkspaceId() workspaceId: number, @Body('dropBoxId') dropBoxId: number) {
    return this.workspaceService.patchDropBoxId(workspaceId, dropBoxId);
  }
}
