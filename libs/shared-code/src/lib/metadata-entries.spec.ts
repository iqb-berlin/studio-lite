import { MetadataWithProfiles, ProfileWithEntries, withoutEmptyEntries } from './metadata-entries';

// an entry as the profile form reports it; yes/no and number values come as { raw, asText }
const entry = (id: string, value: unknown) => ({ id, label: [{ lang: 'de', value: id }], value });

const keptIds = (entries: { id: string; value?: unknown; valueAsText?: unknown }[]): string[] => withoutEmptyEntries({
  profiles: [{ profileId: 'p71', entries }]
}).profiles?.[0]?.entries?.map(kept => kept.id) ?? [];

describe('withoutEmptyEntries', () => {
  // #2483: a vocabulary field starts as an empty list and was stored as an entry
  it('should leave out a vocabulary field nothing was chosen in', () => {
    expect(keptIds([entry('school_type', [])])).toEqual([]);
  });

  // only the entry's own value counts
  it('should keep a chosen concept whose annotation is empty', () => {
    const phones = entry('iqb_phones', [{
      id: 'https://w3id.org/iqb/v24/kh/b6h', label: [{ lang: 'de', value: 'optional' }], annotation: []
    }]);

    expect(withoutEmptyEntries({ profiles: [{ profileId: 'p71', entries: [phones] }] }).profiles)
      .toEqual([{ profileId: 'p71', entries: [phones] }]);
  });

  it('should keep a switch left at "no" and a text', () => {
    expect(keptIds([
      entry('spf', { raw: 'false', asText: [{ lang: 'de', value: 'nein' }] }),
      entry('author', [{ lang: 'de', value: 'Ana' }])
    ])).toEqual(['spf', 'author']);
  });

  it('should leave out the unchosen vocabulary fields of the items as well', () => {
    const items = withoutEmptyEntries({
      items: [{
        id: 'item01',
        profiles: [{
          profileId: 'p77',
          entries: [
            entry('pse', { raw: 'false', asText: [] }), entry('topic', []), entry('note', [{ lang: 'de', value: 'x' }])
          ]
        }]
      }]
    }).items;

    expect(items?.[0].profiles?.[0].entries?.map(kept => kept.id)).toEqual(['pse', 'note']);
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

    expect(withoutEmptyEntries(imported)).toEqual({
      profiles: [{ profileId: 'p1', entries: [null, 'text'] }, { profileId: 'p2', entries: {} }, null],
      items: [null, { id: 'item01', profiles: 'none' }]
    });
  });

  // #2495: a text field typed into and emptied again came as an entry with an empty text
  it('should leave out a text emptied again or holding blanks only, in every language', () => {
    expect(keptIds([
      entry('author', [{ lang: 'de', value: '' }]),
      entry('note', [{ lang: 'de', value: ' \n' }]),
      entry('title', [{ lang: 'de', value: '' }, { lang: 'en', value: ' ' }]),
      // emptied in German, never written in English: the form reports the English one without a value
      entry('subtitle', [{ lang: 'de', value: '' }, { lang: 'en' }]),
      entry('summary', [{ lang: 'de', value: '' }, { lang: 'en', value: null }])
    ])).toEqual([]);
  });

  it('should keep a text in several languages in those it was written in only', () => {
    const kept = withoutEmptyEntries({
      profiles: [{
        profileId: 'p71',
        entries: [
          entry('title', [{ lang: 'de', value: 'Ana' }, { lang: 'en', value: '' }]),
          entry('subtitle', [{ lang: 'de', value: 'Brücken' }, { lang: 'en' }])
        ]
      }]
    }).profiles?.[0].entries;

    expect(kept).toEqual([
      entry('title', [{ lang: 'de', value: 'Ana' }]),
      entry('subtitle', [{ lang: 'de', value: 'Brücken' }])
    ]);
  });

  // #2496: a time field set back to 0:00 came as an entry with the value 0
  it('should leave out a time at 00:00, in the form\'s value and in the legacy one', () => {
    expect(keptIds([
      entry('time_unit', { raw: '0', asText: [{ lang: 'de', value: '00:00' }] }),
      { ...entry('time_stimulus', '0'), valueAsText: [{ lang: 'de', value: '00:00' }] }
    ])).toEqual([]);
  });

  // #2496: the studio's own form, until 18.0.0, wrote the text of a time as one object, not as a list
  it('should read the one text an older form stored beside the value', () => {
    expect(keptIds([
      { ...entry('time_unit', '0'), valueAsText: { lang: 'de', value: '00:00' } },
      { ...entry('spf', 'false'), valueAsText: { lang: 'de', value: 'nein' } }
    ])).toEqual([]);
    expect(keptIds([{ ...entry('word_count', '0'), valueAsText: { lang: 'de', value: '0' } }]))
      .toEqual(['word_count']);
  });

  it('should keep a time that is set, a number of 0 and a legacy 0 that says not what it is', () => {
    expect(keptIds([
      entry('time_unit', { raw: '62', asText: [{ lang: 'de', value: '01:02' }] }),
      entry('word_count', { raw: '0', asText: [{ lang: 'de', value: '0' }] }),
      entry('time_stimulus', '0')
    ])).toEqual(['time_unit', 'word_count', 'time_stimulus']);
  });

  it('should never read the chosen concepts of a vocabulary as a text', () => {
    const topic = entry('topic', [{ id: 'https://w3id.org/iqb/v1/a', label: [{ lang: 'de', value: '' }] }]);

    expect(keptIds([topic])).toEqual(['topic']);
  });

  it('should leave out a number emptied again and a switch stored without a value', () => {
    expect(keptIds([
      entry('author', [{ lang: 'de', value: 'Ana' }]),
      entry('word_count', { raw: '', asText: [{ lang: 'de', value: '' }] }),
      entry('spf', '')
    ])).toEqual(['author']);
  });

  // switched to "yes" and back, or never touched: every switch starts at "no", and the form reports it
  // #2496: metadata-components before 1.3.0 read an emptied number back as NaN and stored that at the next edit
  it('should leave out a number stored as NaN, which holds no switch at "no" either', () => {
    expect(keptIds([
      entry('word_count', { raw: 'NaN', asText: [{ lang: 'de', value: 'NaN' }] }),
      { ...entry('time_unit', 'NaN'), valueAsText: { lang: 'de', value: 'NaN:NaN' } },
      entry('spf', { raw: 'false', asText: [{ lang: 'de', value: 'nein' }] })
    ])).toEqual([]);
  });

  it('should leave out the switches at "no" of a profile where nothing else holds a value', () => {
    expect(keptIds([
      entry('spf', { raw: 'false', asText: [{ lang: 'de', value: 'nein' }] }),
      entry('keyboard', 'false'),
      entry('author', [{ lang: 'de', value: '' }])
    ])).toEqual([]);
  });

  it('should keep every switch once a field of the profile holds a value, a switch at "yes" included', () => {
    const no = (id: string) => entry(id, { raw: 'false', asText: [{ lang: 'de', value: 'nein' }] });

    expect(keptIds([no('spf'), entry('keyboard', { raw: 'true', asText: [{ lang: 'de', value: 'ja' }] })]))
      .toEqual(['spf', 'keyboard']);
    expect(keptIds([no('spf'), entry('word_count', { raw: '0', asText: [{ lang: 'de', value: '0' }] })]))
      .toEqual(['spf', 'word_count']);
  });

  // a profile nothing was filled in would be stored as a row without entries
  it('should leave out a profile without entries, of the unit and of its items, and keep the item', () => {
    const answered = { profileId: 'p71', entries: [entry('author', [{ lang: 'de', value: 'Ana' }])] };

    expect(withoutEmptyEntries({
      profiles: [answered, { profileId: 'p72', entries: [entry('author', [{ lang: 'de', value: '' }])] }],
      items: [{ id: 'item01', profiles: [{ profileId: 'p77', entries: [] }] }]
    })).toEqual({ profiles: [answered], items: [{ id: 'item01', profiles: [] }] });
  });
});
