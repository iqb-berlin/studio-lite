import { MetadataValuesEntry, TopConcept } from '@studio-lite-lib/api-dto';
import {
  diagramAxis, NO_VALUE, numberTicks, OTHERS, withoutRareValues
} from './diagram-axis.utils';
import { DiagramField, DiagramSubject } from './diagram-fields.utils';

const field = (changes: Partial<DiagramField>): DiagramField => ({
  key: 'unit.f', name: 'F', kind: 'text', concepts: [], hasAreas: false, hideNumbering: false, ...changes
});
const subject = (value?: unknown, valueAsText?: unknown): DiagramSubject => ({
  unitId: 1,
  unitKey: 'U1',
  itemId: null,
  entries: value === undefined ? {} : {
    'unit.f': {
      id: 'f', label: [], value, valueAsText
    } as unknown as MetadataValuesEntry
  }
});
const concept = (id: string, de: string, narrower: TopConcept[] = [], notation: string[] = []): TopConcept => ({
  id, prefLabel: { de, en: `${de} (en)` }, narrower, notation
});

describe('diagramAxis', () => {
  const axisOf = (changes: Partial<DiagramField>, subjects: DiagramSubject[], terms = false, language = 'de') => {
    const axis = diagramAxis(field(changes), subjects, { terms, language, noValue: 'ohne Angabe' });
    return { texts: axis.categories.map(category => category.text), places: subjects.map(axis.placesOf) };
  };
  const numbers = (...values: (number | string)[]) => values.map(value => subject({ raw: String(value) }));

  describe('of a vocabulary', () => {
    const concepts = [
      concept('low', 'sehr gering'), concept('mid', 'mittel'), concept('high', 'hoch')
    ];
    const deep = [
      concept('2', 'Lesen', [concept('2.1', 'Texte', [concept('2.1.1', 'Sachtexte')])], ['2']),
      concept('1', 'Sprechen', [concept('1.1', 'Vortragen', [], ['1.1'])], ['1'])
    ];

    it('should keep the order of the vocabulary and leave out the terms that do not occur', () => {
      const { texts } = axisOf(
        { kind: 'vocabulary', concepts }, [subject([{ id: 'high' }]), subject([{ id: 'low' }])]
      );

      expect(texts).toEqual(['sehr gering', 'hoch']);
    });

    it('should put a term at any depth to its area, and several of one area there once', () => {
      const subjects = [subject([{ id: '2.1.1' }, { id: '2.1' }]), subject([{ id: '1.1' }, { id: '2' }])];

      expect(axisOf({ kind: 'vocabulary', concepts: deep, hasAreas: true }, subjects))
        .toEqual({ texts: ['2 Lesen', '1 Sprechen'], places: [['2'], ['1', '2']] });
    });

    it('should show the single terms on demand, with their numbering unless the profile hides it', () => {
      const subjects = [subject([{ id: '1.1' }]), subject([{ id: '2.1.1' }])];
      const vocabulary = { kind: 'vocabulary' as const, concepts: deep, hasAreas: true };

      expect(axisOf(vocabulary, subjects, true).texts).toEqual(['Sachtexte', '1.1 Vortragen']);
      expect(axisOf({ ...vocabulary, hideNumbering: true }, subjects, true, 'en').texts)
        .toEqual(['Sachtexte (en)', 'Vortragen (en)']);
    });

    it('should show a term the vocabulary does not have by the label stored with it', () => {
      const subjects = [
        subject([{ id: 'gone', label: [{ lang: 'de', value: 'Früher' }] }]),
        subject([{ id: 'old', text: [{ lang: 'de', value: 'Alt' }] }]),
        subject([{ id: 'low' }])
      ];

      expect(axisOf({ kind: 'vocabulary', concepts }, subjects).texts).toEqual(['sehr gering', 'Alt', 'Früher']);
    });
  });

  it('should put those without a value last, and only where there are some', () => {
    const yesNo = { kind: 'boolean' as const, yesNo: { true: 'ja', false: 'nein' } };

    // the form stores { raw }, an older studio the plain string
    expect(axisOf(yesNo, [subject({ raw: 'false' }), subject('true')]).texts).toEqual(['ja', 'nein']);
    expect(axisOf(yesNo, [subject(), subject({ raw: 'false' })]))
      .toEqual({ texts: ['nein', 'ohne Angabe'], places: [[NO_VALUE], ['false']] });
  });

  it('should know numbers and answers that old rows hold without a text', () => {
    expect(axisOf({ kind: 'number' }, [subject(60), subject({ raw: 90 })]).texts).toEqual(['60', '90']);
    expect(axisOf({ kind: 'boolean', yesNo: { true: 'ja', false: 'nein' } }, [subject(true), subject(false)]).texts)
      .toEqual(['ja', 'nein']);
  });

  it('should show few numbers as they are, in their order', () => {
    expect(axisOf({ kind: 'number' }, numbers(10, 9, '10')).texts).toEqual(['9', '10']);
  });

  it('should put many numbers in even ranges, the empty ones between as well', () => {
    const { texts, places } = axisOf({ kind: 'number' }, numbers(80, 99, 100, 101, 110, 120, 130, 140, 310));

    expect(texts).toEqual(['50 – 99', '100 – 149', '150 – 199', '200 – 249', '250 – 299', '300 – 349']);
    expect(places[1]).toEqual(['1']);
    expect(places[2]).toEqual(['2']);
  });

  it('should put a decimal on the bound of a range into that range', () => {
    const { texts, places } = axisOf({ kind: 'number' }, numbers(0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75));

    expect(texts).toHaveLength(8);
    expect(texts[3]).toBe('0,3 – < 0,4');
    expect(places[3]).toEqual(['3']);
  });

  it('should put times in ranges of round minutes and seconds', () => {
    const { texts } = axisOf({ kind: 'duration' }, numbers(30, 45, 60, 75, 90, 105, 120, 135, 225));

    expect(texts[0]).toBe('00:30 – 00:59');
    expect(texts[texts.length - 1]).toBe('03:30 – 03:59');
  });

  it('should show a text once, sorted as everywhere, and an empty one as no value', () => {
    const text = (value: string) => subject([{ lang: 'de', value }], [{ lang: 'de', value }]);

    expect(axisOf({}, [text('Unit10'), text('Unit2'), text(' '), text('Unit2')]).texts)
      .toEqual(['Unit2', 'Unit10', 'ohne Angabe']);
  });
});

