import { UnitExportContentsDto, UnitInListDto } from '@studio-lite-lib/api-dto';
import { VariableIdConflict } from '@studio-lite/shared-code';
import { exportProblems } from './export-problems.utils';

describe('exportProblems', () => {
  const unitList: { [group: string]: UnitInListDto[] } = {
    '': [{ id: 3, key: 'GL_NC08', name: 'Markieren' }, { id: 4, key: 'B' }],
    Lesen: [{ id: 6, key: '00_ALT', name: 'Alter Name' }]
  };
  const conflict: VariableIdConflict = {
    id: '05',
    variables: [{ kind: 'base', id: '05', alias: '_00a' }, { kind: 'derived', id: 'd_1', alias: '05' }]
  };
  const found = (
    unitId: number,
    variableIdConflicts: VariableIdConflict[],
    schemeProblems: UnitExportContentsDto['schemeProblems'] = []
  ): UnitExportContentsDto => ({
    unitId,
    player: null,
    metadata: false,
    items: false,
    codingScheme: true,
    comments: false,
    richNotes: false,
    widgets: false,
    variableIdConflicts,
    schemeProblems
  });
  const nameTwice: UnitExportContentsDto['schemeProblems'] = [{ type: 'NAME_TWICE', variable: 'text_1' }];
  const keyProblem = { key: 'unit-check.key-not-xml-id', params: { key: '00_ALT' } };

  // both formats write an id twice (#2119); only the chosen units count
  it('names the chosen units with an id written twice, under their key and name', () => {
    expect(exportProblems([3], unitList, [found(3, [conflict]), found(4, [conflict])], 'xml', true)).toEqual([{
      id: 3, key: 'GL_NC08', name: 'Markieren', conflicts: [conflict], schemeProblems: []
    }]);
  });

  // its key is not known, so there is none to check
  it('names a unit the list does not know by its id', () => {
    expect(exportProblems([9], unitList, [found(9, [conflict])], 'xml', true)).toEqual([{
      id: 9, key: '9', name: undefined, conflicts: [conflict], schemeProblems: []
    }]);
  });

  // the schemer rejects the coding: coding with the exported scheme fails (#2135)
  it('names what the schemer rejects in the words of the unit check, where the scheme is exported', () => {
    const problems = (schemeExported: boolean) => exportProblems(
      [3, 4],
      unitList,
      [found(3, [], nameTwice), found(4, [conflict], nameTwice)],
      'xml',
      schemeExported
    );

    expect(problems(true).map(unit => unit.schemeProblems)).toEqual([
      [{ key: 'unit-check.scheme-problem.NAME_TWICE', params: { variable: 'text_1' } }],
      [{ key: 'unit-check.scheme-problem.NAME_TWICE', params: { variable: 'text_1' } }]
    ]);
    // without the scheme nothing codes with it; the ids are written all the same
    expect(problems(false)).toEqual([{
      id: 4, key: 'B', name: undefined, conflicts: [conflict], schemeProblems: []
    }]);
  });

  // the unit XML carries the key as its id, an xs:ID: the testcenter rejects the unit (#2266)
  it('names a chosen unit whose key the unit XML cannot carry, with nothing else found in it', () => {
    expect(exportProblems([3, 6], unitList, [], 'xml', true)).toEqual([{
      id: 6, key: '00_ALT', name: 'Alter Name', keyProblem, conflicts: [], schemeProblems: []
    }]);
  });

  it('checks the key also where the server could not check the ids', () => {
    expect(exportProblems([6], unitList, null, 'xml', true).map(unit => unit.keyProblem)).toEqual([keyProblem]);
  });

  // the JSON has no xs:ID
  it('leaves the key alone in a JSON export', () => {
    expect(exportProblems([3, 6], unitList, [], 'json', true)).toEqual([]);
  });
});
