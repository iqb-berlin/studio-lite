import { readImportDate } from './import-date';

describe('readImportDate', () => {
  it('should read the date of an export', () => {
    expect(readImportDate('2025-12-13T10:20:30.000Z')).toEqual(new Date('2025-12-13T10:20:30.000Z'));
  });

  // #2357: an indented element lost its date
  it('should read a date with blanks and line breaks around it', () => {
    expect(readImportDate('\n  2025-12-13T10:20:30.000Z\n')).toEqual(new Date('2025-12-13T10:20:30.000Z'));
  });

  // #2357: the database refused an invalid date, and the error failed the whole upload
  it.each([
    ['a date it cannot read', '13.12.2025'],
    ['an empty text', ''],
    ['blanks', '  '],
    ['no text', { date: '2025-12-13' }],
    ['nothing', undefined]
  ])('should take %s for no date', (_, text) => {
    expect(readImportDate(text)).toBeUndefined();
  });
});
