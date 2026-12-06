import { In, Repository } from 'typeorm';
import { UnitRichNoteTagDto } from '@studio-lite-lib/api-dto';
import UnitRichNote from '../entities/unit-rich-note.entity';
import { RichNotesDownloadClass } from '../classes/rich-notes-download.class';
import { eachWithLimit } from './each-with-limit';

/** The rich note tags of the group units leave and of the group they enter, read once for all of them. */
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
