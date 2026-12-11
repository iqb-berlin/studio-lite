import { compareText } from '@studio-lite/shared-code';
import { State, UnitInListDto } from '@studio-lite-lib/api-dto';

/** A part of a bar: the units in one state, or in none the group knows (`state` null). */
export interface StateSegment {
  state: State | null;
  count: number;
  /** the part of the bar's units, in whole percent */
  share: number;
}

/** The units of the workspace, or of one of its unit groups, by state. */
export interface StateBar {
  /** the unit group counted, '' for the units without one; null for all units of the workspace */
  group: string | null;
  total: number;
  segments: StateSegment[];
}

const stateIdOf = (unit: UnitInListDto, states: State[]): number | null => states
  .find(state => state.id.toString() === unit.state)?.id ?? null;

const barOf = (group: string | null, units: UnitInListDto[], states: State[]): StateBar => {
  const stateIds = units.map(unit => stateIdOf(unit, states));
  const segments = [...states, null]
    .map(state => ({ state, count: stateIds.filter(id => id === (state?.id ?? null)).length }))
    .filter(segment => segment.count > 0)
    .map(segment => ({ ...segment, share: Math.round((segment.count / units.length) * 100) }));
  return { group, total: units.length, segments };
};

/**
 * How the units of a workspace are spread over the states of its workspace group: one bar for all of them,
 * then, once they are in more than one unit group, one bar per group, in the order of the unit list. The
 * states keep the order the group defines them in; a unit without a state, or in one the group has deleted
 * since (#2009), counts as without, and that part comes last. Nothing to show without states or units.
 */
export function distributeStates(unitList: Record<string, UnitInListDto[]>, states: State[]): StateBar[] {
  const groups = Object.entries(unitList)
    .filter(([, units]) => units.length > 0)
    .sort(([a], [b]) => compareText(a, b));
  const units = groups.flatMap(([, groupUnits]) => groupUnits);
  if (states.length === 0 || units.length === 0) return [];
  const workspace = barOf(null, units, states);
  if (groups.length < 2) return [workspace];
  return [workspace, ...groups.map(([group, groupUnits]) => barOf(group, groupUnits, states))];
}
