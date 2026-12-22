import { ReviewSettingsDto } from '@studio-lite-lib/api-dto';

/**
 * Whether two configs hold the same values, in whatever order of keys: the database returns the settings of a
 * review in an order of its own (`jsonb` puts shorter keys first), the copy being edited has the order it was
 * built in (#2600). A config that is missing counts as an empty one, a key that is missing as `undefined`.
 */
function sameConfig(a: object | undefined, b: object | undefined): boolean {
  const first: Record<string, unknown> = { ...a };
  const second: Record<string, unknown> = { ...b };
  return [...new Set([...Object.keys(first), ...Object.keys(second)])]
    .every(key => first[key] === second[key]);
}

/** Whether two settings of a review are the same, whatever the order of their keys (#2600). */
export function sameReviewSettings(a?: ReviewSettingsDto | null, b?: ReviewSettingsDto | null): boolean {
  return sameConfig(a?.bookletConfig, b?.bookletConfig) && sameConfig(a?.reviewConfig, b?.reviewConfig);
}

/**
 * Whether two lists name the same units, in whatever order: the list of units ticks them in its own order, not
 * in the one the review was saved in, and that order cannot be set in the studio (#2600).
 */
export function sameUnitIds(a: number[], b: number[]): boolean {
  const first = new Set(a);
  return first.size === new Set(b).size && b.every(id => first.has(id));
}
