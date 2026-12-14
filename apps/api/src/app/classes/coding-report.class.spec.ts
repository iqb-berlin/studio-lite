import { Logger } from '@nestjs/common';
import { createMock } from '@golevelup/ts-jest';
import { CodingReportValidationProblemDto } from '@studio-lite-lib/api-dto';
import { VariableCodingData } from '@iqbspecs/coding-scheme/coding-scheme.interface';
import { CodingSchemeProblem } from '@iqb/responses';
import type { UnitForCoding } from '../services/unit.service';
import { CodingReportClass } from './coding-report.class';

describe('CodingReportClass', () => {
  describe('build', () => {
    it('returns no rows for no units', () => {
      expect(CodingReportClass.build(1, [])).toEqual([]);
    });

    it('keeps activated no-value variables and alias chains free of breaking errors', () => {
      const units = [{
        id: 10,
        key: 'DLB007',
        name: '',
        schemer: 'schemer@2.8.1',
        variables: [
          { id: 'marking-panel_1', type: 'no-value' },
          { id: 'id04', type: 'string' },
          { id: '02', type: 'string' }
        ],
        items: [],
        scheme: JSON.stringify({
          version: '2.5',
          variableCodings: [{
            id: 'marking-panel_1',
            alias: '_08_reached',
            sourceType: 'BASE',
            sourceParameters: {
              processing: ['TAKE_DISPLAYED_AS_VALUE_CHANGED']
            },
            codes: [{
              id: 0,
              type: 'INTENDED_INCOMPLETE',
              score: 0,
              label: '',
              manualInstruction: '',
              ruleSetOperatorAnd: false,
              ruleSets: []
            }]
          }, {
            id: 'id04', alias: '02', sourceType: 'BASE', codes: []
          }, {
            id: '02', alias: '05', sourceType: 'BASE', codes: []
          }]
        })
      }] as unknown as UnitForCoding[];

      const result = CodingReportClass.build(1, units);

      expect(result.find(row => row.variable === '_08_reached')?.validation)
        .toBe('OK');
      expect(result.every(row => row.validation !== 'ERROR')).toBe(true);
    });

    // A list stored in the VariableInfo 2.x spelling is read as such (#1708).
    it('reads variable types in the 2.x spelling', () => {
      const units = [{
        id: 11,
        key: 'VI2',
        name: '',
        schemer: 'schemer@2.8.1',
        variables: [
          { id: 'panel', type: 'NO_VALUE' },
          { id: 'count', type: 'NUMBER' }
        ],
        items: [],
        scheme: JSON.stringify({
          version: '2.5',
          variableCodings: [{
            id: 'panel', alias: 'panel', sourceType: 'BASE_NO_VALUE', codes: []
          }, {
            id: 'count',
            alias: 'count',
            sourceType: 'BASE',
            codes: [{
              id: 1,
              type: 'FULL_CREDIT',
              score: 1,
              label: '',
              manualInstruction: '',
              ruleSetOperatorAnd: false,
              ruleSets: [{ ruleOperatorAnd: false, rules: [{ method: 'NUMERIC_MATCH', parameters: ['1'] }] }]
            }]
          }]
        })
      }] as unknown as UnitForCoding[];

      const result = CodingReportClass.build(1, units);

      expect(result.every(row => row.validation !== 'ERROR')).toBe(true);
    });

    // A scheme whose codes carry no rule sets of their own failed the whole report (#1873).
    it('reports a unit whose codes have no rule sets without adding validation problems (#1873)', () => {
      const units = [createMock<UnitForCoding>({
        id: 13,
        key: 'UNIT1',
        name: '',
        schemer: 'iqb-schemer@2.8',
        variables: [
          { id: 'auto_1', type: 'string' },
          { id: 'manual_1', type: 'string' }
        ],
        items: [],
        scheme: JSON.stringify({
          version: '3.0',
          variableCodings: [{
            id: 'auto_1',
            alias: 'auto_1',
            sourceType: 'BASE',
            ruleSets: [{
              ruleSetType: 'MATCH', ruleSetOperator: 'OR', ruleSetValue: 'a', rules: []
            }],
            codes: [
              {
                id: 1, score: 1, type: 'FULL_CREDIT', ruleSetIndex: 0, manualInstruction: ''
              },
              {
                id: 0, score: 0, type: 'RESIDUAL_AUTO', ruleSetIndex: null, manualInstruction: ''
              }
            ]
          }, {
            id: 'manual_1',
            alias: 'manual_1',
            sourceType: 'BASE',
            codes: [
              {
                id: 1, score: 1, type: 'FULL_CREDIT', ruleSetIndex: null, manualInstruction: '<p>Anweisung A</p>'
              },
              {
                id: 0, score: 0, type: 'NO_CREDIT', ruleSetIndex: null, manualInstruction: '<p>Anweisung B</p>'
              }
            ]
          }]
        })
      })];

      const result = CodingReportClass.build(1, units);

      expect(result.map(row => [row.variable, row.codingType, row.validation])).toEqual([
        ['auto_1', 'AUTOMATIC', 'OK'],
        ['manual_1', 'MANUAL', 'OK']
      ]);
      expect(result.map(row => row.validationProblems)).toEqual([[], []]);
    });

    it('reports a unit whose scheme cannot be used with one row', () => {
      const units = [{
        id: 12, key: 'OLD', name: 'Alt', schemer: 'schemer@1.4.0', scheme: '{}'
      }] as UnitForCoding[];

      expect(CodingReportClass.build(3, units)).toEqual([{
        unit: '<a href=#/a/3/12>OLD: Alt</a>',
        unitKey: 'OLD',
        variable: '',
        variableType: '',
        item: '',
        validation: 'SCHEME_MISSING_OR_TOO_OLD',
        validationProblems: [] as CodingReportValidationProblemDto[],
        codingType: '',
        trainingEffort: ''
      }]);
    });

    it.each([undefined, ''])('reports a unit with the scheme %p with one row', scheme => {
      const rows = CodingReportClass.build(3, [{
        id: 12, key: 'K', name: '', schemer: '', scheme
      }] as UnitForCoding[]);

      expect(rows.map(row => row.validation)).toEqual(['SCHEME_MISSING_OR_TOO_OLD']);
    });

    // Where the coding tab is hidden, nothing is coded in the studio (#2478).
    describe('in a workspace that hides the coding tab', () => {
      const unitWith = (key: string, scheme: string | undefined, schemer = '') => ({
        id: 12, key, name: '', schemer, scheme
      }) as UnitForCoding;

      it('gives a unit without a scheme no row, and one with a scheme too old or unreadable its row', () => {
        const rows = CodingReportClass.build(3, [
          unitWith('NONE', undefined),
          unitWith('EMPTY', ''),
          unitWith('OLD', '{}', 'schemer@1.4.0'),
          unitWith('NOVERSION', '{}')
        ], ['schemer']);

        expect(rows.map(row => [row.unitKey, row.validation])).toEqual([
          ['OLD', 'SCHEME_MISSING_OR_TOO_OLD'],
          ['NOVERSION', 'SCHEME_UNREADABLE']
        ]);
      });

      it('still asks for a scheme where only other tabs are hidden', () => {
        const rows = CodingReportClass.build(3, [unitWith('NONE', undefined)], ['editor']);

        expect(rows.map(row => row.validation)).toEqual(['SCHEME_MISSING_OR_TOO_OLD']);
      });
    });

    // An information unit has nothing to code, and the unit check asks it for no schemer (#2486).
    describe('with a unit without a scheme', () => {
      const unitWithVariables = (key: string, variables: unknown) => ({
        id: 12, key, name: '', schemer: '', scheme: undefined, variables
      }) as unknown as UnitForCoding;

      it('gives no row to one whose elements all have no value, in either spelling', () => {
        const rows = CodingReportClass.build(3, [
          unitWithVariables('INFO1', [{ id: 'text_1', type: 'no-value' }]),
          unitWithVariables('INFO2', [{ id: 'text_1', type: 'NO_VALUE' }, { id: 'image_1', type: 'no-value' }])
        ]);

        expect(rows).toEqual([]);
      });

      it('asks for a scheme where something is to code, or not known to be nothing', () => {
        const rows = CodingReportClass.build(3, [
          unitWithVariables('MIXED', [{ id: 'text_1', type: 'no-value' }, { id: 'text_2', type: 'string' }]),
          unitWithVariables('UNKNOWN', undefined),
          unitWithVariables('NONE', [])
        ]);

        expect(rows.map(row => [row.unitKey, row.validation])).toEqual([
          ['MIXED', 'SCHEME_MISSING_OR_TOO_OLD'],
          ['UNKNOWN', 'SCHEME_MISSING_OR_TOO_OLD'],
          ['NONE', 'SCHEME_MISSING_OR_TOO_OLD']
        ]);
      });
    });

    // The JSON format of the scheme names no schemer.
    it('reads a scheme without a schemer, finding the item of a coding without alias by its id', () => {
      const units = [{
        id: 13,
        key: 'K',
        name: '',
        schemer: '',
        variables: [{ id: 'v1', type: 'string' }],
        items: [{ id: 'I1', variableId: 'v1' }],
        scheme: JSON.stringify({ version: '3.0', variableCodings: [{ id: 'v1', sourceType: 'BASE', codes: [] }] })
      }] as unknown as UnitForCoding[];

      expect(CodingReportClass.build(3, units)).toEqual([
        expect.objectContaining({ variable: 'v1', item: 'I1' })
      ]);
    });

    // A scheme that fails while it is evaluated stays with its unit (#1873).
    describe('with a unit whose scheme cannot be evaluated', () => {
      const unreadableRow = (id: number, key: string) => ({
        unit: `<a href=#/a/1/${id}>${key}</a>`,
        unitKey: key,
        variable: '',
        variableType: '',
        item: '',
        validation: 'SCHEME_UNREADABLE',
        validationProblems: [] as CodingReportValidationProblemDto[],
        codingType: '',
        trainingEffort: ''
      });
      const unit = (id: number, key: string, scheme: string) => createMock<UnitForCoding>({
        id,
        key,
        name: '',
        schemer: '',
        variables: [{ id: 'v1', type: 'string' }, { id: 'v2', type: 'string' }],
        items: [],
        scheme
      });
      const codedVariable = (id: string) => ({
        id,
        alias: id,
        sourceType: 'BASE',
        codes: [{
          id: 1,
          type: 'FULL_CREDIT',
          manualInstruction: '',
          ruleSets: [{ rules: [{ method: 'MATCH', parameters: ['a'] }] }]
        }]
      });
      let warn: jest.SpyInstance;

      beforeEach(() => {
        warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
      });

      afterEach(() => {
        warn.mockRestore();
      });

      it('reports the other units and gives it one row', () => {
        const units = [
          unit(1, 'GOOD', JSON.stringify({ version: '3.0', variableCodings: [codedVariable('v1')] })),
          unit(2, 'BROKEN', JSON.stringify({
            version: '3.0',
            variableCodings: [{ ...codedVariable('v1'), codes: [{ id: 1, ruleSets: [{}] }] }]
          }))
        ];

        expect(CodingReportClass.build(1, units)).toEqual([
          expect.objectContaining({ variable: 'v1', codingType: 'SEMI_AUTOMATIC' }),
          unreadableRow(2, 'BROKEN')
        ]);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('unit 2'));
      });

      it('drops the rows its scheme gave before it failed', () => {
        const units = [unit(3, 'HALF', JSON.stringify({
          version: '3.0',
          variableCodings: [codedVariable('v1'), {
            id: 'v2', alias: 'v2', sourceType: 'BASE', codes: {}
          }]
        }))];

        expect(CodingReportClass.build(1, units)).toEqual([unreadableRow(3, 'HALF')]);
      });

      it('gives one row to a scheme that is no JSON', () => {
        expect(CodingReportClass.build(1, [unit(4, 'NOJSON', '{"version": ')]))
          .toEqual([unreadableRow(4, 'NOJSON')]);
      });

      it('gives one row to a scheme without version', () => {
        const units = [unit(5, 'NOVERSION', JSON.stringify({ variableCodings: [codedVariable('v1')] }))];

        expect(CodingReportClass.build(1, units)).toEqual([unreadableRow(5, 'NOVERSION')]);
        expect(warn).not.toHaveBeenCalled();
      });
    });
  });

  describe('coding report validation aggregation', () => {
    const codingVariable = {
      id: 'technical-id', alias: 'public-id'
    } as VariableCodingData;

    it('deduplicates and sorts all problems with breaking problems first', () => {
      const validationResults: CodingSchemeProblem[] = [{
        type: 'VACANT',
        breaking: false,
        variableId: 'public-id',
        variableLabel: ''
      }, {
        type: 'SOURCE_MISSING',
        breaking: true,
        variableId: 'public-id',
        variableLabel: '',
        code: '2'
      }, {
        type: 'SOURCE_MISSING',
        breaking: true,
        variableId: 'public-id',
        variableLabel: '',
        code: '2'
      }];

      const validationProblems = CodingReportClass.getValidationProblems(
        validationResults,
        codingVariable
      );

      expect(validationProblems).toEqual([{
        type: 'SOURCE_MISSING', breaking: true, code: '2'
      }, {
        type: 'VACANT', breaking: false
      }]);
      expect(
        CodingReportClass.getValidationStatus(validationProblems)
      ).toBe('ERROR');
    });

    it('finds the problems of a coding without alias by its id', () => {
      expect(CodingReportClass.getValidationProblems(
        [{
          type: 'VACANT', breaking: false, variableId: 'v1', variableLabel: ''
        }],
        { id: 'v1' } as VariableCodingData
      )).toEqual([{ type: 'VACANT', breaking: false }]);
    });

    it('sorts problems of the same weight by type, then by code', () => {
      const problem = (type: string, code: string) => ({
        type, breaking: false, variableId: 'public-id', variableLabel: '', code
      }) as CodingSchemeProblem;

      expect(CodingReportClass.getValidationProblems(
        [problem('VACANT', '1'), problem('SOURCE_MISSING', '2'), problem('SOURCE_MISSING', '1')],
        codingVariable
      ).map(({ type, code }) => `${type} ${code}`)).toEqual(['SOURCE_MISSING 1', 'SOURCE_MISSING 2', 'VACANT 1']);
    });

    it('reports warnings when no problem is breaking', () => {
      expect(CodingReportClass.getValidationStatus([{
        type: 'VACANT', breaking: false
      }])).toBe('WARNING');
      expect(CodingReportClass.getValidationStatus([])).toBe('OK');
    });
  });

  describe('determineCodingType', () => {
    it('maps closed coding to AUTOMATIC', () => {
      const codingType = CodingReportClass.determineCodingType({
        codes: [{
          type: 'RESIDUAL_AUTO',
          manualInstruction: '',
          ruleSets: [{ rules: [] }]
        }]
      } as unknown as VariableCodingData);

      expect(codingType).toBe('AUTOMATIC');
    });

    it('maps rules-based coding to SEMI_AUTOMATIC', () => {
      const codingType = CodingReportClass.determineCodingType({
        codes: [{
          manualInstruction: '',
          ruleSets: [{ rules: [{ method: 'MATCH', parameters: ['a'] }] }]
        }]
      } as unknown as VariableCodingData);

      expect(codingType).toBe('SEMI_AUTOMATIC');
    });

    it('maps manual coding to MANUAL', () => {
      const codingType = CodingReportClass.determineCodingType({
        codes: [{
          manualInstruction: 'Hinweis',
          ruleSets: [{ rules: [] }]
        }]
      } as unknown as VariableCodingData);

      expect(codingType).toBe('MANUAL');
    });

    it('maps codes without instruction and without rules to NO_RULES', () => {
      const codingType = CodingReportClass.determineCodingType({
        codes: [{
          type: 'FULL_CREDIT',
          manualInstruction: '',
          ruleSets: [{ rules: [] }]
        }]
      } as unknown as VariableCodingData);

      expect(codingType).toBe('NO_RULES');
    });

    // A variable without codes counted as coded by hand (#1988).
    it.each([[[]], [undefined]])('maps a variable with codes %j to NO_RULES', codes => {
      const codingType = CodingReportClass.determineCodingType({
        id: 'v', sourceType: 'BASE', codes
      } as unknown as VariableCodingData);

      expect(codingType).toBe('NO_RULES');
    });

    // Codes without rule sets or manual instruction, both optional in the spec (#1873).
    it('maps manual codes without rule sets to MANUAL', () => {
      const codingType = CodingReportClass.determineCodingType({
        id: 'v',
        sourceType: 'BASE',
        codes: [{ id: 1, type: 'FULL_CREDIT', manualInstruction: '<p>Anweisung A</p>' },
          { id: 0, type: 'NO_CREDIT', manualInstruction: '<p>Anweisung B</p>' }]
      });

      expect(codingType).toBe('MANUAL');
    });

    // the schemer's editor leaves <p></p> behind when an instruction is emptied
    it.each(['<p>&nbsp;</p>', '<p>&#160;</p>', '<P>&#xa0;</P>', '<p></p>'])(
      'does not count the emptied instruction %s as manual coding',
      manualInstruction => {
        expect(CodingReportClass.determineCodingType({
          id: 'v',
          sourceType: 'BASE',
          codes: [{ id: 1, type: 'FULL_CREDIT', manualInstruction }]
        })).toBe('NO_RULES');
      }
    );

    it('maps closed codes without rule sets to AUTOMATIC', () => {
      const codingType = CodingReportClass.determineCodingType({
        id: 'v',
        sourceType: 'BASE',
        codes: [{ id: 1, type: 'FULL_CREDIT', manualInstruction: '' },
          { id: 0, type: 'RESIDUAL_AUTO', manualInstruction: '' }]
      });

      expect(codingType).toBe('AUTOMATIC');
    });

    it('maps codes without rule sets and manual instruction to NO_RULES', () => {
      const codingType = CodingReportClass.determineCodingType({
        id: 'v',
        sourceType: 'BASE',
        codes: [{ id: 1, type: 'FULL_CREDIT' }]
      });

      expect(codingType).toBe('NO_RULES');
    });

    it.each([
      '<p><strong>Anweisung</strong></p>',
      '<p><img src="beispiel.png"></p>',
      '<IMG SRC="beispiel.png">',
      '<p><video src="beispiel.mp4"></video></p>',
      '<p><audio src="beispiel.mp3"></audio></p>',
      '<iframe src="https://example.org"></iframe>'
    ])(
      'counts the instruction %s as manual coding',
      manualInstruction => {
        expect(CodingReportClass.determineCodingType({
          id: 'v',
          sourceType: 'BASE',
          codes: [{ id: 1, type: 'FULL_CREDIT', manualInstruction }]
        })).toBe('MANUAL');
      }
    );
  });

  describe('determineVariableType', () => {
    it('maps base variables to BASE', () => {
      const variableType = CodingReportClass.determineVariableType({
        sourceType: 'BASE'
      } as unknown as VariableCodingData);

      expect(variableType).toBe('BASE');
    });

    it('maps derived variables to DERIVED', () => {
      const variableType = CodingReportClass.determineVariableType({
        sourceType: 'SUM_SCORE'
      } as unknown as VariableCodingData);

      expect(variableType).toBe('DERIVED');
    });
  });

  describe('determineTrainingEffort', () => {
    it('returns INCREASED when CODER_TRAINING_REQUIRED is set', () => {
      const trainingEffort = CodingReportClass.determineTrainingEffort({
        processing: ['CODER_TRAINING_REQUIRED']
      } as unknown as VariableCodingData);

      expect(trainingEffort).toBe('INCREASED');
    });

    it('returns NORMAL when CODER_TRAINING_REQUIRED is not set', () => {
      const trainingEffort = CodingReportClass.determineTrainingEffort({
        processing: []
      } as unknown as VariableCodingData);

      expect(trainingEffort).toBe('NORMAL');
    });
  });
});
