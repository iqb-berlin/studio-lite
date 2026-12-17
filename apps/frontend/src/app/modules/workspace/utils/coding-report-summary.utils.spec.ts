import { CodingReportCodes, isInPart, summarizeCodingReport } from './coding-report-summary.utils';

const variable = (
  codingType: CodingReportCodes['codingType'],
  validation: CodingReportCodes['validation'] = 'OK',
  trainingEffort: CodingReportCodes['trainingEffort'] = 'NORMAL'
): CodingReportCodes => ({
  unitKey: 'U1', codingType, validation, trainingEffort
});
const unusable = (unitKey: string, validation: CodingReportCodes['validation']): CodingReportCodes => ({
  unitKey, validation, codingType: '', trainingEffort: ''
});

describe('summarizeCodingReport', () => {
  const rows = [
    variable('MANUAL', 'WARNING', 'INCREASED'),
    variable('AUTOMATIC'),
    variable('NO_RULES', 'ERROR'),
    variable('AUTOMATIC', 'ERROR', 'INCREASED'),
    unusable('U2', 'SCHEME_UNREADABLE'),
    unusable('U3', 'SCHEME_MISSING_OR_TOO_OLD')
  ];

  it('should count the variables from automatic to manual and from fine to broken, leaving out what is none', () => {
    const summary = summarizeCodingReport(rows);

    expect(summary.codingTypes).toEqual([
      { part: 'coding-type.AUTOMATIC', count: 2 },
      { part: 'coding-type.MANUAL', count: 1 },
      { part: 'coding-type.NO_RULES', count: 1 }
    ]);
    expect(summary.validations).toEqual([
      { part: 'validation-status.OK', count: 1 },
      { part: 'validation-status.WARNING', count: 1 },
      { part: 'validation-status.ERROR', count: 2 }
    ]);
    expect(summary.increasedTraining).toBe(2);
  });

  it('should keep the part chosen with 0, in its place among the others', () => {
    const summary = summarizeCodingReport([variable('AUTOMATIC'), variable('NO_RULES')], 'coding-type.MANUAL');

    expect(summary.codingTypes).toEqual([
      { part: 'coding-type.AUTOMATIC', count: 1 },
      { part: 'coding-type.MANUAL', count: 0 },
      { part: 'coding-type.NO_RULES', count: 1 }
    ]);
    expect(summary.validations).toEqual([{ part: 'validation-status.OK', count: 2 }]);
  });

  // a unit whose scheme cannot be used is one row without a variable: it counts once, and in no bar
  it('should count the units whose scheme cannot be used, each once', () => {
    const summary = summarizeCodingReport([...rows, unusable('U2', 'SCHEME_UNREADABLE')]);

    expect(summary.unusableSchemes).toBe(2);
    expect(summary.codingTypes).toEqual(summarizeCodingReport(rows).codingTypes);
    expect(summary.validations).toEqual(summarizeCodingReport(rows).validations);
  });
});

describe('isInPart', () => {
  it('should keep the rows of the part chosen', () => {
    expect(isInPart(variable('SEMI_AUTOMATIC'), 'coding-type.SEMI_AUTOMATIC')).toBe(true);
    expect(isInPart(variable('AUTOMATIC'), 'coding-type.SEMI_AUTOMATIC')).toBe(false);
    expect(isInPart(variable('MANUAL', 'WARNING'), 'validation-status.WARNING')).toBe(true);
    expect(isInPart(variable('MANUAL', 'OK', 'INCREASED'), 'training-effort.INCREASED')).toBe(true);
    expect(isInPart(unusable('U2', 'SCHEME_MISSING_OR_TOO_OLD'), 'unusable-scheme')).toBe(true);
    expect(isInPart(variable('MANUAL', 'ERROR'), 'unusable-scheme')).toBe(false);
  });
});
