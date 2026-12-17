import { CodingReportDto, CodingReportValidationStatus } from '@studio-lite-lib/api-dto';

/** What of a row of the coding report the head counts: its codes, before they are translated (#2180). */
export type CodingReportCodes = Pick<CodingReportDto, 'unitKey' | 'validation' | 'codingType' | 'trainingEffort'>;

/**
 * A part of the coding report the head counts and the table can be narrowed to. Each but the last is a code
 * of the report under its group, which makes `coding-report.<part>` its text.
 */
export type CodingReportPart =
  'coding-type.AUTOMATIC' | 'coding-type.SEMI_AUTOMATIC' | 'coding-type.MANUAL' | 'coding-type.NO_RULES' |
  'validation-status.OK' | 'validation-status.WARNING' | 'validation-status.ERROR' |
  'training-effort.INCREASED' | 'unusable-scheme';

export interface CodingReportPartCount {
  part: CodingReportPart;
  count: number;
}

export interface CodingReportSummary {
  /** the variables by how they are coded, without the kinds none is coded by, unless it is the part chosen */
  codingTypes: CodingReportPartCount[];
  /** the variables by what the validation of the scheme found, without the results none has, with the same exception */
  validations: CodingReportPartCount[];
  /** the variables whose coding asks for more training */
  increasedTraining: number;
  /** the units whose scheme is missing, too old or cannot be read */
  unusableSchemes: number;
}

const UNUSABLE_SCHEME: CodingReportValidationStatus[] = ['SCHEME_MISSING_OR_TOO_OLD', 'SCHEME_UNREADABLE'];

const isVariable = (row: CodingReportCodes): boolean => !UNUSABLE_SCHEME.includes(row.validation);

const PART_TESTS: Record<CodingReportPart, (row: CodingReportCodes) => boolean> = {
  'coding-type.AUTOMATIC': row => row.codingType === 'AUTOMATIC',
  'coding-type.SEMI_AUTOMATIC': row => row.codingType === 'SEMI_AUTOMATIC',
  'coding-type.MANUAL': row => row.codingType === 'MANUAL',
  'coding-type.NO_RULES': row => row.codingType === 'NO_RULES',
  'validation-status.OK': row => row.validation === 'OK',
  'validation-status.WARNING': row => row.validation === 'WARNING',
  'validation-status.ERROR': row => row.validation === 'ERROR',
  'training-effort.INCREASED': row => row.trainingEffort === 'INCREASED',
  'unusable-scheme': row => !isVariable(row)
};

/** Whether a row of the report belongs to the part: the rows the table keeps when the part is chosen. */
export function isInPart(row: CodingReportCodes, part: CodingReportPart): boolean {
  return PART_TESTS[part](row);
}

const countParts = (
  rows: CodingReportCodes[],
  parts: CodingReportPart[],
  chosen: CodingReportPart | null
): CodingReportPartCount[] => parts
  .map(part => ({ part, count: rows.filter(row => isInPart(row, part)).length }))
  .filter(({ part, count }) => count > 0 || part === chosen);

/**
 * The head of the coding report: its variables by how they are coded and by what the validation found, from
 * automatic to manual and from fine to broken, those that need more training, and the units that could not be
 * looked into because their scheme cannot be used. It counts the rows it is given. The part chosen stays among the
 * counts with 0 as well, so that the choice can still be seen and taken back.
 */
export function summarizeCodingReport(
  rows: CodingReportCodes[],
  chosen: CodingReportPart | null = null
): CodingReportSummary {
  return {
    codingTypes: countParts(rows, [
      'coding-type.AUTOMATIC', 'coding-type.SEMI_AUTOMATIC', 'coding-type.MANUAL', 'coding-type.NO_RULES'
    ], chosen),
    validations: countParts(rows, [
      'validation-status.OK', 'validation-status.WARNING', 'validation-status.ERROR'
    ], chosen),
    increasedTraining: rows.filter(row => isInPart(row, 'training-effort.INCREASED')).length,
    unusableSchemes: new Set(rows.filter(row => isInPart(row, 'unusable-scheme')).map(row => row.unitKey)).size
  };
}
