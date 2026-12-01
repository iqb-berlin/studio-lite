import { isXmlId } from './xml-name.utils';

// as libxml2 decides them, against the unit XSD of the export (#2266)
describe('isXmlId', () => {
  it.each([
    'A', '_ALT', 'Aufgabe.1', 'Übung1', 'ßtraße', '中文', 'a·b',
    'a\u0308', // ä written as a and a combining diaeresis, as macOS may write it
    ' UNIT_09\t' // the schema collapses spaces, tabs and line breaks around the value
  ])('takes %j', value => {
    expect(isXmlId(value)).toBe(true);
  });

  it.each([
    '', ' ', '00ALT', '-ALT', '.ALT', 'A B', 'MA:01', 'Ma/01',
    'Preis€', 'A™', 'A😀', // allowed by the 5th edition of XML, not by libxml2
    'UNIT\u00A0', '\u00A0UNIT', 'UNIT\uFEFF' // no-break space and byte order mark are not collapsed
  ])('rejects %j', value => {
    expect(isXmlId(value)).toBe(false);
  });
});
