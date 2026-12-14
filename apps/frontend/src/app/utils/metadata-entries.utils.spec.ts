import { MetadataValuesEntry } from '@studio-lite-lib/api-dto';
import { withoutUnchosenVocabularies } from './metadata-entries.utils';

// an entry as the profile form reports it; yes/no and number values come as { raw, asText }
const entry = (id: string, value: unknown): MetadataValuesEntry => (
  { id, label: [{ lang: 'de', value: id }], value } as MetadataValuesEntry);

const keptIds = (entries: MetadataValuesEntry[]): string[] => withoutUnchosenVocabularies({
  profiles: [{ profileId: 'p71', entries }]
}).profiles?.[0].entries?.map(kept => kept.id) ?? [];

describe('withoutUnchosenVocabularies', () => {
  // #2483: a vocabulary field starts as an empty list and was stored as an entry
  it('should leave out a vocabulary field nothing was chosen in', () => {
    expect(keptIds([entry('school_type', [])])).toEqual([]);
  });

  it('should keep a chosen concept, a switch left at "no" and a text', () => {
    expect(keptIds([
      entry('level', [{ id: 'http://w3id.org/openeduhub/vocabs/educationalLevel/4', label: [] }]),
      entry('spf', { raw: 'false', asText: [{ lang: 'de', value: 'nein' }] }),
      entry('author', [{ lang: 'de', value: 'Ana' }])
    ])).toEqual(['level', 'spf', 'author']);
  });

  it('should leave out the unchosen vocabulary fields of the items as well', () => {
    const items = withoutUnchosenVocabularies({
      items: [{
        id: 'item01',
        profiles: [{ profileId: 'p77', entries: [entry('pse', { raw: 'false', asText: [] }), entry('topic', [])] }]
      }]
    }).items;

    expect(items?.[0].profiles?.[0].entries?.map(kept => kept.id)).toEqual(['pse']);
    expect(items?.[0].id).toBe('item01');
  });
});
