import { MetadataWithProfiles, ProfileWithEntries, withoutUnchosenVocabularies } from './metadata-entries';

// an entry as the profile form reports it; yes/no and number values come as { raw, asText }
const entry = (id: string, value: unknown) => ({ id, label: [{ lang: 'de', value: id }], value });

const keptIds = (entries: { id: string; value?: unknown }[]): string[] => withoutUnchosenVocabularies({
  profiles: [{ profileId: 'p71', entries }]
}).profiles?.[0].entries?.map(kept => kept.id) ?? [];

describe('withoutUnchosenVocabularies', () => {
  // #2483: a vocabulary field starts as an empty list and was stored as an entry
  it('should leave out a vocabulary field nothing was chosen in', () => {
    expect(keptIds([entry('school_type', [])])).toEqual([]);
  });

  // only the entry's own value counts
  it('should keep a chosen concept whose annotation is empty', () => {
    const phones = entry('iqb_phones', [{
      id: 'https://w3id.org/iqb/v24/kh/b6h', label: [{ lang: 'de', value: 'optional' }], annotation: []
    }]);

    expect(withoutUnchosenVocabularies({ profiles: [{ profileId: 'p71', entries: [phones] }] }).profiles)
      .toEqual([{ profileId: 'p71', entries: [phones] }]);
  });

  it('should keep a switch left at "no" and a text', () => {
    expect(keptIds([
      entry('spf', { raw: 'false', asText: [{ lang: 'de', value: 'nein' }] }),
      entry('author', [{ lang: 'de', value: 'Ana' }])
    ])).toEqual(['spf', 'author']);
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

  // an old metadata file reaches the import as it was written, whatever shape its lists have
  it('should take out the empty entries of a list in another shape and leave the rest as it came', () => {
    const imported = JSON.parse(`{
      "profiles": [
        { "profileId": "p1", "entries": [null, { "id": "school_type", "value": [] }, "text"] },
        { "profileId": "p2", "entries": {} },
        null
      ],
      "items": [null, { "id": "item01", "profiles": "none" }]
    }`) as MetadataWithProfiles<ProfileWithEntries>;

    expect(withoutUnchosenVocabularies(imported)).toEqual({
      profiles: [{ profileId: 'p1', entries: [null, 'text'] }, { profileId: 'p2', entries: {} }, null],
      items: [null, { id: 'item01', profiles: 'none' }]
    });
  });
});
