import {
  cellValues, distinctValues, filterKind, isComplete, matchesFilter, matchesFilters, MetadataFilter,
  MetadataFilterCondition
} from './metadata-filter.utils';

const filter = (condition: MetadataFilterCondition, ...values: string[]): MetadataFilter => ({
  column: 'c', condition, values
});

describe('metadata filters (#677)', () => {
  it.each<[MetadataFilterCondition, string[], string[], boolean]>([
    ['contains', ['score'], ['Score_total'], true],
    ['contains', ['score'], ['total'], false],
    ['not-contains', ['score'], ['total'], true],
    ['not-contains', ['score'], [], true],
    ['is', [' mathematik '], ['Mathematik'], true],
    ['is', ['Mathe'], ['Mathematik'], false],
    ['is-not', ['Mathe'], ['Mathematik'], true],
    ['empty', [], [], true],
    ['empty', [], ['x'], false],
    ['not-empty', [], ['x'], true],
    ['not-empty', [], [], false]
  ])('%s %j passes the cell %j: %s', (condition, values, cell, passes) => {
    expect(matchesFilter(cell, filter(condition, ...values))).toBe(passes);
  });

  it('passes a cell with several terms if one of them is chosen', () => {
    const subjects = filter('one-of', 'Mathematik', 'Deutsch');

    expect(matchesFilter(['Englisch', 'Deutsch'], subjects)).toBe(true);
    expect(matchesFilter(['Englisch'], subjects)).toBe(false);
    expect(matchesFilter([], subjects)).toBe(false);
  });

  it.each<[MetadataFilterCondition, string[], string, boolean]>([
    ['equal', ['8'], '8', true],
    ['equal', ['8'], '8.0', true],
    ['greater', ['0,5'], '0.75', true],
    ['greater', ['8'], '10', true],
    ['less', ['8'], '10', false],
    ['between', ['5', '8'], '5', true],
    ['between', ['5', '8'], '8', true],
    ['between', ['5', '8'], '9', false],
    ['greater', ['8'], 'zehn', false],
    ['less', ['8'], '', false]
  ])('compares %s %j with the cell "%s" as numbers: %s', (condition, values, cell, passes) => {
    expect(matchesFilter(cellValues(cell), filter(condition, ...values))).toBe(passes);
  });

  it('joins filters on different columns with AND', () => {
    const row: Record<string, string[]> = { subject: ['Deutsch'], grade: ['8'] };
    const subjects: MetadataFilter = { column: 'subject', condition: 'one-of', values: ['Mathematik', 'Deutsch'] };

    expect(matchesFilters(column => row[column] ?? [], [
      subjects, { column: 'grade', condition: 'equal', values: ['8'] }
    ])).toBe(true);
    expect(matchesFilters(column => row[column] ?? [], [
      subjects, { column: 'grade', condition: 'equal', values: ['9'] }
    ])).toBe(false);
    expect(matchesFilters(column => row[column] ?? [], [])).toBe(true);
  });

  it('reads the values of a cell line by line, and offers each value once, sorted', () => {
    expect(cellValues(' Zahlen \n\nRaum')).toEqual(['Zahlen', 'Raum']);
    expect(distinctValues([['Zahlen', 'Raum'], ['raum'], ['Raum']])).toEqual(['raum', 'Raum', 'Zahlen']);
  });

  it.each([
    ['NUMBER', 'number'], ['Boolean', 'boolean'], ['VOCABULARY', 'vocabulary'], ['TEXT', 'text'], [undefined, 'text']
  ])('filters a field of type %s as %s', (type, kind) => {
    expect(filterKind(type)).toBe(kind);
  });

  it.each<[MetadataFilter, boolean]>([
    [filter('contains', ' '), false],
    [filter('contains', 'a'), true],
    [filter('greater', 'acht'), false],
    [filter('greater', '8'), true],
    [filter('between', '5'), false],
    [filter('between', '5', '8'), true],
    [filter('between', '8', '5'), false],
    [filter('one-of'), false],
    [filter('one-of', 'Deutsch'), true],
    [filter('empty'), true]
  ])('takes %j as complete: %s', (incomplete, complete) => {
    expect(isComplete(incomplete)).toBe(complete);
  });
});
