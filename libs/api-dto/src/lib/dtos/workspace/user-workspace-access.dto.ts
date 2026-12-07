import { ApiProperty } from '@nestjs/swagger';
import { AccessLevel } from '@studio-lite/shared-code';

export class UserWorkspaceAccessDto {
  @ApiProperty()
  id!: number;

  // An enum from another file reaches the decorator metadata as Object, so the type is named (#1658)
  @ApiProperty({ type: Number })
  accessLevel!: AccessLevel;
}
