import { compareText } from '@studio-lite/shared-code';

/**
 * How a column of the metadata report is filtered: by the type of its profile field. A duration is a
 * number field that counts seconds; its cells show minutes and seconds.
 */
export type MetadataFilterKind = 'text' | 'number' | 'duration' | 'boolean' | 'vocabulary';

export type MetadataFilterCondition =
  'contains' | 'not-contains' | 'is' | 'is-not' |
  'one-of' |
  'equal' | 'greater' | 'less' | 'between' |
  'empty' | 'not-empty';

/** A column of the report as the filters see it. */
export interface MetadataFilterField {
  id: string;
  name: string;
  kind: MetadataFilterKind;
  /** What can be chosen, for a field with given values: the terms in the column, or yes and no. */
  options: string[];
}

/** One filter on one column. `between` has the lower and the upper bound, `empty` and `not-empty` nothing. */
export interface MetadataFilter {
  column: string;
  condition: MetadataFilterCondition;
  values: string[];
}

export const FILTER_CONDITIONS: Record<MetadataFilterKind, MetadataFilterCondition[]> = {
  text: ['contains', 'not-contains', 'is', 'is-not', 'empty', 'not-empty'],
  vocabulary: ['one-of', 'empty', 'not-empty'],
  boolean: ['one-of', 'empty', 'not-empty'],
  number: ['equal', 'greater', 'less', 'between', 'empty', 'not-empty'],
  duration: ['equal', 'greater', 'less', 'between', 'empty', 'not-empty']
};

/** How many values a condition is given: one typed in, two bounds, any number chosen, or none. */
export function valuesOf(condition: MetadataFilterCondition): 'one' | 'two' | 'choice' | 'none' {
  if (condition === 'between') return 'two';
  if (condition === 'one-of') return 'choice';
  if (condition === 'empty' || condition === 'not-empty') return 'none';
  return 'one';
}

/**
 * The kind of filter a profile field gets by its type. The type is compared in any case: the profile
 * schema spells it in upper case, but its type in the package is a plain string (#1580).
 */
export function filterKind(type: string | undefined, isPeriodSeconds = false): MetadataFilterKind {
  switch (type?.toUpperCase()) {
    case 'NUMBER': return isPeriodSeconds ? 'duration' : 'number';
    case 'BOOLEAN': return 'boolean';
    case 'VOCABULARY': return 'vocabulary';
    default: return 'text';
  }
}

/** Elements whose content the browser shows on lines of their own. */
const BLOCKS = 'p, div, li, tr, h1, h2, h3, h4, h5, h6, blockquote, pre';

/**
 * The text of a field that holds HTML, as the table shows it: without its markup, with a line per
 * paragraph, list item or line break, so that its words do not run together.
 */
export function shownText(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  body.querySelectorAll('br').forEach(lineBreak => lineBreak.replaceWith('\n'));
  body.querySelectorAll(BLOCKS).forEach(block => block.append('\n'));
  return (body.textContent ?? '').trim();
}

/** The values a cell shows, one per line, without the empty ones. */
export function cellValues(text: string): string[] {
  return text.split('\n').map(value => value.trim()).filter(value => !!value);
}

/** Every value that occurs in the cells, once, in the order the tables sort text in. */
export function distinctValues(cells: string[][]): string[] {
  return [...new Set(cells.flat())].sort(compareText);
}

/**
 * A number as a person writes it, with a point or a comma, or a duration as minutes and seconds
 * (`1:30`, as the metadata form stores it), which counts in seconds. Anything else is no number.
 */
function asNumber(value: string | undefined): number | undefined {
  const text = value?.trim() ?? '';
  const duration = /^(\d+):([0-5]?\d)$/.exec(text);
  if (duration) return Number(duration[1]) * 60 + Number(duration[2]);
  return /^-?\d+([.,]\d+)?$/.test(text) ? Number(text.replace(',', '.')) : undefined;
}

function compareNumber(values: string[], test: (cell: number) => boolean): boolean {
  const cell = values.length === 1 ? asNumber(values[0]) : undefined;
  return cell !== undefined && test(cell);
}

/**
 * Whether a cell, given as its values, passes a filter. Text is compared as a whole and in any case;
 * chosen values are compared one by one, and a cell with several values passes if one of them is
 * chosen. A number filter passes only a cell that holds one number.
 */
export function matchesFilter(values: string[], filter: MetadataFilter): boolean {
  const text = values.join('\n').toLowerCase();
  const [first, second] = filter.values;
  const wanted = (first ?? '').trim().toLowerCase();
  const bound = asNumber(first);
  switch (filter.condition) {
    case 'empty': return values.length === 0;
    case 'not-empty': return values.length > 0;
    case 'contains': return text.includes(wanted);
    case 'not-contains': return !text.includes(wanted);
    case 'is': return text === wanted;
    case 'is-not': return text !== wanted;
    case 'one-of': return values.some(value => filter.values.includes(value));
    case 'equal': return bound !== undefined && compareNumber(values, cell => cell === bound);
    case 'greater': return bound !== undefined && compareNumber(values, cell => cell > bound);
    case 'less': return bound !== undefined && compareNumber(values, cell => cell < bound);
    case 'between': {
      const upper = asNumber(second);
      return bound !== undefined && upper !== undefined &&
        compareNumber(values, cell => cell >= bound && cell <= upper);
    }
    default: return true;
  }
}

/** Whether a row passes every filter: filters on different columns are joined with AND. */
export function matchesFilters(values: (column: string) => string[], filters: MetadataFilter[]): boolean {
  return filters.every(filter => matchesFilter(values(filter.column), filter));
}

/** Whether a filter has all it needs: a value, both bounds as numbers in order, at least one chosen value. */
export function isComplete(filter: MetadataFilter): boolean {
  const [first, second] = filter.values;
  switch (valuesOf(filter.condition)) {
    case 'none': return true;
    case 'choice': return filter.values.length > 0;
    case 'two': {
      const [lower, upper] = [asNumber(first), asNumber(second)];
      return lower !== undefined && upper !== undefined && lower <= upper;
    }
    default: return FILTER_CONDITIONS.number.includes(filter.condition) ?
      asNumber(first) !== undefined :
      !!first?.trim();
  }
}
