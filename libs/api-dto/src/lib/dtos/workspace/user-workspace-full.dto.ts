import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccessLevel } from '@studio-lite/shared-code';
import { WorkspaceSettingsDto } from './workspace-settings.dto';

export class UserWorkspaceFullDto {
  @ApiProperty()
  id!: number;

  @ApiProperty({ example: 'VERA2002' })
  name?: string;

  @ApiProperty({ example: 463 })
  groupId?: number;

  @ApiProperty({ example: 'Hörverstehen' })
  groupName?: string;

  // An enum from another file reaches the decorator metadata as Object, so the type is named (#1658)
  @ApiProperty({ type: Number })
  userAccessLevel!: AccessLevel;

  /** The workspace units from here are submitted to; null where there is none the server accepts (#1805). */
  @ApiProperty()
  dropBoxId!: number | null;

  /** Its name, shown beside the button that submits to it (#2232). */
  @ApiPropertyOptional({ example: 'Abgabe Mathematik' })
  dropBoxName?: string;

  @ApiProperty()
  settings?: WorkspaceSettingsDto;
}
