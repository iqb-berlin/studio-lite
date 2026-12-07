import { ApiProperty } from '@nestjs/swagger';
import { AccessLevel } from '@studio-lite/shared-code';
import { UserInListDto } from './user-in-list.dto';

export class WorkspaceUserInListDto extends UserInListDto {
  // An enum from another file reaches the decorator metadata as Object, so the type is named (#1658)
  @ApiProperty({ type: Number })
  workspaceAccessLevel!: AccessLevel;
}
