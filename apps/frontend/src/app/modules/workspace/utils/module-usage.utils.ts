import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { compareText, VeronaModuleFactory } from '@studio-lite/shared-code';
import { isLater } from '../../../utils/module-versions.utils';
import { UnitTableColumn, UnitTableTone } from '../models/unit-table.interface';
import { ModuleVersion, newestStableAfter } from './newer-module.utils';

export type ModuleKind = 'editor' | 'player' | 'schemer';

/**
 * How a version in use stands to the ones installed: the newest stable one, or one a later stable version
 * of the same module is installed for, or one that is not installed, or no module at all.
 */
export type ModuleVersionStatus = 'current' | 'older' | 'missing' | 'none';

/** A version in use, and how it stands. */
export interface ModuleVersionColumn extends UnitTableColumn {
  /** the installed key the units open with; where none is installed, the key they name; '' for none named */
  key: string;
  /** the version by name, as the module selection shows it; the key where it is not installed */
  label: string;
  status: ModuleVersionStatus;
}

/** The units of a unit group, per version in use. */
export interface ModuleUsageRow {
  /** the unit group, '' for the units without one */
  group: string;
  /** the units of the group in each column, in the order of the unit list */
  cells: UnitInListDto[][];
}

export interface ModuleUsage {
  columns: ModuleVersionColumn[];
  rows: ModuleUsageRow[];
  units: number;
  /** the units with an older version than one installed, or with one not installed: those to be updated */
  outdated: number;
}

/**
 * The newest version is good, an older one plain. No module, or one not installed, weighs as the unit check weighs
 * it: without its player a unit is not shown, an error; without its editor or schemer it cannot be edited, a
 * warning (#2265).
 */
const toneOf = (status: ModuleVersionStatus, kind: ModuleKind): UnitTableTone => {
  if (status === 'current') return 'good';
  if (status === 'older') return 'plain';
  return kind === 'player' ? 'alert' : 'warning';
};

/** Whether the unit check asks a unit for a module of the kind: a schemer only where it names one or needs one. */
export const asksForModule = (unit: UnitOverviewDto, kind: ModuleKind): boolean => (
  kind !== 'schemer' || !!unit.schemer || unit.codingNeeded
);

/**
 * The version a unit's key opens with, as the unit check finds it: the key itself or a later minor version
 * (`getBestMatch`). Older where a later stable version of the module is installed, whatever it reads: what
 * the unit check names fits the unit as well, which needs its definition (#2199).
 */
export function moduleVersionColumn(
  key: string,
  installed: Record<string, ModuleVersion>,
  kind: ModuleKind
): ModuleVersionColumn {
  const versionColumn = (columnKey: string, label: string, status: ModuleVersionStatus): ModuleVersionColumn => ({
    key: columnKey, label, status, tone: toneOf(status, kind)
  });
  if (!key) return versionColumn('', '', 'none');
  const installedKey = VeronaModuleFactory.getBestMatch(key, Object.keys(installed));
  if (!installedKey) return versionColumn(key, key, 'missing');
  return versionColumn(
    installedKey,
    installed[installedKey].nameAndVersion,
    newestStableAfter(installedKey, installed, () => true) ? 'older' : 'current'
  );
}

/** The versions in the order the studio lists modules in, no module last. */
export function compareModuleVersionColumns(a: ModuleVersionColumn, b: ModuleVersionColumn): number {
  if (!a.key || !b.key) return Number(!a.key) - Number(!b.key);
  if (isLater(a.key, b.key)) return 1;
  return isLater(b.key, a.key) ? -1 : 0;
}

/**
 * Which versions of one kind of module the units of a workspace use, per unit group: a column per version in
 * use, from the oldest to the newest, a row per group with units in the order of the unit list. A unit the
 * modules are not yet known of is left out; they are asked for again when the list changes. So is a unit
 * without a schemer that surely needs none, as the unit check asks none of it (#2135).
 */
export function moduleUsage(
  unitList: Record<string, UnitInListDto[]>,
  overview: UnitOverviewDto[],
  kind: ModuleKind,
  installed: Record<string, ModuleVersion>
): ModuleUsage {
  const keyOf = new Map(overview
    .filter(unit => asksForModule(unit, kind))
    .map(unit => [unit.id, unit[kind]]));
  const groups = Object.entries(unitList)
    .map(([group, units]) => ({ group, units: units.filter(unit => keyOf.has(unit.id)) }))
    .filter(({ units }) => units.length > 0)
    .sort((a, b) => compareText(a.group, b.group));
  const units = groups.flatMap(group => group.units);
  // the units of a workspace name few versions; each is looked up once
  const columnOfKey = new Map<string, ModuleVersionColumn>();
  const columnOfUnit = new Map(units.map(unit => {
    const key = keyOf.get(unit.id) ?? '';
    if (!columnOfKey.has(key)) columnOfKey.set(key, moduleVersionColumn(key, installed, kind));
    return [unit.id, columnOfKey.get(key) as ModuleVersionColumn];
  }));
  // two keys a unit names may open with the same installed version: one column
  const columns = [...new Map([...columnOfKey.values()].map(column => [column.key, column])).values()]
    .sort(compareModuleVersionColumns);
  return {
    columns,
    rows: groups.map(({ group, units: groupUnits }) => ({
      group,
      cells: columns.map(({ key }) => groupUnits.filter(unit => columnOfUnit.get(unit.id)?.key === key))
    })),
    units: units.length,
    outdated: [...columnOfUnit.values()].filter(({ status }) => status === 'older' || status === 'missing').length
  };
}
