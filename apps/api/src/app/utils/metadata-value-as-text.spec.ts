import { UnitMetadataValues, VocabularyValueEntry } from '@studio-lite-lib/api-dto';
import { ensureValueAsText } from './metadata-value-as-text';

describe('ensureValueAsText', () => {
  it('derives valueAsText from vocabulary entries (text, not label)', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [{ lang: 'de', value: 'Prozess' }],
          value: [{ id: 'https://w3id.org/iqb/vocab/p2', text: [{ lang: 'de', value: 'Anwenden' }] }],
          valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'Anwenden' }]);
  });

  it('combines the annotation (numbering) into valueAsText by default', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [{ lang: 'de', value: 'Prozess' }],
          value: [{
            id: 'https://w3id.org/iqb/vocab/p2',
            label: [{ lang: 'de', value: 'Anwenden' }],
            annotation: [{ lang: 'de', value: '1.2' }]
          }],
          valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: '1.2 Anwenden' }]);
  });

  it('drops the numbering when the entry hideNumbering flag is set', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [{ lang: 'de', value: 'Prozess' }],
          value: [{
            id: 'https://w3id.org/iqb/vocab/p2',
            label: [{ lang: 'de', value: 'Anwenden' }],
            annotation: [{ lang: 'de', value: '1.2' }]
          }],
          valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata, { p1: { e1: true } });

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'Anwenden' }]);
  });

  it('recomputes vocabulary valueAsText even when one was already stored (hideNumbering applies to imports)', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [{ lang: 'de', value: 'Prozess' }],
          value: [{
            id: 'https://w3id.org/iqb/vocab/p2',
            text: [{ lang: 'de', value: 'Anwenden' }],
            annotation: [{ lang: 'de', value: '1.2' }]
          }],
          valueAsText: [{ lang: 'de', value: '1.2 Anwenden' }]
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata, { p1: { e1: true } });

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'Anwenden' }]);
  });

  it('derives valueAsText from form-created vocabulary entries that carry label', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [],
          value: [{ id: 'https://w3id.org/iqb/v24/kh/r5f', label: [{ lang: 'de', value: 'nein' }] }],
          valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'nein' }]);
  });

  it('derives valueAsText from a form-created simple value object { raw, asText }', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1', label: [], value: { raw: 'true', asText: [{ lang: 'de', value: 'ja' }] }, valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'ja' }]);
  });

  it('tolerates a null element in a vocabulary value array without crashing', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [],
          value: [{ id: 'v', text: [{ lang: 'de', value: 'Anwenden' }] }, null],
          valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'Anwenden' }]);
  });

  it('keeps multilingual free text arrays as valueAsText', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [],
          value: [{ lang: 'de', value: 'Freitext' }],
          valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'Freitext' }]);
  });

  it('leaves valueAsText empty for a plain string value (not derivable)', () => {
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1', label: [], value: 'false', valueAsText: []
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([]);
  });

  it('does not overwrite an existing valueAsText for non-vocabulary values', () => {
    // Vocabulary display text is always recomputed (so hideNumbering applies),
    // but other value types keep a stored valueAsText.
    const metadata = {
      profiles: [{
        profileId: 'p1',
        entries: [{
          id: 'e1',
          label: [],
          value: [{ lang: 'de', value: 'Neu' }],
          valueAsText: [{ lang: 'de', value: 'Alt' }]
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'Alt' }]);
  });

  it('fills item profile entries and does not mutate the input', () => {
    const metadata = {
      items: [{
        id: 'ITEM1',
        profiles: [{
          profileId: 'ip1',
          entries: [{
            id: 'e1',
            label: [],
            value: [{ id: 'v', text: [{ lang: 'de', value: 'Anwenden' }] }],
            valueAsText: []
          }]
        }]
      }]
    } as unknown as UnitMetadataValues;

    const result = ensureValueAsText(metadata);

    expect(result.items[0].profiles[0].entries[0].valueAsText).toEqual([{ lang: 'de', value: 'Anwenden' }]);
    // input untouched
    expect(metadata.items[0].profiles[0].entries[0].valueAsText).toEqual([]);
  });

  // Metadata saved in one language reads in every language its profile and vocabulary have (#2207).
  describe('with the texts of the stored profile and vocabulary', () => {
    const de = (value: string) => ({ lang: 'de', value });
    const en = (value: string) => ({ lang: 'en', value });

    it('puts the field name and the term labels of every language in place of the stored copy', () => {
      const metadata = {
        profiles: [{
          profileId: 'p1',
          entries: [{
            id: 'e1',
            label: [de('Art der Daten')],
            value: [
              { id: 'dt/1', label: [de('Kompetenzdaten')], annotation: [de('1')] },
              { id: 'dt/9', label: [de('Gelöschter Begriff')] }
            ],
            valueAsText: []
          }]
        }]
      } as unknown as UnitMetadataValues;

      const result = ensureValueAsText(metadata, {}, {
        p1: {
          e1: {
            label: [de('Art der Daten'), en('Type of data')],
            terms: { 'dt/1': [de('Kompetenzdaten'), en('Skills data')] },
            notations: { 'dt/1': ['1'] }
          }
        }
      });

      const entry = result.profiles[0].entries[0];
      expect(entry.label).toEqual([de('Art der Daten'), en('Type of data')]);
      // numbering per language; a term the vocabulary no longer has keeps its stored label
      expect(entry.valueAsText).toEqual([de('1 Kompetenzdaten'), en('1 Skills data'), de('Gelöschter Begriff')]);
    });

    it('keeps the stored copy where the profile brings nothing', () => {
      const metadata = {
        profiles: [{
          profileId: 'p1',
          entries: [{
            id: 'e1', label: [de('Titel')], value: [de('Studie')], valueAsText: []
          }]
        }]
      } as unknown as UnitMetadataValues;

      const result = ensureValueAsText(metadata, {}, { p1: { e1: { label: [] } } });

      expect(result.profiles[0].entries[0].label).toEqual([de('Titel')]);
      expect(result.profiles[0].entries[0].valueAsText).toEqual([de('Studie')]);
    });

    it.each([
      ['yes from the form', { raw: 'true', asText: [de('ja')] }, [de('ja'), en('yes')]],
      ['no from the form', { raw: 'false', asText: [de('nein')] }, [de('nein'), en('no')]],
      ['yes from the legacy form, a plain string', 'true', [de('ja'), en('yes')]]
    ])('takes the text for %s from the profile', (_, value, expected) => {
      const metadata = {
        profiles: [{
          profileId: 'p1',
          entries: [{
            id: 'e1', label: [de('Mehrfachantwort')], value, valueAsText: [de('stored')]
          }]
        }]
      } as unknown as UnitMetadataValues;

      const result = ensureValueAsText(metadata, {}, {
        p1: { e1: { trueLabel: [de('ja'), en('yes')], falseLabel: [de('nein'), en('no')] } }
      });

      expect(result.profiles[0].entries[0].valueAsText).toEqual(expected);
    });

    // #2484: the exports take the text from the value. Stored there it has the languages of its time only, and
    // studios before 10.0.0 stored the text for yes beside a no as well
    it('puts the texts for yes and no into the value too, in every language of the profile', () => {
      const yesNo = {
        trueLabel: [{ lang: 'de', value: 'ja' }, { lang: 'en', value: 'yes' }],
        falseLabel: [{ lang: 'de', value: 'nein' }, { lang: 'en', value: 'no' }]
      };
      const stored = { raw: 'false', asText: [{ lang: 'de', value: 'ja' }] };
      const metadata = {
        profiles: [{ profileId: 'p1', entries: [{ id: 'spf', label: [], value: stored }] }]
      } as unknown as UnitMetadataValues;

      const [entry] = ensureValueAsText(metadata, {}, { p1: { spf: yesNo } }).profiles[0].entries;

      expect(entry.value).toEqual({ raw: 'false', asText: yesNo.falseLabel });
      expect(entry.valueAsText).toEqual(yesNo.falseLabel);
      expect(stored.asText).toEqual([{ lang: 'de', value: 'ja' }]);
    });

    // #2362: an older value carries its numbering in the stored text, which the term label replaces
    describe('the numbering of a term', () => {
      const texts = {
        p1: { e1: { terms: { 'li/1': [de('Leitidee Zahl'), en('Number')] }, notations: { 'li/1': ['1'] } } }
      };
      const entryOf = (term: object, hideNumbering = {}) => ensureValueAsText({
        profiles: [{
          profileId: 'p1',
          entries: [{
            id: 'e1', label: [de('Leitidee')], value: [term], valueAsText: []
          }]
        }]
      } as unknown as UnitMetadataValues, hideNumbering, texts).profiles[0].entries[0];

      it.each([
        ['saved by the older form', { id: 'li/1', label: [de('1 Leitidee Zahl')], annotation: [] }],
        ['imported from XML', { id: 'li/1', text: [de('1 Leitidee Zahl')] }]
      ])('comes from the vocabulary for a value %s', (_, term) => {
        const entry = entryOf(term);

        expect(entry.valueAsText).toEqual([de('1 Leitidee Zahl'), en('1 Number')]);
        // copying and the export take the value as it is resolved here
        expect((entry.value as VocabularyValueEntry[])[0].annotation).toEqual([de('1')]);
      });

      it('stays out where the field hides it', () => {
        const entry = entryOf({ id: 'li/1', text: [de('1 Leitidee Zahl')] }, { p1: { e1: true } });

        expect(entry.valueAsText).toEqual([de('Leitidee Zahl'), en('Number')]);
      });

      // the stored numbering is a copy, and the vocabulary may have numbered its terms anew
      it('is the vocabulary\'s where the value carries another', () => {
        const entry = entryOf({ id: 'li/1', label: [de('Leitidee Zahl')], annotation: [de('2')] });

        expect(entry.valueAsText).toEqual([de('1 Leitidee Zahl'), en('1 Number')]);
        expect((entry.value as VocabularyValueEntry[])[0].annotation).toEqual([de('1')]);
      });

      it('is none where the vocabulary has none', () => {
        const entry = ensureValueAsText({
          profiles: [{
            profileId: 'p1',
            entries: [{
              id: 'e1',
              label: [de('Leitidee')],
              value: [{ id: 'li/1', label: [de('Leitidee Zahl')], annotation: [de('2')] }]
            }]
          }]
        } as unknown as UnitMetadataValues, {}, {
          p1: { e1: { terms: { 'li/1': [de('Leitidee Zahl')] } } }
        }).profiles[0].entries[0];

        expect(entry.valueAsText).toEqual([de('Leitidee Zahl')]);
        expect((entry.value as VocabularyValueEntry[])[0].annotation).toEqual([]);
      });

      // as the form takes and saves only the first
      it('is the first of a term with several', () => {
        const entry = ensureValueAsText({
          profiles: [{
            profileId: 'p1',
            entries: [{ id: 'e1', label: [de('Leitidee')], value: [{ id: 'li/1', text: [de('1 Leitidee Zahl')] }] }]
          }]
        } as unknown as UnitMetadataValues, {}, {
          p1: { e1: { terms: { 'li/1': [de('Leitidee Zahl')] }, notations: { 'li/1': ['1', 'L1'] } } }
        }).profiles[0].entries[0];

        expect((entry.value as VocabularyValueEntry[])[0].annotation).toEqual([de('1')]);
      });

      it('comes from the vocabulary where an imported annotation is no list', () => {
        const entry = entryOf({ id: 'li/1', text: [de('1 Leitidee Zahl')], annotation: '1' });

        expect(entry.valueAsText).toEqual([de('1 Leitidee Zahl'), en('1 Number')]);
      });
    });
  });
});
