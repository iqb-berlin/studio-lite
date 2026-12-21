import { isVocabulary, vocabularyFallbackUrl } from './vocabulary-fallback';

describe('vocabularyFallbackUrl', () => {
  it.each([
    ['https://w3id.org/iqb/v51/a1/', 'https://w3id.org/iqb/w51/a1/index.json'],
    ['http://w3id.org/iqb/v51/a1/', 'https://w3id.org/iqb/w51/a1/index.json'],
    ['https://w3id.org/iqb/v05/r1/index.json', 'https://w3id.org/iqb/w05/r1/index.json'],
    ['https://w3id.org/iqb/v05/r1/index.jsonld', 'https://w3id.org/iqb/w05/r1/index.json']
  ])('should send the IQB vocabulary %s to its copy %s (#2599)', (id, url) => {
    expect(vocabularyFallbackUrl(id)).toBe(url);
  });

  it.each([
    'https://w3id.org/kim/schularten/',
    'http://w3id.org/openeduhub/vocabs/educationalLevel/',
    'https://w3id.org/iqb/p51/item',
    'https://example.org/iqb/v51/a1/'
  ])('should have no copy for %s', id => {
    expect(vocabularyFallbackUrl(id)).toBeNull();
  });
});

describe('isVocabulary', () => {
  it('should take a concept scheme with its top concepts', () => {
    expect(isVocabulary({ id: 'https://w3id.org/iqb/v51/a1/', hasTopConcept: [] })).toBe(true);
  });

  // w3id answers an id it does not know with its page for unknown ids, status 200
  it.each([
    ['an HTML page', '<!DOCTYPE html><html></html>'],
    ['nothing', null],
    ['an object without top concepts', { id: 'https://w3id.org/iqb/w51/a1/' }],
    ['top concepts that are no list', { hasTopConcept: {} }]
  ])('should refuse %s', (_, data) => {
    expect(isVocabulary(data)).toBe(false);
  });
});
