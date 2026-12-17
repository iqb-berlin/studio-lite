/** The types of what search.js hands out under Node, for its spec (#2575). */

/** A section of a chapter as build-help.mjs lists it in search.json; without `section` the chapter's own text. */
export interface HelpSearchEntry {
  page: string;
  title: string;
  section?: string;
  heading?: string;
  text: string;
}

/** A stretch of the text of a section found, marked where a word of the query stands. */
export interface HelpSearchPart {
  text: string;
  found: boolean;
}

export interface HelpSearchHit extends HelpSearchEntry {
  snippet: HelpSearchPart[];
}

export function findSections(entries: HelpSearchEntry[], query: string): HelpSearchHit[];

export function sectionAddress(entry: HelpSearchEntry): string;
