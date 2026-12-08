import { ApiProperty } from '@nestjs/swagger';
import { AccessLevel } from '@studio-lite/shared-code';

/** A workspace a user is assigned to, with its group and the user's level in it. */
export class AssignedWorkspaceDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  groupId!: number;

  @ApiProperty()
  groupName!: string;

  // An enum from another file reaches the decorator metadata as Object, so the type is named (#1658)
  @ApiProperty({ type: Number })
  accessLevel!: AccessLevel;
}
