import { AccessLevel } from '@studio-lite/shared-code';
import { WorkspaceDto } from '@studio-lite-lib/api-dto';

export class WorkspaceChecked {
  id: number;
  name: string;
  isChecked: boolean;
  accessLevel: AccessLevel;

  constructor(workspaceDto: WorkspaceDto) {
    this.id = workspaceDto.id;
    this.name = workspaceDto.name;
    this.isChecked = false;
    this.accessLevel = AccessLevel.Guest;
  }
}
