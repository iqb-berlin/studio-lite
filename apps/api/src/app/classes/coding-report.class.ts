import {
  CodingReportCodingType,
  CodingReportDto,
  CodingReportTrainingEffort,
  CodingReportValidationProblemDto,
  CodingReportValidationStatus,
  CodingReportVariableType
} from '@studio-lite-lib/api-dto';
import {
  CodeData,
  CodingSchemeData,
  RuleSet,
  VariableCodingData
} from '@iqbspecs/coding-scheme/coding-scheme.interface';
import { Logger } from '@nestjs/common';
import { CodingSchemeFactory, CodingSchemeProblem } from '@iqb/responses';
import { hasCodingScheme, needsCoding } from '@studio-lite/shared-code';
import type { UnitForCoding } from '../services/unit.service';

/**
 * The coding report of a workspace: one row per coding variable of its units, built from the units
 * alone. {@link WorkspaceService} loads the units and hands them over. Its values are codes, which
 * the interface translates (#2180).
 */
export class CodingReportClass {
  private static readonly logger = new Logger(CodingReportClass.name);

  /**
   * One row per coding variable of every unit in the workspace: what is coded, how, and what the
   * validation of the scheme against the unit's variables says. A unit whose scheme cannot be used
   * -- missing, written by a schemer too old for it, unparsable, or failing while it is evaluated --
   * still gets a row, so the report shows the gap instead of leaving the unit out. A scheme that
   * codes no variables gives no rows: there is nothing in it to report.
   *
   * A unit without any scheme gets no row where nothing asks for one: in a workspace that hides the coding tab
   * (`schemer` among its `hiddenRoutes`), which codes nowhere in the studio (#2478), and when the unit has
   * nothing to code, as an information unit, which the unit check asks no schemer for either (#2486). A
   * scheme that is there and cannot be used is still reported.
   */
  static build(workspaceId: number, units: UnitForCoding[], hiddenRoutes: string[] = []): CodingReportDto[] {
    const codingShown = !hiddenRoutes.includes('schemer');
    return units
      .filter(unit => {
        const hasScheme = hasCodingScheme(unit.scheme);
        return hasScheme || (codingShown && needsCoding(hasScheme, unit.variables));
      })
      .flatMap(unit => CodingReportClass.buildUnitRows(workspaceId, unit));
  }

  /**
   * The rows of one unit. Whatever its scheme throws stays with this unit: it gets a single row
   * saying so, and the other units of the workspace are reported as before (#1873).
   */
  private static buildUnitRows(workspaceId: number, unit: UnitForCoding): CodingReportDto[] {
    if (!CodingReportClass.isValidScheme(unit.scheme, unit.schemer)) {
      return [CodingReportClass.invalidSchemeRow(unit, workspaceId, 'SCHEME_MISSING_OR_TOO_OLD')];
    }
    const unreadableRows = [
      CodingReportClass.invalidSchemeRow(unit, workspaceId, 'SCHEME_UNREADABLE')
    ];
    try {
      const parsedUnitScheme: CodingSchemeData = JSON.parse(unit.scheme);
      if (!parsedUnitScheme?.version) return unreadableRows;
      const validationResults = CodingSchemeFactory.validate(
        unit.variables,
        parsedUnitScheme.variableCodings
      );
      const unitDataRows: CodingReportDto[] = [];
      CodingReportClass.processVariableCodings(
        parsedUnitScheme,
        validationResults,
        unit,
        workspaceId,
        unitDataRows
      );
      return unitDataRows;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      CodingReportClass.logger.warn(`Coding scheme of unit ${unit.id} cannot be evaluated: ${reason}`);
      return unreadableRows;
    }
  }

  /**
   * Whether a unit's coding scheme can be read at all. A scheme without a schemer is the current
   * JSON format, which no longer names one; an older scheme is only usable from schemer 1.5 on.
   */
  private static isValidScheme(
    scheme: string | undefined,
    schemer: string
  ): boolean {
    if (!scheme) return false;
    if (!schemer) return true; // JSON format: schemer is no longer explicitly assigned per spec
    return schemer.split('@')[1] >= '1.5';
  }

  static processVariableCodings(
    parsedUnitScheme: CodingSchemeData,
    validationResults: CodingSchemeProblem[],
    unit: UnitForCoding,
    workspaceId: number,
    unitDataRows: CodingReportDto[]
  ): void {
    parsedUnitScheme.variableCodings
      ?.filter(vc => vc.sourceType !== 'BASE_NO_VALUE')
      .forEach((codingVariable: VariableCodingData) => {
        const validationProblems = CodingReportClass.getValidationProblems(
          validationResults,
          codingVariable
        );
        const validationStatus = CodingReportClass.getValidationStatus(
          validationProblems
        );
        const codingType = CodingReportClass.determineCodingType(codingVariable);
        const trainingEffort = CodingReportClass.determineTrainingEffort(
          codingVariable
        );
        const foundItem = CodingReportClass.findMatchingItem(
          unit,
          codingVariable
        );

        unitDataRows.push({
          unit: CodingReportClass.generateUnitLink(workspaceId, unit),
          unitKey: unit.key,
          variable: codingVariable.alias || codingVariable.id || '–',
          variableType: CodingReportClass.determineVariableType(codingVariable),
          item: foundItem?.id || '–',
          validation: validationStatus,
          validationProblems,
          codingType: codingType,
          trainingEffort: trainingEffort
        });
      });
  }

