import { UnitRichNoteTagDto } from './unit-rich-note-tag.dto';

export interface UnitRichNoteLinkDto {
  url: string;
  label: string;
  description?: string;
  type?: string;
}

export interface UnitRichNotesDto {
  tags: UnitRichNoteTagDto[];
  notes: UnitRichNoteDto[];
}

export interface UnitRichNoteDto {
  id: number;
  unitId: number;
  tagId: string;
  /** The name of the tag, kept for a group that does not know it (#2359) */
  tagLabel?: string | null;
  content: string;
  links?: UnitRichNoteLinkDto[];
  itemReferences?: string[];
  createdAt: Date;
  changedAt: Date;
}
