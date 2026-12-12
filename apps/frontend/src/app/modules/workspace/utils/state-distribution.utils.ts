import { compareText } from '@studio-lite/shared-code';
import { State, UnitInListDto } from '@studio-lite-lib/api-dto';

/** A part of a row's bar: the units in one state, or in none the group knows (`state` null). */
export interface StateSegment {
  state: State | null;
  count: number;
  /** the units of the bar */
  total: number;
  /** the part of the bar's units, in whole percent */
  share: number;
}

/** A row of the card: the units of the workspace, or of one of its unit groups, by state. */
export interface StateRow {
  /** the unit group counted, '' for the units without one; null for all units of the workspace */
  group: string | null;
  total: number;
  /** how many of its units are in each state of the distribution, in their order */
  counts: number[];
  /** the parts of its bar: the states some of its units are in */
  segments: StateSegment[];
}

/** The states of the workspace's units: the states named once, a row for all units and per unit group. */
export interface StateDistribution {
  /** the states some unit is in, in the order the group defines them; null, for the units without one, last */
  columns: (State | null)[];
  rows: StateRow[];
}

const stateIdOf = (unit: UnitInListDto, states: State[]): number | null => states
  .find(state => state.id.toString() === unit.state)?.id ?? null;

const rowOf = (
  group: string | null, units: UnitInListDto[], states: State[], columns: (State | null)[]
): StateRow => {
  const stateIds = units.map(unit => stateIdOf(unit, states));
  const counts = columns.map(state => stateIds.filter(id => id === (state?.id ?? null)).length);
  const segments = columns
    .map((state, index) => ({ state, count: counts[index] }))
    .filter(segment => segment.count > 0)
    .map(segment => ({ ...segment, total: units.length, share: Math.round((segment.count / units.length) * 100) }));
  return {
    group, total: units.length, counts, segments
  };
};

/**
 * How the units of a workspace are spread over the states of its workspace group: a row for all of them, then,
 * once they are in more than one unit group, a row per group, in the order of the unit list. A workspace of a
 * hundred units has many groups, so each group takes a line, and the states are named once -- a group may define
 * more than ten. The states keep the order the group defines them in, only those some unit is in; a unit without
 * a state, or in one the group has deleted since (#2009), counts as without, and comes last.
 * Nothing to show without states or units.
 */
export function distributeStates(
  unitList: Record<string, UnitInListDto[]>,
  states: State[]
): StateDistribution | null {
  const groups = Object.entries(unitList)
    .filter(([, units]) => units.length > 0)
    .sort(([a], [b]) => compareText(a, b));
  const units = groups.flatMap(([, groupUnits]) => groupUnits);
  if (states.length === 0 || units.length === 0) return null;
  const stateIds = new Set(units.map(unit => stateIdOf(unit, states)));
  const columns = [...states, null].filter(state => stateIds.has(state?.id ?? null));
  const workspace = rowOf(null, units, states, columns);
  if (groups.length < 2) return { columns, rows: [workspace] };
  return {
    columns,
    rows: [workspace, ...groups.map(([group, groupUnits]) => rowOf(group, groupUnits, states, columns))]
  };
}
