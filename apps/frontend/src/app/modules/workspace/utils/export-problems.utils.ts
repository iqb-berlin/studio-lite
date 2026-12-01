import { UnitExportContentsDto, UnitInListDto } from '@studio-lite-lib/api-dto';
import { VariableIdConflict } from '@studio-lite/shared-code';
import type { UnitCheckFinding } from './unit-check.utils';
import { schemeProblemFinding } from './scheme-problems.utils';
import { xmlIdFinding } from './unit-key.utils';

/** A chosen unit with what is wrong with it before the export. */
export interface UnitExportProblems {
  /** Tells the units apart: two can have the same key, one imported beside the other (#2135). */
  id: number;
  key: string;
  name?: string;
  /** A key the unit XML cannot carry as its id, as the unit check names it (#2266); only in XML. */
  keyProblem?: UnitCheckFinding;
  conflicts: VariableIdConflict[];
  /** What the schemer finds that makes the coding fail, as the unit check names it (#2135). */
  schemeProblems: UnitCheckFinding[];
}

/**
 * The chosen units whose export would go wrong, in the order chosen, with how to fix them.
 * - Both formats write an id twice where a derived alias equals an element's internal id: the
 *   Testcenter (from version 19) rejects such a unit XML, and a reader of the JSON that looks
 *   variables up by id mixes the two up (#2119).
 * - A coding the schemer rejects makes coding with the exported scheme fail (#2135) -- only when the
 *   scheme is exported. The ids are written either way: both formats carry the derived variables.
 * - A key that is no xs:ID makes the unit XML invalid, which the testcenter rejects (#2266). Checked
 *   here, from the list of units: also when the server's check could not be read.
 * `contents` holds what the server found, for the units it found something in; null where it could not
 * be read.
 */
export function exportProblems(
  unitIds: number[],
  unitList: { [group: string]: UnitInListDto[] },
  contents: UnitExportContentsDto[] | null,
  exportFormat: 'xml' | 'json',
  schemeExported: boolean
): UnitExportProblems[] {
  const unitsInList = Object.values(unitList).flat();
  return unitIds
    .map((unitId): UnitExportProblems => {
      const unit = unitsInList.find(unitInList => unitInList.id === unitId);
      const found = contents?.find(entry => entry.unitId === unitId);
      const keyProblem = exportFormat === 'xml' && unit ? xmlIdFinding(unit.key) : undefined;
      return {
        id: unitId,
        key: unit?.key ?? String(unitId),
        name: unit?.name,
        ...(keyProblem && { keyProblem }),
        conflicts: found?.variableIdConflicts ?? [],
        schemeProblems: schemeExported && found ? found.schemeProblems.map(schemeProblemFinding) : []
      };
    })
    .filter(unit => unit.keyProblem || unit.conflicts.length || unit.schemeProblems.length);
}
