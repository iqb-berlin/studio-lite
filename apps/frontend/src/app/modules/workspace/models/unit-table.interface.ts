import { UnitLink } from './unit-link.interface';

/**
 * How the numbers of a column of the module card's unit table stand out: good where the units are up to date,
 * plain, a warning where something is missing, an error where the units cannot be played.
 */
export type UnitTableTone = 'good' | 'plain' | 'warning' | 'alert';

/** A column of a unit table; what its head says, the card that draws the table decides. */
export interface UnitTableColumn {
  key: string;
  tone: UnitTableTone;
}

/** The units of a unit group in each column of a unit table. */
export interface UnitTableRow {
  /** the unit group, '' for the units without one */
  group: string;
  cells: UnitLink[][];
}

/** A number clicked: its unit group, its column by place, and the units behind it. */
export interface UnitTableCell {
  group: string;
  column: number;
  units: UnitLink[];
}
