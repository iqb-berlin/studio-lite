import { ApiProperty } from '@nestjs/swagger';
import { AccessLevel } from '@studio-lite/shared-code';
import { WorkspaceSettingsDto } from './workspace-settings.dto';

export class UsersWorkspaceInListDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: 463 })
  groupId!: number;

  @ApiProperty()
  dropBoxId!: number;

  // An enum from another file reaches the decorator metadata as Object, so the type is named (#1658)
  @ApiProperty({ type: Number })
  userAccessLevel!: AccessLevel;

  @ApiProperty()
  unitsCount!: number;

  @ApiProperty()
  settings?: WorkspaceSettingsDto;
}
