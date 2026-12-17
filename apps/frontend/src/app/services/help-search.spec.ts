import { findSections, HelpSearchEntry, sectionAddress } from '../../../help/search';

/**
 * The search over all chapters of the help (#2575): what a query finds in the list of sections the build writes, in
 * which order, and which stretch of each section's text is shown. It runs in the help's own pages (help/search.js).
 */
describe('help search', () => {
  const entries: HelpSearchEntry[] = [
    {
      page: 'unit-lock', title: 'Die Bearbeitungssperre', text: 'Wer eine Aufgabe bearbeitet, sperrt sie für andere.'
    },
    {
      page: 'unit-lock',
      title: 'Die Bearbeitungssperre',
      section: 'read-only',
      heading: 'Eine Aufgabe öffnet zum Lesen',
      text: 'Eine gesperrte Aufgabe lässt sich lesen, aber nicht ändern.'
    },
    {
      page: 'unit-properties', title: 'Eigenschaften einer Aufgabe', text: 'Hier stehen Name, Kurzname und Notiz.'
    },
    {
      page: 'unit-properties',
      title: 'Eigenschaften einer Aufgabe',
      section: 'key',
      heading: 'Kurzname',
      text: 'Der Kurzname steht in jeder Liste vor dem Namen der Aufgabe.'
    },
    {
      page: 'comments',
      title: 'Kommentare',
      section: 'lock',
      heading: 'Kommentare und Sperre',
      text: 'Kommentiert werden darf auch eine Aufgabe, die gesperrt ist.'
    }
  ];
  const found = (query: string): string[] => findSections(entries, query).map(sectionAddress);

  it('finds the sections that hold every word, as a part of a word and in capitals or not', () => {
    expect(found('SPERR')).toEqual([
      'unit-lock.html', 'comments.html#lock', 'unit-lock.html#read-only'
    ]);
    expect(found('sperr lesen')).toEqual(['unit-lock.html#read-only']);
    expect(found('kurzname liste')).toEqual(['unit-properties.html#key']);
  });

  it('finds the chapter by a word of its title alone, a section only with a word in the section itself', () => {
    expect(found('Eigenschaften')).toEqual(['unit-properties.html']);
    expect(found('Eigenschaften Liste')).toEqual(['unit-properties.html#key']);
  });

  it('puts the hits whose heading holds more of the words first, then those whose chapter title does', () => {
    expect(found('Aufgabe')).toEqual([
      'unit-properties.html', 'unit-lock.html#read-only', 'unit-properties.html#key', 'unit-lock.html',
      'comments.html#lock'
    ]);
  });

  it('leaves out words shorter than two characters, and finds nothing where a word stands in no section', () => {
    expect(found(' a ')).toEqual([]);
    expect(found('a e')).toEqual([]);
    expect(found('kurzname a')).toEqual(['unit-properties.html#key', 'unit-properties.html']);
    expect(found('sperr Widget')).toEqual([]);
  });

  it('shows the text around the first word found, marked where the words stand and cut at spaces', () => {
    const text = `${'Vorne steht sehr viel Text. '.repeat(4)}Hier steht der Kurzname, ` +
      `${'und danach kommt noch mehr. '.repeat(8)}`;
    const [hit] = findSections([{
      page: 'unit-properties', title: 'Eigenschaften', section: 'key', heading: 'Allgemein', text
    }], 'kurzname');
    const shown = hit.snippet.map(part => part.text).join('');
    expect(hit.snippet[0]).toEqual({ text: '…', found: false });
    expect(hit.snippet[hit.snippet.length - 1]).toEqual({ text: '…', found: false });
    expect(hit.snippet.filter(part => part.found)).toEqual([{ text: 'Kurzname', found: true }]);
    expect(shown).toMatch(/^…\S/);
    expect(shown).toMatch(/\S…$/);
    expect(text).toContain(shown.slice(1, -1));
  });

  it('marks overlapping words as one stretch, and shows the text from its start if only the heading has them', () => {
    const [hit] = findSections(entries.slice(3, 4), 'Kurzname kurz');
    expect(hit.snippet.filter(part => part.found).map(part => part.text)).toEqual(['Kurzname']);
    const [headingOnly] = findSections(entries.slice(4), 'Kommentare und');
    expect(headingOnly.snippet[0].text.startsWith('Kommentiert')).toBe(true);
  });

  it('marks nothing in a text whose length changes in lower case, where the places would miss the words', () => {
    const [hit] = findSections([{ page: 'glossary', title: 'Begriffe', text: 'İzmir und der Kurzname' }], 'kurzname');
    expect(hit.snippet).toEqual([{ text: 'İzmir und der Kurzname', found: false }]);
  });
});
