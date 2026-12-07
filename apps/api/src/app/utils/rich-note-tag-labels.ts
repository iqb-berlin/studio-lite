import { EntityManager, In, Repository } from 'typeorm';
import { UnitRichNoteTagDto } from '@studio-lite-lib/api-dto';
import UnitRichNote from '../entities/unit-rich-note.entity';
import Unit from '../entities/unit.entity';
import Workspace from '../entities/workspace.entity';
import { RichNotesDownloadClass } from '../classes/rich-notes-download.class';
import { eachWithLimit } from './each-with-limit';

/**
 * The rich note tags the units had and the ones they have now, read once for all of them: those of the group they
 * leave and of the group they enter, or those of their group before and after its tags change (#2368).
 */
export interface GroupChange {
  sourceTags: UnitRichNoteTagDto[];
  targetTags: UnitRichNoteTagDto[];
}

/**
 * Keeps the names of the tags the units' rich notes take into another group (#2359). Each group has tags of its
 * own: a note whose tag the target does not know stood under "unassigned", with nothing to say what it had been.
 * Such a note takes the name the source group gives its tag, which the card shows and the export writes; one whose
 * tag the source does not know either keeps the name it has. Moving a unit and moving a workspace both ask here.
 */
export async function keepRichNoteTagLabels(
  notesRepository: Repository<UnitRichNote>,
  unitIds: number[],
  { sourceTags, targetTags }: GroupChange
): Promise<void> {
  if (!unitIds.length) return;
  const notes = await notesRepository.find({
    where: { unitId: In(unitIds) },
    select: { id: true, tagId: true, tagLabel: true }
  });
  const idsByLabel = new Map<string, number[]>();
  notes.forEach(note => {
    if (RichNotesDownloadClass.findTag(targetTags, note.tagId)) return;
    const label = RichNotesDownloadClass.getLabelString(
      RichNotesDownloadClass.findTag(sourceTags, note.tagId)?.label
    );
    if (!label || label === note.tagLabel) return;
    idsByLabel.set(label, [...(idsByLabel.get(label) ?? []), note.id]);
  });
  await eachWithLimit([...idsByLabel], 1, async ([label, ids]) => {
    await notesRepository.update({ id: In(ids) }, { tagLabel: label });
  });
}

/**
 * {@link keepRichNoteTagLabels} for every unit of the workspaces, one workspace at a time, so that no list of units
 * grows beyond one workspace's. A workspace that moves into another group asks here.
 */
export async function keepRichNoteTagLabelsInWorkspaces(
  manager: EntityManager,
  workspaceIds: number[],
  change: GroupChange
): Promise<void> {
  await eachWithLimit(workspaceIds, 1, async workspaceId => {
    const units = await manager.find(Unit, { where: { workspaceId }, select: { id: true } });
    await keepRichNoteTagLabels(manager.getRepository(UnitRichNote), units.map(unit => unit.id), change);
  });
}

/**
 * {@link keepRichNoteTagLabels} for every unit of the groups, whose tags change: a group admin changes the tags of
 * the group, or an administrator those of every group without tags of its own (#2368).
 */
export async function keepRichNoteTagLabelsInGroups(
  manager: EntityManager,
  groupIds: number[],
  change: GroupChange
): Promise<void> {
  if (!groupIds.length) return;
  const workspaces = await manager.find(Workspace, { where: { groupId: In(groupIds) }, select: { id: true } });
  await keepRichNoteTagLabelsInWorkspaces(manager, workspaces.map(workspace => workspace.id), change);
}
