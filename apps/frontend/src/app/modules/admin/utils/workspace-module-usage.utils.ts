import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { compareText } from '@studio-lite/shared-code';
import {
  compareModuleVersionColumns, ModuleKind, ModuleVersionColumn, moduleVersionColumn
} from '../../workspace/utils/module-usage.utils';
import { ModuleVersion } from '../../workspace/utils/newer-module.utils';

/** A workspace, its group and its units per version in use. */
export interface WorkspaceModuleCounts {
  id: number;
  name: string;
  groupId: number;
  /** the routes its settings hide */
  hiddenRoutes: string[];
  /** its units in each column, all 0 for a workspace without units */
  counts: number[];
}

export interface WorkspaceModuleUsage {
  columns: ModuleVersionColumn[];
  /** by the id of their group, then by name: the workspaces of a group stand together */
  workspaces: WorkspaceModuleCounts[];
  units: number;
  /** the units with an older version than one installed, or with one not installed */
  outdated: number;
}

const REPORT_FIELD: Record<ModuleKind, 'editors' | 'players' | 'schemers'> = {
  editor: 'editors', player: 'players', schemer: 'schemers'
};

/** Whether a unit of the report names a module of the kind, as its counts tell it. */
export function namesModule(report: WorkspaceReportDto[], kind: ModuleKind): boolean {
  return report.some(workspace => Object.entries(workspace[REPORT_FIELD[kind]])
    .some(([key, count]) => !!key && count > 0));
}

/**
 * Which versions of one kind of module the units of all workspaces use, per workspace, from the counts of the
 * workspace report: a column per version in use, ordered as on the overview of a workspace, a row per workspace,
 * by the id of its group, then by name; a workspace without units has a row without numbers. Keys that open with the
 * same installed version are one column. The report counts a unit without a schemer whether it needs one or not, so
 * no schemer is plain here, not a warning as on the overview, which can tell. Without the installed modules, no
 * version can be told older or missing: the workspaces are listed without columns.
 */
export function workspaceModuleUsage(
  report: WorkspaceReportDto[],
  kind: ModuleKind,
  installed: Record<string, ModuleVersion> | null
): WorkspaceModuleUsage {
  const field = REPORT_FIELD[kind];
  const counted = installed ?
    report.filter(workspace => Object.values(workspace[field]).some(count => count > 0)) :
    [];
  // a workspace names few versions, and the workspaces share most of them: each key is looked up once
  const columnOfKey = new Map<string, ModuleVersionColumn>();
  counted.forEach(workspace => Object.keys(workspace[field]).forEach(key => {
    if (columnOfKey.has(key)) return;
    const column = moduleVersionColumn(key, installed ?? {}, kind);
    columnOfKey.set(key, kind === 'schemer' && column.status === 'none' ? { ...column, tone: 'plain' } : column);
  }));
  const columns = [...new Map([...columnOfKey.values()].map(column => [column.key, column])).values()]
    .sort(compareModuleVersionColumns);
  const place = new Map(columns.map((column, index) => [column.key, index]));
  const placeOfKey = (key: string): number => place.get(columnOfKey.get(key)?.key ?? '') ?? 0;

  const workspaces = report.map(workspace => {
    // two keys of one workspace may fall into one column: its units there are added up
    const counts = columns.map(() => 0);
    Object.entries(workspace[field]).forEach(([key, count]) => {
      if (count > 0 && columns.length) counts[placeOfKey(key)] += count;
    });
    return {
      id: workspace.workspaceId,
      name: workspace.workspaceName,
      groupId: workspace.groupId,
      hiddenRoutes: workspace.hiddenRoutes,
      counts
    };
  }).sort((a, b) => a.groupId - b.groupId || compareText(a.name, b.name));

  const total = (statuses: string[]) => workspaces
    .reduce((sum, { counts }) => sum + counts
      .filter((_, index) => statuses.includes(columns[index].status))
      .reduce((cellSum, count) => cellSum + count, 0), 0);
  return {
    columns,
    workspaces,
    units: total(['current', 'older', 'missing', 'none']),
    outdated: total(['older', 'missing'])
  };
}
