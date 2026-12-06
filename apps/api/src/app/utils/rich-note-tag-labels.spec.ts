import { In, Repository } from 'typeorm';
import { createMock } from '@golevelup/ts-jest';
import { UnitRichNoteTagDto } from '@studio-lite-lib/api-dto';
import UnitRichNote from '../entities/unit-rich-note.entity';
import { keepRichNoteTagLabels } from './rich-note-tag-labels';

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
