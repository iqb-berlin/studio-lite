import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import { UnitMetadataValues } from '@studio-lite-lib/api-dto';
import { UnitDependency } from '@studio-lite/shared-code';
import { FileIo } from '../interfaces/file-io.interface';
import { UnitIndexJson } from '../interfaces/unit-json-specs.interface';
import { fromUnitIndexDependencies } from '../utils/unit-dependencies';
import { readImportDate } from '../utils/import-date';

export class UnitImportJsonData {
  key: string;
  name: string;
  uuid: string;
  fileName: string;
  description: string;
  transcript = '';
  definition = '';
  // `userInterface.type` of the unit index; '' when the file does not say
  definitionType = '';
  definitionFileName: string;
  commentsFileName: string;
  richNotesFileName: string;
  metadata: UnitMetadataValues;
  metadataFileName: string;
  itemsFileName: string;
  player: string;
  editor: string;
  schemer = '';
  schemeType = '';
  baseVariables: VariableInfo[] = [];
  // only the lists: a package named here is installed by an administrator, never by the import (#1602)
  dependenciesToPlay: UnitDependency[] = [];
  dependenciesToEdit: UnitDependency[] = [];
  codingScheme = '';
  codingSchemeFileName: string;
  variablesFileName: string;
  lastChangedMetadata: Date;
  lastChangedDefinition: Date;
  lastChangedScheme: Date;
  lastChangedMetadataUser = '';

  constructor(fileIo: FileIo) {
    this.fileName = fileIo.originalname;
    const folder = this.getFolder();
    const index: UnitIndexJson = JSON.parse(fileIo.buffer.toString());
    // A blank id counts as none: creating refuses it, and the whole upload would fail with it (#2131). So does
    // a number, which is no key (#2357).
    if (typeof index.id !== 'string' || !index.id.trim()) throw new Error('unit id missing');
    if (!index.userInterface) throw new Error('userInterface missing');

    // without blanks or line breaks around it, as the XML import takes it (#2335)
    this.key = index.id.trim();
    this.name = index.label ?? '';
    this.uuid = index.uuid ?? '';
    this.description = index.description ?? '';
    this.player = index.userInterface.player ?? '';
    this.editor = index.userInterface.editor ?? '';
    this.definitionType = index.userInterface.type ?? '';
    this.dependenciesToPlay = fromUnitIndexDependencies(index.userInterface.playerDependencies);
    this.dependenciesToEdit = fromUnitIndexDependencies(index.userInterface.editorDependencies);
    // An inline definition is the definition itself, not the name of a file beside the index (#1839)
    if (index.userInterface.isDefinitionInline) {
      this.definition = index.userInterface.definition ?? '';
      this.definitionFileName = '';
    } else {
      this.definitionFileName = index.userInterface.definition ? folder + index.userInterface.definition : '';
    }
    this.commentsFileName = index.comments?.id ? folder + index.comments.id : '';
    this.richNotesFileName = index.richNotes?.id ? folder + index.richNotes.id : '';
    this.metadataFileName = index.metadata?.id ? folder + index.metadata.id : '';
    this.itemsFileName = index.items?.id ? folder + index.items.id : '';
    this.codingSchemeFileName = index.codingScheme?.id ? folder + index.codingScheme.id : '';
    this.variablesFileName = index.variables?.id ? folder + index.variables.id : '';

    // a date it cannot read counts as none (#2357)
    this.lastChangedMetadata = readImportDate(index.modifiedAt);
    this.lastChangedDefinition = readImportDate(index.userInterface.modifiedAt);
    this.lastChangedScheme = readImportDate(index.codingScheme?.modifiedAt);
  }

  private getFolder(): string {
    const lastSlash = this.fileName.lastIndexOf('/');
    if (lastSlash > 0 && lastSlash < this.fileName.length - 1) return this.fileName.substring(0, lastSlash + 1);
    return '';
  }
}
