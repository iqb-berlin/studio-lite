import { compareText } from '@studio-lite/shared-code';
import { WorkspaceModuleCounts, WorkspaceModuleGroup } from './workspace-module-usage.utils';

/** The column the table is sorted by: `id`, `name`, `groupId`, or `v:<index>` for a version column by its place. */
export interface WorkspaceModuleSort {
  active: string;
  direction: 'asc' | 'desc' | '';
}

export interface WorkspaceModulePageQuery {
  /** shows only the workspaces whose name contains it, case ignored */
  filter: string;
  sort: WorkspaceModuleSort;
  pageIndex: number;
  pageSize: number;
}

export interface WorkspaceModulePage {
  /** the workspaces the filter lets through, on all pages */
  length: number;
  /** the groups on the page, each with its workspaces there */
  groups: WorkspaceModuleGroup[];
}

const byName = (a: WorkspaceModuleCounts, b: WorkspaceModuleCounts): number => compareText(a.name, b.name);

/** How two workspaces of a group compare in the column sorted by; 0 for a column that orders the groups only. */
function compareWorkspaces(active: string): (a: WorkspaceModuleCounts, b: WorkspaceModuleCounts) => number {
  if (active === 'id') return (a, b) => a.id - b.id;
  if (active === 'name') return byName;
  if (active.startsWith('v:')) {
    const column = Number(active.slice(2));
    return (a, b) => (a.counts[column] ?? 0) - (b.counts[column] ?? 0);
  }
  return () => 0;
}

/**
 * One page of the module table of the workspaces tab. The filter goes first, then the order: the workspaces are
 * sorted within their group by the column sorted by, and the groups stay ordered by name -- by id where the group's
 * id is sorted by. A page holds `pageSize` workspaces; a group that runs over into the next page is headed there
 * again.
 */
export function workspaceModulePage(
  groups: WorkspaceModuleGroup[],
  {
    filter, sort, pageIndex, pageSize
  }: WorkspaceModulePageQuery
): WorkspaceModulePage {
  const text = filter.trim().toLowerCase();
  const factor = sort.direction === 'desc' ? -1 : 1;
  const sorting = sort.direction !== '';
  const compare = compareWorkspaces(sorting ? sort.active : '');
  const ordered = groups
    .map(group => ({
      ...group,
      // equal in the column sorted by, or with no column sorted by, the workspaces stand by name
      workspaces: group.workspaces
        .filter(workspace => !text || workspace.name.toLowerCase().includes(text))
        .sort((a, b) => factor * compare(a, b) || byName(a, b))
    }))
    .filter(group => group.workspaces.length > 0);
  if (sorting && sort.active === 'groupId') ordered.sort((a, b) => factor * (a.groupId - b.groupId));

  const rows = ordered.flatMap(group => group.workspaces.map(workspace => ({ group, workspace })));
  const onPage = rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
  const pageGroups = onPage.reduce((page, { group, workspace }) => {
    const last = page[page.length - 1];
    if (last && last.groupId === group.groupId) {
      last.workspaces.push(workspace);
    } else {
      page.push({ groupId: group.groupId, groupName: group.groupName, workspaces: [workspace] });
    }
    return page;
  }, [] as WorkspaceModuleGroup[]);
  return { length: rows.length, groups: pageGroups };
}
