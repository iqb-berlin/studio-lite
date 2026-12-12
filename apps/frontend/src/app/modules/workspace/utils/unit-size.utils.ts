import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { compareText, UnitSizeLevels } from '@studio-lite/shared-code';
import { BytesPipe } from '@studio-lite-lib/iqb-components';
import { UnitTableColumn, UnitTableEntry, UnitTableRow } from '../models/unit-table.interface';
import { DefinitionSizeLevel, definitionSizeLevel } from './definition-size.utils';

/** A level of the size, or no definition to measure. */
export type UnitSizeColumnKey = DefinitionSizeLevel | 'none';

/** A level of the size, and where it begins as the settings say. */
export interface UnitSizeColumn extends UnitTableColumn {
  key: UnitSizeColumnKey;
  /** below or from which size, as its text and the size it names; null for the units without a definition */
  bound: { key: string; params: { size: string } } | null;
}

export interface UnitSizes {
  columns: UnitSizeColumn[];
  /** in each cell the largest unit first, with its size */
  rows: UnitTableRow[];
  units: number;
  /** the units from the level `large` on */
  large: number;
}

const KB = 1024;
const bytesPipe = new BytesPipe();

/**
 * The four levels, always, so that the steps between them show; where a level begins, an administrator sets in
 * the settings (#2229). Large units stand out in blue, not in red: a large unit works (#2197).
 */
const levelColumns = (levels: UnitSizeLevels): UnitSizeColumn[] => [
  {
    key: 'small',
    tone: 'plain',
    bound: { key: 'workspace-overview.size-below', params: { size: bytesPipe.transform(levels.mediumFromKb * KB) } }
  },
  {
    key: 'medium',
    tone: 'plain',
    bound: { key: 'workspace-overview.size-from', params: { size: bytesPipe.transform(levels.mediumFromKb * KB) } }
  },
  {
    key: 'large',
    tone: 'notice',
    bound: { key: 'workspace-overview.size-from', params: { size: bytesPipe.transform(levels.largeFromKb * KB) } }
  },
  {
    key: 'very-large',
    tone: 'notice',
    bound: {
      key: 'workspace-overview.size-from', params: { size: bytesPipe.transform(levels.veryLargeFromKb * KB) }
    }
  }
];

/**
 * How large the units of a workspace are, per unit group: a column per level of the size and, where there are
 * units without a definition, one for them; a row per group, in the order of the unit list. A unit the overview
 * does not know yet is left out; it is asked for again when the list changes.
 */
export function unitSizes(
  unitList: Record<string, UnitInListDto[]>,
  overview: UnitOverviewDto[],
  levels: UnitSizeLevels
): UnitSizes {
  const sizeOf = new Map(overview.map(unit => [unit.id, unit.definitionSize]));
  const groups = Object.entries(unitList)
    .map(([group, units]) => ({ group, units: units.filter(unit => sizeOf.has(unit.id)) }))
    .filter(({ units }) => units.length > 0)
    .sort((a, b) => compareText(a.group, b.group));
  const units = groups.flatMap(group => group.units);
  const columnOf = (unit: UnitInListDto): UnitSizeColumnKey => {
    const size = sizeOf.get(unit.id);
    return size ? definitionSizeLevel(size, levels) : 'none';
  };
  const columns = levelColumns(levels);
  if (units.some(unit => columnOf(unit) === 'none')) columns.push({ key: 'none', tone: 'plain', bound: null });
  const entryOf = (unit: UnitInListDto): UnitTableEntry => {
    const size = sizeOf.get(unit.id);
    return size ? { id: unit.id, key: unit.key, detail: bytesPipe.transform(size) } : { id: unit.id, key: unit.key };
  };
  const bySize = (a: UnitInListDto, b: UnitInListDto) => (sizeOf.get(b.id) ?? 0) - (sizeOf.get(a.id) ?? 0) ||
    compareText(a.key, b.key);
  return {
    columns,
    rows: groups.map(({ group, units: groupUnits }) => ({
      group,
      cells: columns.map(({ key }) => groupUnits
        .filter(unit => columnOf(unit) === key)
        .sort(bySize)
        .map(entryOf))
    })),
    units: units.length,
    large: units.filter(unit => ['large', 'very-large'].includes(columnOf(unit))).length
  };
}
