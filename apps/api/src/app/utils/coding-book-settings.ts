import { BadRequestException } from '@nestjs/common';
import { CodeBookContentSetting } from '@studio-lite-lib/api-dto';
import { isPlainObject } from './is-plain-object';

/** The switches of the export form, which the GET of the coding book checks with a ParseBoolPipe each. */
const SWITCHES = [
  'hasOnlyManualCoding', 'hasOnlyVarsWithCodes', 'hasGeneralInstructions', 'hasDerivedVars',
  'hasClosedVars', 'showScore', 'hideItemVarRelation', 'codeLabelToUpper'
] as const;
const EXPORT_FORMATS: readonly unknown[] = ['json', 'docx'];
const TRAINING_REQUIREMENTS: readonly unknown[] = ['all', 'required', 'not-required'];

type Switches = Pick<CodeBookContentSetting, typeof SWITCHES[number]>;

/**
 * The content settings of a coding book from a request body, refused with 400 and the name of the
 * field when one is missing or wrong. Taken unchecked, a switch that was missing or sent as text
 * made another book than asked for (#2338). Only the missings profile (none) and the training
 * selection (all) may be left out.
 *
 * The interface sends every field, from the export form of the coding components: a version of it
 * that renames one is refused here rather than given a different book.
 */
export function codingBookSettingsOf(raw: unknown): CodeBookContentSetting {
  if (!isPlainObject(raw)) throw new BadRequestException('contentSetting must be an object');
  const wrongSwitch = SWITCHES.find(key => typeof raw[key] !== 'boolean');
  if (wrongSwitch) throw new BadRequestException(`contentSetting.${wrongSwitch} must be true or false`);
  if (!EXPORT_FORMATS.includes(raw.exportFormat)) {
    throw new BadRequestException('contentSetting.exportFormat must be json or docx');
  }
  const { missingsProfile = '', trainingRequirement = 'all' } = raw;
  if (typeof missingsProfile !== 'string') {
    throw new BadRequestException('contentSetting.missingsProfile must be text');
  }
  if (!TRAINING_REQUIREMENTS.includes(trainingRequirement)) {
    throw new BadRequestException('contentSetting.trainingRequirement must be all, required or not-required');
  }
  return {
    ...Object.fromEntries(SWITCHES.map(key => [key, raw[key]])) as Switches,
    exportFormat: raw.exportFormat as CodeBookContentSetting['exportFormat'],
    missingsProfile,
    trainingRequirement: trainingRequirement as CodeBookContentSetting['trainingRequirement']
  };
}
