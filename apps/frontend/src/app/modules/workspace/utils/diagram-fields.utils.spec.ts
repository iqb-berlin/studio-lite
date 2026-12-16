import { MDProfileEntry } from '@iqbspecs/metadata-profile';
import { MetadataValuesEntry, TopConcept, UnitMetadataReportDto } from '@studio-lite-lib/api-dto';
import {
  chosenField, diagramFields, DiagramSubject, diagramSubjects
} from './diagram-fields.utils';

const de = (value: string) => [{ lang: 'de', value }];
const entry = (id: string, type: string, parameters: unknown = null): MDProfileEntry => ({
  id, label: [...de(`Feld ${id}`), { lang: 'en', value: `Field ${id}` }], type, parameters
} as MDProfileEntry);
const concept = (id: string, narrower: TopConcept[] = []): TopConcept => ({
  id, notation: [], prefLabel: { de: id }, narrower
});

describe('diagram fields', () => {
  const vocabularies: Record<string, TopConcept[]> = { flat: [concept('a')], deep: [concept('a', [concept('a1')])] };
  const conceptsOf = (url: string) => vocabularies[url] ?? [];
  const keys = (level: 'units' | 'items', unit: MDProfileEntry[], item: MDProfileEntry[]) => diagramFields(
    level, { unit, item }, conceptsOf, 'de'
  ).map(field => field.key);

  it('should offer units the fields of their profile, and items theirs before those of their unit', () => {
    const unit = [entry('s1', 'NUMBER')];
    const item = [entry('s1', 'VOCABULARY', { url: 'flat' })];

    expect(keys('units', unit, item)).toEqual(['unit.s1']);
    expect(keys('items', unit, item)).toEqual(['item.s1', 'unit.s1']);
  });

  it('should leave out texts over several lines and with markup', () => {
    const unit = [
      entry('author', 'TEXT', { format: 'SINGLE' }), entry('old', 'TEXT'),
      entry('transcript', 'TEXT', { format: 'MULTILINE' }), entry('html', 'TEXT', { format: 'HTML' })
    ];

    expect(keys('units', unit, [])).toEqual(['unit.author', 'unit.old']);
  });

  it('should name a field in the language of the interface, and yes and no by the profile', () => {
    const [field] = diagramFields('units', {
      unit: [entry('a1', 'BOOLEAN', { trueLabel: de('ja'), falseLabel: [] })], item: []
    }, conceptsOf, 'en');

    expect(field.name).toBe('Field a1');
    expect(field.yesNo).toEqual({ true: 'ja', false: 'false' });
  });

  it.each([
    ['a vocabulary with levels', { url: 'deep' }, true],
    ['a vocabulary without', { url: 'flat' }, false],
    ['a field that takes the top level only', { url: 'deep', maxLevel: 1 }, false],
    ['a vocabulary that could not be loaded', { url: 'gone' }, false]
  ])('should know whether areas group the values: %s', (_, parameters, hasAreas) => {
    const [field] = diagramFields(
      'units', { unit: [entry('v', 'VOCABULARY', parameters)], item: [] }, conceptsOf, 'de'
    );

    expect(field.hasAreas).toBe(hasAreas);
  });

  describe('chosenField', () => {
    const fields = diagramFields('units', {
      unit: [entry('n', 'NUMBER'), entry('v', 'VOCABULARY', { url: 'flat' }), entry('b', 'BOOLEAN')], item: []
    }, conceptsOf, 'de');
    const [numberField, vocabularyField, yesNoField] = fields;
    const filledIn = (...filled: string[]) => [{
      entries: Object.fromEntries(filled.map(key => [key, {}]))
    }] as unknown as DiagramSubject[];

    it('should take the field the address names', () => {
      expect(chosenField(fields, 'unit.n', [])).toBe(numberField);
    });

    it('should give way to a field with few values, another than on the other axis', () => {
      expect(chosenField(fields, 'item.gone', [])).toBe(vocabularyField);
      expect(chosenField(fields, null, [], vocabularyField)).toBe(yesNoField);
    });

    it('should rather give way to a field somebody filled in', () => {
      expect(chosenField(fields, null, filledIn('unit.n', 'unit.b'))).toBe(yesNoField);
      expect(chosenField(fields, null, filledIn('unit.n'))).toBe(numberField);
    });

    it('should show the only field on both axes', () => {
      expect(chosenField([numberField], null, [], numberField)).toBe(numberField);
      expect(chosenField([], null, [])).toBeUndefined();
    });
  });

  describe('diagramSubjects', () => {
    const value = (id: string, text: string) => ({ id, label: [], value: de(text) }) as unknown as MetadataValuesEntry;
    const report = [{
      id: 7,
      key: 'U7',
      metadata: {
        profiles: [
          { profileId: 'old', order: -1, entries: [value('s1', 'hidden')] },
          { profileId: 'now', order: 0, entries: [value('s1', 'of the unit')] }
        ],
        items: [{ id: '01', profiles: [{ order: 0, entries: [value('s1', 'of the item')] }] }, {}]
      }
    }, { id: 8, key: 'U8', metadata: {} }] as UnitMetadataReportDto[];
    const names = new Map([[7, 'Sieben']]);

    it('should take the current profile of each unit, and units without metadata as well', () => {
      const subjects = diagramSubjects('units', report, names);

      expect(subjects.map(({ unitKey, unitName, itemId }) => [unitKey, unitName, itemId]))
        .toEqual([['U7', 'Sieben', null], ['U8', undefined, null]]);
      expect(subjects[0].entries).toEqual({ 'unit.s1': value('s1', 'of the unit') });
    });

    it('should give an item its own fields and those of its unit, though both have the same id', () => {
      const subjects = diagramSubjects('items', report, names);

      expect(subjects.map(({ unitKey, itemId }) => [unitKey, itemId])).toEqual([['U7', '01'], ['U7', '']]);
      expect(subjects[0].entries).toEqual({
        'unit.s1': value('s1', 'of the unit'), 'item.s1': value('s1', 'of the item')
      });
    });
  });
});