describe('numberTicks', () => {
  it.each([
    ['round numbers around them', [83, 310], [50, 100, 150, 200, 250, 300, 350]],
    ['decimals without a rest', [0.1, 0.35], [0.1, 0.15, 0.2, 0.25, 0.3, 0.35]],
    ['a single number in the middle', [7], [6, 6.5, 7, 7.5, 8]],
    ['no number at all', [], [0, 1]]
  ])('should give %s', (_, values, ticks) => {
    expect(numberTicks(values, field({ kind: 'number' }))).toEqual(ticks);
  });

  // the axis began at -5 seconds, written as 0-1:55
  it('should not go below 0 for a single time of 0', () => {
    expect(numberTicks([0], field({ kind: 'duration' }))).toEqual([0, 5]);
  });

  it('should keep a single negative number in the middle', () => {
    expect(numberTicks([-7], field({ kind: 'number' }))).toEqual([-8, -7.5, -7, -6.5, -6]);
  });
});

describe('withoutRareValues', () => {
  const text = (value: string) => subject([{ lang: 'de', value }], [{ lang: 'de', value }]);
  const axisOf = (subjects: DiagramSubject[]) => diagramAxis(
    field({}), subjects, { terms: false, language: 'de', noValue: 'none' }
  );

  it('should put the rarest values together, and keep the order of the others', () => {
    const subjects = [text('c'), text('c'), text('a'), text('a'), text('b'), text('d'), subject()];
    const axis = withoutRareValues(axisOf(subjects), subjects, 2, count => `${count} others`);

    expect(axis.categories.map(category => category.text)).toEqual(['a', 'c', '2 others', 'none']);
    expect(subjects.map(axis.placesOf)).toEqual([['c'], ['c'], ['a'], ['a'], [OTHERS], [OTHERS], [NO_VALUE]]);
  });

  it('should leave an axis alone that has few enough, not counting those without a value', () => {
    const subjects = [text('a'), text('b'), subject()];
    const axis = axisOf(subjects);

    expect(withoutRareValues(axis, subjects, 2, String)).toBe(axis);
  });
});
