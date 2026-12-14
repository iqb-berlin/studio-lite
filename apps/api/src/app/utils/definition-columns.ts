import { UnitDefinitionDto } from '@studio-lite-lib/api-dto';
import { toUnitDependencies } from '@studio-lite/shared-code';
import UnitDefinition from '../entities/unit-definition.entity';

/**
 * What a saved definition writes beside the definition itself -- for the editor's save and for the import alike
 * (#2299).
 *
 * The type describes the definition it came with, so it is written only together with one, and a definition
 * without a type takes the stored one away: an editor that does not report the format has just written a
 * definition the old type may no longer describe. Without a definition, sent as undefined or as null (only the
 * variables changed), the type is left out (#2479).
 *
 * The dependency lists are written whenever they are sent, also without the definition: an editor that reports
 * them for the first time may leave the definition unchanged (#1602). Whatever sends them, only well-formed
 * entries are kept -- the export writes them into files.
 */
export function definitionColumns(
  unitDefinitionDto: UnitDefinitionDto
): Partial<Pick<UnitDefinition, 'type' | 'dependenciesToPlay' | 'dependenciesToEdit'>> {
  return {
    ...(unitDefinitionDto.definition !== undefined && unitDefinitionDto.definition !== null &&
      { type: unitDefinitionDto.definitionType || null }),
    ...(unitDefinitionDto.dependenciesToPlay !== undefined &&
      { dependenciesToPlay: toUnitDependencies(unitDefinitionDto.dependenciesToPlay) }),
    ...(unitDefinitionDto.dependenciesToEdit !== undefined &&
      { dependenciesToEdit: toUnitDependencies(unitDefinitionDto.dependenciesToEdit) })
  };
}
