import { MetadataValuesEntry } from '@studio-lite-lib/api-dto';
import { withOwnText } from './metadata-own-text';

// #2484: valueAsText is not stored; where it is the only text, the text moves into the value
describe('withOwnText', () => {
  const ja = { lang: 'de', value: 'ja' };
  const entry = (value: unknown, valueAsText?: unknown) => ({
    id: 'e1', label: [], value, ...(valueAsText !== undefined && { valueAsText })
  }) as unknown as MetadataValuesEntry;

  it('should leave an entry without valueAsText as it is', () => {
    const stored = entry('true');

    expect(withOwnText(stored)).toBe(stored);
  });

  it('should drop it where the value has its text', () => {
    const value = { raw: 'true', asText: [ja] };

    expect(withOwnText(entry(value, [{ lang: 'de', value: 'wahr' }]))).toEqual(entry(value));
  });

  it('should move the only text of a plain value into it, from a list and from one object', () => {
    const moved = entry({ raw: 'true', asText: [ja] });

    expect(withOwnText(entry('true', [ja]))).toEqual(moved);
    expect(withOwnText(entry('true', ja))).toEqual(moved);
  });

  it('should move it into a value whose own text is missing or blank', () => {
    expect(withOwnText(entry({ raw: 'true' }, [ja]))).toEqual(entry({ raw: 'true', asText: [ja] }));
    expect(withOwnText(entry({ raw: 'true', asText: [{ lang: 'de', value: '' }] }, [ja])))
      .toEqual(entry({ raw: 'true', asText: [ja] }));
  });

  it('should move no blank language along', () => {
    expect(withOwnText(entry('true', [ja, { lang: 'en', value: '' }])))
      .toEqual(entry({ raw: 'true', asText: [ja] }));
  });

  it('should keep a plain value without a text plain', () => {
    expect(withOwnText(entry('62', []))).toEqual(entry('62'));
    expect(withOwnText(entry('62', { lang: 'de', value: '' }))).toEqual(entry('62'));
  });

  it('should drop it beside the terms of a vocabulary and the texts of a text field', () => {
    const terms = [{ id: 'https://w3id.org/iqb/v24/kh/b6h', text: [{ lang: 'de', value: 'optional' }] }];
    const texts = [{ lang: 'de', value: 'Ana' }, { lang: 'en' }];

    expect(withOwnText(entry(terms, [{ lang: 'de', value: 'optional' }]))).toEqual(entry(terms));
    expect(withOwnText(entry(texts, [{ lang: 'de', value: 'Ana' }, { lang: 'en', value: '' }]))).toEqual(entry(texts));
    expect(withOwnText(entry([], []))).toEqual(entry([]));
  });

  it('should leave an entry of another shape as it came, its valueAsText included', () => {
    [[{ text: 'Ana' }], null, 5, { amount: 5 }, { raw: 5 }].forEach(value => {
      const stored = entry(value, [ja]);

      expect(withOwnText(stored)).toBe(stored);
    });
    expect(withOwnText(null as unknown as MetadataValuesEntry)).toBeNull();
  });

  it('should not change the entry it is given', () => {
    const given = entry('true', [ja]);

    withOwnText(given);

    expect(given).toEqual(entry('true', [ja]));
  });
});
