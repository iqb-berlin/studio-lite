/** How a column of the module card's unit table stands out: plain, blue where one may act, red where units fail. */
export type UnitTableTone = 'plain' | 'notice' | 'alert';

/** A column of a unit table; what its head says, the card that draws the table decides. */
export interface UnitTableColumn {
  key: string;
  tone: UnitTableTone;
}

/** A unit listed under a number, as a link to its properties. */
export interface UnitTableEntry {
  id: number;
  key: string;
}

/** The units of a unit group in each column of a unit table. */
export interface UnitTableRow {
  /** the unit group, '' for the units without one */
  group: string;
  cells: UnitTableEntry[][];
}
