import {
  UsersWorkspaceInListDto, WorkspaceDto, WorkspaceGroupDto, WorkspaceReportDto
} from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../services/workspace.service';
import { UnitService, WorkspaceUnitSummary } from '../services/unit.service';

/**
 * Whether a workspace of `findAllGroupwise` comes with its settings. It is typed `WorkspaceDto`, but filled from the
 * list of workspaces, which holds them.
 */
const withSettings = (
  workspace: WorkspaceDto
): workspace is WorkspaceDto & Pick<UsersWorkspaceInListDto, 'settings'> => 'settings' in workspace;

/**
 * The report over the workspaces of a group, or of all groups: per workspace its units, their newest
 * change and how many of them use which editor, player and schemer. The interface turns it into an
 * Excel file in its own language (#2181). The database counts the units; loading them for the count
 * took the whole installation into memory and its connections with it (#2288).
 */
export class WorkspaceReportClass {
  /** The workspaces of the group `workspaceGroupId`; 0 stands for every group. */
  static async build(
    workspaceService: WorkspaceService,
    unitService: UnitService,
    workspaceGroupId: number
  ): Promise<WorkspaceReportDto[]> {
    const groups = (await workspaceService.findAllGroupwise())
      .filter(group => workspaceGroupId === 0 || group.id === workspaceGroupId);
    const summaries = await unitService.summarizeByWorkspace(
      groups.flatMap(group => group.workspaces.map(workspace => workspace.id))
    );
    return groups.flatMap(group => group.workspaces.map(workspace => WorkspaceReportClass.row(
      group, workspace, summaries.get(workspace.id)
    )));
  }

  /** A workspace without units has no summary: no count, no change, no module. */
  private static row(
    group: WorkspaceGroupDto,
    workspace: WorkspaceDto,
    summary: WorkspaceUnitSummary | undefined
  ): WorkspaceReportDto {
    return {
      groupId: group.id,
      groupName: group.name,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      lastChange: summary?.lastChange ? new Date(summary.lastChange).toISOString() : null,
      unitCount: summary?.unitCount ?? 0,
      hiddenRoutes: (withSettings(workspace) && workspace.settings?.hiddenRoutes) || [],
      editors: summary?.editors ?? {},
      players: summary?.players ?? {},
      schemers: summary?.schemers ?? {}
    };
  }
}
