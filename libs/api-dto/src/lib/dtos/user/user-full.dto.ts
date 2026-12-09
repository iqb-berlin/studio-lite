import { ApiProperty } from '@nestjs/swagger';
import { UserSessionInfoDto } from './user-session-info.dto';
import { UserActivityStatus } from './user-activity-status';

export class UserFullDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  name?: string;

  @ApiProperty()
  isAdmin?: boolean;

  @ApiProperty()
  description?: string;

  @ApiProperty()
  password?: string;

  @ApiProperty()
  email?: string;

  @ApiProperty()
  lastName?: string;

  @ApiProperty()
  firstName?: string;

  @ApiProperty()
  emailPublishApproved?: boolean;

  @ApiProperty()
  lastActivity?: Date;

  @ApiProperty()
  isLoggedIn?: boolean;

  @ApiProperty({ required: false, enum: ['active', 'passive', 'inactive', 'orphaned'] })
  activityStatus?: UserActivityStatus;

  @ApiProperty({ type: [UserSessionInfoDto] })
  sessions?: UserSessionInfoDto[];

  // Only for administrators: a group admin may read the list, but not learn how many workspaces an
  // account has in other groups (#2441).
  @ApiProperty({
    required: false,
    description: 'The workspaces the user is assigned to, as GET users/{id}/workspaces lists them. ' +
      'Only in the answer to an administrator.'
  })
  workspaceCount?: number;
}
