import { MetadataValuesEntry } from '@studio-lite-lib/api-dto';
import { entriesTransformer, profileIdTransformer } from './metadata.entity';

describe('profileIdTransformer', () => {
  const github = 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json';
  const w3id = 'https://w3id.org/iqb/p11/unit/';

  describe('to (writing)', () => {
    it('rewrites the legacy github spelling to w3id', () => {
      expect(profileIdTransformer.to(github)).toBe(w3id);
      expect(profileIdTransformer.to('https://raw.githubusercontent.com/iqb-vocabs/p52/master/item.json'))
        .toBe('https://w3id.org/iqb/p52/item/');
    });

    it('keeps an already canonical id unchanged', () => {
      expect(profileIdTransformer.to(w3id)).toBe(w3id);
    });

    it('keeps a foreign profile host unchanged', () => {
      const foreign = 'https://example.org/own/profile.json';
      expect(profileIdTransformer.to(foreign)).toBe(foreign);
    });

    it('passes empty and missing values through without throwing', () => {
      expect(profileIdTransformer.to('')).toBe('');
      expect(profileIdTransformer.to(undefined)).toBeUndefined();
      expect(profileIdTransformer.to(null)).toBeNull();
    });
  });

  describe('from (reading)', () => {
    it('keeps an already canonical id unchanged', () => {
      expect(profileIdTransformer.from(w3id)).toBe(w3id);
    });

    it('heals the spellings the 19.0.0 migration does not reach', () => {
      // the migration rewrites the github form but leaves these w3id variants as
      // they are; read canonically, they compare equal to what a write produces
      // and reconcileProfilesByProfileId updates the row instead of replacing it
      expect(profileIdTransformer.from('https://w3id.org/iqb/p11/unit')).toBe(w3id);
      expect(profileIdTransformer.from('http://www.w3id.org/iqb/p11/unit/')).toBe(w3id);
      expect(profileIdTransformer.from(github)).toBe(w3id);
    });

    it('keeps a foreign profile host unchanged', () => {
      const foreign = 'https://example.org/own/profile.json';
      expect(profileIdTransformer.from(foreign)).toBe(foreign);
    });

    it('passes empty and missing values through without throwing', () => {
      expect(profileIdTransformer.from('')).toBe('');
      expect(profileIdTransformer.from(undefined)).toBeUndefined();
      expect(profileIdTransformer.from(null)).toBeNull();
    });
  });
});

// #2484: what the studio sends back as the API gave it, a copy and an import carry valueAsText
describe('entriesTransformer', () => {
  const read = [{
    id: 'spf', label: [], value: 'true', valueAsText: { lang: 'de', value: 'ja' }
  }] as MetadataValuesEntry[];

  it('stores the text of an entry in its value', () => {
    expect(entriesTransformer.to(read)).toEqual([
      { id: 'spf', label: [], value: { raw: 'true', asText: [{ lang: 'de', value: 'ja' }] } }
    ]);
  });

  it('passes what is no list through without throwing', () => {
    expect(entriesTransformer.to(undefined)).toBeUndefined();
    expect(entriesTransformer.to(null)).toBeNull();
    expect(entriesTransformer.to({})).toEqual({});
  });

  it('reads the entries as they are stored', () => {
    expect(entriesTransformer.from(read)).toBe(read);
  });
});
