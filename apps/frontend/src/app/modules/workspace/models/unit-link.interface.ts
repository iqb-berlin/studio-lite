/** A unit named in a list of the overview, as a link to its properties; with its size where the list is about sizes. */
export interface UnitLink {
  id: number;
  key: string;
  name?: string;
  size?: string;
  /** the ids of the items of the unit that are meant, where the list is about items */
  items?: string;
}
