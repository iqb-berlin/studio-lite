import { EntityManager, In, Repository } from 'typeorm';
import { createMock } from '@golevelup/ts-jest';
import { UnitRichNoteTagDto } from '@studio-lite-lib/api-dto';
import UnitRichNote from '../entities/unit-rich-note.entity';
import Unit from '../entities/unit.entity';
import Workspace from '../entities/workspace.entity';
import { keepRichNoteTagLabels, keepRichNoteTagLabelsInGroups } from './rich-note-tag-labels';

describe('keepRichNoteTagLabels', () => {
  const tag = (id: string, value: string) => ({ id, label: [{ lang: 'de', value }] }) as UnitRichNoteTagDto;

  // #2359
  it('should give a note whose tag the target group does not know the name the source group gives it', async () => {
    const notesRepository = createMock<Repository<UnitRichNote>>();
    notesRepository.find.mockResolvedValue([
      { id: 1, tagId: 'source-only', tagLabel: null },
      { id: 2, tagId: 'both', tagLabel: null },
      { id: 3, tagId: 'neither', tagLabel: 'Imported name' },
      { id: 4, tagId: 'source-only', tagLabel: 'Imported name' }
    ] as UnitRichNote[]);

    await keepRichNoteTagLabels(notesRepository, [7, 8], {
      sourceTags: [tag('source-only', 'Source name'), tag('both', 'Both')],
      targetTags: [tag('both', 'Both')]
    });

    expect(notesRepository.find).toHaveBeenCalledWith(expect.objectContaining({ where: { unitId: In([7, 8]) } }));
    expect(notesRepository.update).toHaveBeenCalledTimes(1);
    expect(notesRepository.update).toHaveBeenCalledWith({ id: In([1, 4]) }, { tagLabel: 'Source name' });
  });
});

describe('keepRichNoteTagLabelsInGroups', () => {
  const tag = (id: string, value: string) => ({ id, label: [{ lang: 'de', value }] }) as UnitRichNoteTagDto;

  // #2368
  it('should reach the notes in every workspace of the groups, one workspace at a time', async () => {
    const manager = createMock<EntityManager>();
    const notesRepository = createMock<Repository<UnitRichNote>>();
    manager.getRepository.mockReturnValue(notesRepository as unknown as Repository<never>);
    // the workspaces 1 and 2 of the groups, then unit 10 of workspace 1 and unit 20 of workspace 2
    manager.find
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }] as Workspace[])
      .mockResolvedValueOnce([{ id: 10 }] as Unit[])
      .mockResolvedValueOnce([{ id: 20 }] as Unit[]);
    notesRepository.find
      .mockResolvedValueOnce([{ id: 11, tagId: 'old', tagLabel: null }] as UnitRichNote[])
      .mockResolvedValueOnce([{ id: 21, tagId: 'old', tagLabel: null }] as UnitRichNote[]);

    await keepRichNoteTagLabelsInGroups(manager, [5, 6], {
      sourceTags: [tag('old', 'Old name')],
      targetTags: [tag('new', 'New name')]
    });

    expect(manager.find).toHaveBeenCalledWith(Workspace, { where: { groupId: In([5, 6]) }, select: { id: true } });
    expect(manager.find).toHaveBeenCalledWith(Unit, { where: { workspaceId: 2 }, select: { id: true } });
    expect(notesRepository.update).toHaveBeenCalledWith({ id: In([11]) }, { tagLabel: 'Old name' });
    expect(notesRepository.update).toHaveBeenCalledWith({ id: In([21]) }, { tagLabel: 'Old name' });
  });
});
