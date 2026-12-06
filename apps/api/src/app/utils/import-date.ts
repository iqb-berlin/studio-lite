/**
 * A date of an imported file, read as a date. One that cannot be read -- `13.12.2025`, an empty `<Lastchange/>` --
 * counts as none, as a missing one does: as an invalid date, the database refused it, and the error failed the
 * whole upload (#2357).
 */
export function readImportDate(text: unknown): Date | undefined {
  if (typeof text !== 'string' && typeof text !== 'number') return undefined;
  if (typeof text === 'string' && !text.trim()) return undefined;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