  static getValidationProblems(
    validationResults: CodingSchemeProblem[],
    codingVariable: VariableCodingData
  ): CodingReportValidationProblemDto[] {
    const codingVariableId = codingVariable.alias || codingVariable.id;
    const seenProblems = new Set<string>();

    return validationResults
      .filter(problem => problem.variableId === codingVariableId)
      .map((problem): CodingReportValidationProblemDto => ({
        type: problem.type,
        breaking: problem.breaking,
        ...(problem.code ? { code: problem.code } : {})
      }))
      .filter(problem => {
        const key = `${problem.type}|${problem.breaking}|${problem.code || ''}`;
        if (seenProblems.has(key)) return false;
        seenProblems.add(key);
        return true;
      })
      .sort((problemA, problemB) => (
        Number(problemB.breaking) - Number(problemA.breaking) ||
        problemA.type.localeCompare(problemB.type) ||
        (problemA.code || '').localeCompare(problemB.code || '')
      ));
  }

  /**
   * Whether an instruction says anything: text between its tags, or embedded media such as an
   * image or a video. The schemer's editor leaves `<p></p>` behind when emptied.
   */
  private static hasContent(html: string | undefined): boolean {
    if (!html) return false;
    return /<(img|video|audio|iframe|svg|object|embed)\b/i.test(html) ||
      html.replace(/&nbsp;|&#160;|&#xA0;/gi, ' ').split(/<[^<>]*>/).some(part => part.trim());
  }

  static getValidationStatus(
    validationProblems: CodingReportValidationProblemDto[]
  ): CodingReportValidationStatus {
    if (validationProblems.some(problem => problem.breaking)) return 'ERROR';
    if (validationProblems.length > 0) return 'WARNING';
    return 'OK';
  }

  static determineCodingType(codingVariable: VariableCodingData): CodingReportCodingType {
    let closedCoding = false;
    // A variable without codes is not coded at all, not coded by hand (#1988)
    let manualCodingOnly = (codingVariable.codes?.length ?? 0) > 0;
    let hasRules = false;

    codingVariable.codes?.forEach((code: CodeData) => {
      // Both are optional in the coding scheme spec, and a code can come without either (#1873).
      if (!CodingReportClass.hasContent(code.manualInstruction)) manualCodingOnly = false;

      (code.ruleSets ?? []).forEach((ruleSet: RuleSet) => {
        hasRules ||= ruleSet.rules.length > 0;
        manualCodingOnly &&= ruleSet.rules.length === 0;
      });

      closedCoding ||= ['RESIDUAL_AUTO', 'INTENDED_INCOMPLETE'].includes(
        code.type
      );
    });

    if (closedCoding) return 'AUTOMATIC';
    if (manualCodingOnly) return 'MANUAL';
    if (hasRules) return 'SEMI_AUTOMATIC';
    return 'NO_RULES';
  }

  static determineVariableType(codingVariable: VariableCodingData): CodingReportVariableType {
    return codingVariable.sourceType === 'BASE' ? 'BASE' : 'DERIVED';
  }

  static determineTrainingEffort(codingVariable: VariableCodingData): CodingReportTrainingEffort {
    return codingVariable.processing?.includes('CODER_TRAINING_REQUIRED') ? 'INCREASED' : 'NORMAL';
  }

  static findMatchingItem(
    unit: UnitForCoding,
    codingVariable: VariableCodingData
  ): UnitForCoding['items'][number] | undefined {
    const codingVariableId = codingVariable.alias || codingVariable.id;
    return unit.items.find(
      item => item.variableId === codingVariableId
    );
  }

  static generateUnitLink(id: number, unit: UnitForCoding): string {
    return (
      `<a href=#/a/${id}/${unit.id}>${unit.key}${unit.name ? ': ' : ''}${
        unit.name
      }</a>` || '-'
    );
  }

  private static invalidSchemeRow(
    unit: UnitForCoding,
    id: number,
    validation: CodingReportValidationStatus
  ): CodingReportDto {
    return {
      unit: CodingReportClass.generateUnitLink(id, unit),
      unitKey: unit.key,
      variable: '',
      variableType: '',
      item: '',
      validation,
      validationProblems: [],
      codingType: '',
      trainingEffort: ''
    };
  }
}
