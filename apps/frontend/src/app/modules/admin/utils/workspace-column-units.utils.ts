import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { compareText } from '@studio-lite/shared-code';
import { ModuleKind, moduleVersionColumn } from '../../workspace/utils/module-usage.utils';
import { ModuleVersion } from '../../workspace/utils/newer-module.utils';
import { UnitLink } from '../../workspace/models/unit-link.interface';

/**
 * The units of a workspace behind one number of the module table of the admin page: those whose module of the kind
 * falls into the column `columnKey`, as `workspaceModuleUsage` put the report's counts into columns, by key. The
 * report counts modules, not units, so the units are asked for only when a number is clicked.
 */
export function columnUnits(
  units: UnitInListDto[],
  overview: UnitOverviewDto[],
  kind: ModuleKind,
  installed: Record<string, ModuleVersion>,
  columnKey: string
): UnitLink[] {
  // the units share few keys: each is looked up once
  const columnOfKey = new Map<string, string>();
  const inColumn = (key: string): boolean => {
    if (!columnOfKey.has(key)) columnOfKey.set(key, moduleVersionColumn(key, installed, kind).key);
    return columnOfKey.get(key) === columnKey;
  };
  const moduleOf = new Map(overview.map(unit => [unit.id, unit[kind]]));
  return units
    .filter(unit => moduleOf.has(unit.id) && inColumn(moduleOf.get(unit.id) ?? ''))
    .map(({ id, key, name }) => ({ id, key, name }))
    .sort((a, b) => compareText(a.key, b.key));
}
