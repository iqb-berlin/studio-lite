import { ApiProperty } from '@nestjs/swagger';
import { AssignedWorkspaceDto } from './assigned-workspace.dto';

/**
 * The workspaces one user is assigned to, for the administrators' user list (#942). An
 * administrator's access to every workspace without an assignment is not among them.
 */
export class UserWorkspacesDto {
  @ApiProperty()
  userId!: number;

  @ApiProperty({ type: [AssignedWorkspaceDto] })
  workspaces!: AssignedWorkspaceDto[];
}
