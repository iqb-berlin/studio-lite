import {
  MetadataValuesEntry, UnitExportContentsDto, UnitMetadataValues
} from '@studio-lite-lib/api-dto';
import { findSchemeProblems, findVariableIdConflicts, hasCodingScheme } from '@studio-lite/shared-code';
import { CodingSchemeFactory } from '@iqb/responses';
import type { UnitService } from '../services/unit.service';
import type { UnitCommentService } from '../services/unit-comment.service';
import type { UnitRichNoteService } from '../services/unit-rich-note.service';
import type { UnitDefinitionService } from '../services/unit-definition.service';

/*
 * What counts as content of an optional export file. The export writes a file only when its
 * question here is answered yes, and the export dialog offers a file only when one of the chosen
 * units answers yes -- both ask in the same words, so the dialog cannot offer a file the export
 * then leaves out.
 */

/**
 * An entry that carries something: a non-empty simple value (a plain string, a number or boolean
 * from an untyped legacy row, or the metadata-values@3.x `{ raw }` form) or a non-empty value list.
 * Entries with empty values vanish from the export silently, since nothing is lost.
 */
export function entryHasContent(entry?: MetadataValuesEntry): boolean {
  if (!entry) return false;
  const value: unknown = entry.value;
  if (typeof value === 'string') return value !== '';
  if (typeof value === 'number' || typeof value === 'boolean') return true;
  if (Array.isArray(value)) return value.length > 0;
  return !!value && typeof value === 'object' && !!(value as { raw?: unknown }).raw;
}

/**
 * Unit metadata with content: a profile entry with content, or keys of a pre-profile legacy shape.
 * The XML export writes the latter as they are; the JSON export cannot carry them and reports
 * their loss. knownMetadataKeys is checked against UnitMetadataValues so a new field on the
 * internal shape fails compilation here instead of being taken for legacy content.
 */
export function hasMetadataContent(metadata?: UnitMetadataValues | null): boolean {
  if (!metadata) return false;
  if ((metadata.profiles ?? []).some(
    profile => (profile?.entries ?? []).some(entry => entryHasContent(entry))
  )) return true;
  const knownMetadataKeys = { profiles: true, items: true } satisfies Record<keyof UnitMetadataValues, boolean>;
  return Object.keys(metadata).some(key => !(key in knownMetadataKeys));
}

/** At least one item with the id both formats require. */
export function hasItems(metadata?: UnitMetadataValues | null): boolean {
  return (metadata?.items ?? []).some(item => !!item?.id);
}

/**
 * For every unit of the workspace, which optional export files it would fill, and its player.
 * Metadata, items and the coding scheme are read from the unit itself; comments, rich notes and
 * whether a unit names a widget (#2435) are asked for all units at once. With them come the ids the
 * export would write twice and what the schemer finds that makes the coding fail, which the dialog
 * warns about (#2119, #2135).
 */
export async function findUnitExportContents(
  workspaceId: number,
  unitService: UnitService,
  unitCommentService: UnitCommentService,
  unitRichNoteService: UnitRichNoteService,
  unitDefinitionService: UnitDefinitionService
): Promise<UnitExportContentsDto[]> {
  const units = await unitService.findAllExportSources(workspaceId);
  const unitIds = units.map(unit => unit.id);
  const [unitsWithComments, unitsWithRichNotes, unitsWithWidgets] = await Promise.all([
    unitCommentService.findUnitIdsWithComments(unitIds),
    unitRichNoteService.findUnitIdsWithNotes(unitIds),
    unitDefinitionService.findUnitIdsWithWidgets(unitIds)
  ]);
  return units.map(unit => ({
    unitId: unit.id,
    player: unit.player,
    metadata: hasMetadataContent(unit.metadata),
    items: hasItems(unit.metadata),
    codingScheme: hasCodingScheme(unit.scheme),
    comments: unitsWithComments.has(unit.id),
    richNotes: unitsWithRichNotes.has(unit.id),
    widgets: unitsWithWidgets.has(unit.id),
    variableIdConflicts: findVariableIdConflicts(unit.variables, unit.scheme),
    schemeProblems: findSchemeProblems(unit.variables, unit.scheme, CodingSchemeFactory.validate)
      .filter(problem => problem.breaking)
      .map(({ type, variable }) => ({ type, ...(variable !== undefined && { variable }) }))
  }));
}
