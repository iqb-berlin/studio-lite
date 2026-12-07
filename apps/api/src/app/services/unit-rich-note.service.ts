import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  UnitRichNoteDto,
  CreateUnitRichNoteDto,
  UpdateUnitRichNoteDto,
  UnitRichNotesDto,
  UnitRichNoteLinkDto
} from '@studio-lite-lib/api-dto';
import UnitRichNote from '../entities/unit-rich-note.entity';
import Workspace from '../entities/workspace.entity';
import { ItemRichNoteService } from './item-rich-note.service';
import { UnitService } from './unit.service';
import { SettingService } from './setting.service';
import { ItemUuidLookup } from '../interfaces/item-uuid-lookup.interface';
import { eachWithLimit } from '../utils/each-with-limit';

/**
 * The rich notes of a unit. Reading them brings the tags along, and which tags exist depends on the
 * unit's workspace group -- so a note is always answered together with the vocabulary that gives
 * its tag a name.
 */
@Injectable()
export class UnitRichNoteService {
  private readonly logger = new Logger(UnitRichNoteService.name);

  constructor(
    @InjectRepository(UnitRichNote)
    private unitRichNotesRepository: Repository<UnitRichNote>,
    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,
    private itemRichNoteService: ItemRichNoteService,
    private unitService: UnitService,
    private settingService: SettingService
  ) {}

  /** How many rich notes the unit has, without reading them: they may embed images (#2135). */
  async countNotes(unitId: number): Promise<number> {
    return this.unitRichNotesRepository.count({ where: { unitId } });
  }

  /** Which of the given units have at least one rich note. */
  async findUnitIdsWithNotes(unitIds: number[]): Promise<Set<number>> {
    if (!unitIds.length) return new Set();
    const notes = await this.unitRichNotesRepository.find({
      where: { unitId: In(unitIds) },
      select: { unitId: true }
    });
    return new Set(notes.map(note => note.unitId));
  }

  async findNotes(unitId: number): Promise<UnitRichNotesDto> {
    this.logger.log(`Returning rich notes for unit with id: ${unitId}`);
    const unit = await this.unitService.findOne(unitId);
    let groupId: number | undefined;
    if (unit) {
      const workspace = await this.workspaceRepository.findOneBy({ id: unit.workspaceId });
      if (workspace) {
        groupId = workspace.groupId;
      }
    }
    const tags = await this.settingService.findUnitRichNoteTags(groupId);

    const notes = await this.unitRichNotesRepository
      .find({
        where: { unitId: unitId },
        order: { createdAt: 'ASC' }
      });

    const enrichedNotes = await Promise.all(notes.map(async note => {
      const itemReferences = (await this.itemRichNoteService.findUnitItemNotes(unitId, note.id))
        .map(i => i.unitItemUuid);
      return {
        id: note.id,
        unitId: note.unitId,
        tagId: note.tagId,
        tagLabel: note.tagLabel,
        content: note.content,
        links: note.links,
        createdAt: note.createdAt,
        changedAt: note.changedAt,
        itemReferences
      };
    }));

    return { tags, notes: enrichedNotes };
  }

  async importNotes(
    notes: Record<string, unknown>[],
    unitId: number,
    itemUuidLookups: ItemUuidLookup[]
  ): Promise<void> {
    // one after the other: an import works on several units at the same time (#2334)
    await eachWithLimit(notes, 1, async note => {
      const { tagLabel, ...noteData } = note;

      const newItemReferences: string[] = [];
      const itemReferences = noteData.itemUuids as string[] | undefined;
      if (itemReferences && itemReferences.length) {
        itemReferences.forEach((oldItemUuid: string) => {
          const match = itemUuidLookups.find(lookup => lookup.oldUuid === oldItemUuid);
          if (match) {
            newItemReferences.push(match.newUuid);
          }
        });
      }

      // the name the source gave the tag, for a group that does not know it (#2359)
      await this.createNote({
        unitId,
        tagId: noteData.tagId as string,
        content: noteData.content as string,
        links: noteData.links as unknown as UnitRichNoteLinkDto[],
        itemReferences: newItemReferences
      }, typeof tagLabel === 'string' && tagLabel.trim() ? tagLabel : null);
    });
  }

  /** `tagLabel` only from the import (#2359): a note written in the studio has a tag of its group. */
  async createNote(unitRichNote: CreateUnitRichNoteDto, tagLabel: string | null = null): Promise<number> {
    this.logger.log(`Creating a rich note for unit with id: ${unitRichNote.unitId}`);
    const timeStamp = new Date();
    const newNote = this.unitRichNotesRepository
      .create({
        unitId: unitRichNote.unitId,
        tagId: unitRichNote.tagId,
        tagLabel,
        content: unitRichNote.content,
        links: unitRichNote.links,
        createdAt: timeStamp,
        changedAt: timeStamp
      });
    await this.unitRichNotesRepository.save(newNote);

    if (unitRichNote.itemReferences && unitRichNote.itemReferences.length) {
      await this.itemRichNoteService.updateNoteItems(unitRichNote.unitId, newNote.id, unitRichNote.itemReferences);
    }

    return newNote.id;
  }

  /** Whether the note is one of the unit's -- false as well for a note that does not exist. */
  async isInUnit(id: number, unitId: number): Promise<boolean> {
    return this.unitRichNotesRepository.exists({ where: { id: id, unitId: unitId } });
  }

  async removeNote(id: number): Promise<void> {
    this.logger.log(`Deleting rich note with id: ${id}`);
    await this.unitRichNotesRepository.delete(id);
  }

  async findOneNote(id: number): Promise<UnitRichNoteDto> {
    this.logger.log(`Accessing rich note with id: ${id}`);
    const note = await this.unitRichNotesRepository.findOne({ where: { id: id } });
    if (note) {
      const itemReferences = (await this.itemRichNoteService.findNoteItems(id)).map(i => i.unitItemUuid);
      return {
        id: note.id,
        unitId: note.unitId,
        tagId: note.tagId,
        tagLabel: note.tagLabel,
        content: note.content,
        links: note.links,
        createdAt: note.createdAt,
        changedAt: note.changedAt,
        itemReferences
      };
    }
    throw new NotFoundException(`Rich note with id ${id} not found`);
  }

  async patchNote(id: number, note: UpdateUnitRichNoteDto): Promise<void> {
    this.logger.log(`Updating rich note with id: ${id}`);
    const noteToUpdate = await this.unitRichNotesRepository.findOne({ where: { id: id } });
    if (noteToUpdate) {
      // filed under another tag, the name of the old one is no longer the note's (#2359)
      if (note.tagId !== undefined && note.tagId !== noteToUpdate.tagId) {
        noteToUpdate.tagId = note.tagId;
        noteToUpdate.tagLabel = null;
      }
      if (note.content !== undefined) noteToUpdate.content = note.content;
      if (note.links !== undefined) noteToUpdate.links = note.links;
      noteToUpdate.changedAt = new Date();
      await this.unitRichNotesRepository.save(noteToUpdate);

      if (note.itemReferences !== undefined) {
        await this.itemRichNoteService.updateNoteItems(noteToUpdate.unitId, id, note.itemReferences);
      }
    } else {
      throw new NotFoundException(`Rich note with id ${id} not found`);
    }
  }
}
