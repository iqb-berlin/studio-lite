import { Pipe, PipeTransform } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { AssignedWorkspaceDto } from '@studio-lite-lib/api-dto';

export const WORKSPACES_SHOWN = 15;

export interface UserWorkspacesSummary {
  count: number;
  // "Group: workspace – role", one per line, in the order the API sends them: by group, then name;
  // past WORKSPACES_SHOWN, a last line counts the rest.
  tooltip: string;
}

/**
 * What the user list shows of the workspaces an account is assigned to: how many, and on hover
 * which, with the role in each (#942). `null` while they are not known -- not loaded, or failed to
 * load -- so that no account looks like one without a workspace for that reason alone.
 *
 * Pure, though it translates: a change of language loads the page anew.
 */
@Pipe({
  name: 'userWorkspacesSummary',
  standalone: true
})
export class UserWorkspacesSummaryPipe implements PipeTransform {
  constructor(private translateService: TranslateService) {}

  transform(
    userId: number,
    workspacesByUser: ReadonlyMap<number, AssignedWorkspaceDto[]> | null
  ): UserWorkspacesSummary | null {
    if (!workspacesByUser) return null;
    const workspaces = workspacesByUser.get(userId) ?? [];
    const lines = workspaces.slice(0, WORKSPACES_SHOWN).map(workspace => {
      const role = this.translateService.instant(`access-rights.access-level-${workspace.accessLevel}`);
      return `${workspace.groupName}: ${workspace.name} – ${role}`;
    });
    const more = workspaces.length - lines.length;
    if (more) lines.push(this.translateService.instant('user.workspaces-more', { count: more }));
    return { count: workspaces.length, tooltip: lines.join('\n') };
  }
}
