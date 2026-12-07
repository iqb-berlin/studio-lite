/**
 * A date of an imported file, read as a date. One that cannot be read -- `13.12.2025`, an empty `<Lastchange/>` --
 * counts as none, as a missing one does: as an invalid date, the database refused it, and the error failed the
 * whole upload (#2357). Blanks and line breaks around it, as an indented XML element has them, are no part of it.
 */
export function readImportDate(text: unknown): Date | undefined {
  if (typeof text !== 'string' && typeof text !== 'number') return undefined;
  const trimmed = typeof text === 'string' ? text.trim() : text;
  if (trimmed === '') return undefined;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
