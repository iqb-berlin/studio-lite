import { UnitLink } from './unit-link.interface';

/**
 * How a column of the module card's unit table stands out, in the colours of the unit check's levels: plain,
 * a warning where the units cannot be edited, an error where they cannot be played.
 */
export type UnitTableTone = 'plain' | 'warning' | 'alert';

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
