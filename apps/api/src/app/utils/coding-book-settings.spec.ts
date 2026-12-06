import { BadRequestException } from '@nestjs/common';
import { CodeBookContentSetting } from '@studio-lite-lib/api-dto';
import { codingBookSettingsOf } from './coding-book-settings';

describe('codingBookSettingsOf', () => {
  const complete: CodeBookContentSetting = {
    exportFormat: 'docx',
    missingsProfile: 'IQB-Standard',
    hasOnlyManualCoding: true,
    hasOnlyVarsWithCodes: false,
    hasGeneralInstructions: true,
    hasDerivedVars: false,
    hasClosedVars: true,
    showScore: false,
    hideItemVarRelation: true,
    codeLabelToUpper: false,
    trainingRequirement: 'required'
  };

  it('should take complete settings as they are', () => {
    expect(codingBookSettingsOf(complete)).toEqual(complete);
  });

  it('should take settings without a missings profile and training selection as none and all', () => {
    const { missingsProfile, trainingRequirement, ...rest } = complete;

    expect(codingBookSettingsOf(rest)).toEqual({ ...rest, missingsProfile: '', trainingRequirement: 'all' });
  });

  it('should leave out what is no setting', () => {
    expect(codingBookSettingsOf({ ...complete, unitList: [1, 2] })).toEqual(complete);
  });

  // #2338: taken unchecked, a switch missing or sent as text made another book than asked for
  it.each([
    ['without a switch', { hasDerivedVars: undefined }, 'hasDerivedVars'],
    ['with a switch as text', { showScore: 'false' }, 'showScore'],
    ['with another format', { exportFormat: 'xml' }, 'exportFormat'],
    ['without a format', { exportFormat: undefined }, 'exportFormat'],
    ['with a missings profile that is no text', { missingsProfile: 1 }, 'missingsProfile'],
    ['with another training selection', { trainingRequirement: 'some' }, 'trainingRequirement']
  ])('should refuse settings %s, naming the field', (_, change, field) => {
    const call = () => codingBookSettingsOf({ ...complete, ...change });

    expect(call).toThrow(BadRequestException);
    expect(call).toThrow(`contentSetting.${field}`);
  });

  it.each([undefined, null, [], 'docx'])('should refuse %p as settings', raw => {
    expect(() => codingBookSettingsOf(raw)).toThrow(BadRequestException);
  });
});
