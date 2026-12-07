import { ApiProperty } from '@nestjs/swagger';
import { AccessLevel } from '@studio-lite/shared-code';

export class WorkspaceDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  name!: string;

  // An enum from another file reaches the decorator metadata as Object, so the type is named (#1658)
  @ApiProperty({ type: Number })
  userAccessLevel!: AccessLevel;
}
