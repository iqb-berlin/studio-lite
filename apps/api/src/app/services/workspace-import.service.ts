import { setImmediate as nextTurn } from 'timers/promises';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RequestReportDto, WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
// adm-zip is CommonJS with no statically detectable named exports: under ESM `import * as AdmZip`
// gives a namespace object that is not the class and has none of its members. The default import
// works in both.
import AdmZip from 'adm-zip';
import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import { isResourcePackageName } from '@studio-lite/shared-code';
import Workspace from '../entities/workspace.entity';
import { UNIT_KEY_MAX_LENGTH, UNIT_NAME_MAX_LENGTH } from '../entities/unit.entity';
import { cutToColumn, fitsColumn, isValueTooLong } from '../utils/column-length';
import { FileIo } from '../interfaces/file-io.interface';
import { UnitImportData } from '../classes/unit-import-data.class';
import { NotAUnitXmlError } from '../exceptions/not-a-unit-xml.error';
import { UnitImportJsonData } from '../classes/unit-import-json-data.class';
import { UnitService } from './unit.service';
import { UnitMetadataService } from './unit-metadata.service';
import { UnitDefinitionService } from './unit-definition.service';
import { UnitCommentService } from './unit-comment.service';
import { UnitRichNoteService } from './unit-rich-note.service';
import { ResourcePackageService } from './resource-package.service';
import { ItemUuidLookup } from '../interfaces/item-uuid-lookup.interface';
import { ZIP_MIME_TYPES } from '../constants/zip-mime-types';
import { EXPORT_REPORT_FILENAME, UnitItemJson } from '../interfaces/unit-json-specs.interface';
import { isCodingScheme } from '../utils/coding-scheme';
import { eachWithLimit, UNITS_AT_ONCE } from '../utils/each-with-limit';
import { ClaimedKeys } from '../utils/unit-key';

import {
  companionFileNames,
  ImportedComment,
  mapImportedComment,
  mapImportedItems,
  mapImportedMetadata,
  mapImportedVariables,
  parseCompanionJson
} from '../utils/import-companion-files';

/** What every unit of an upload is imported into, read once for all of them (#2299). */
interface ImportTarget {
  workspaceId: number;
  settings: WorkspaceSettingsDto | undefined;
  /** the users with access, who each get a row of what they have seen of every unit */
  userIds: number[];
  /** the keys units of the upload have taken: of two with the same key, the first is imported (#2335) */
  claimedKeys: ClaimedKeys;
}

/**
 * Importing units into a workspace from uploaded files: unit XML or JSON index files, the files they
 * name beside them, and zips of all of these. Each unit is created and then filled -- properties,
 * definition, scheme, metadata and items, comments, rich notes -- and every problem with a file
 * becomes a message in the report rather than an error that stops the upload.
 */
@Injectable()
export class WorkspaceImportService {
  constructor(
    @InjectRepository(Workspace)
    private workspacesRepository: Repository<Workspace>,
    private unitService: UnitService,
    private unitMetadataService: UnitMetadataService,
    private unitDefinitionService: UnitDefinitionService,
    private unitCommentService: UnitCommentService,
    private unitRichNoteService: UnitRichNoteService,
    private resourcePackageService: ResourcePackageService
  ) {}

  async uploadFiles(
    workspaceId: number,
    originalFiles: FileIo[]
  ): Promise<RequestReportDto> {
    const functionReturn: RequestReportDto = {
      source: 'upload-units',
      messages: []
    };
    const files = await WorkspaceImportService.getZippedFiles(
      originalFiles,
      functionReturn
    );

    const { unitData, notXmlFiles, usedFiles } =
      await WorkspaceImportService.readImportData(files, functionReturn);

    const workspace = await this.workspacesRepository.findOne({
      where: { id: workspaceId },
      select: { id: true, settings: true }
    });
    const target: ImportTarget = {
      workspaceId,
      settings: workspace?.settings,
      userIds: await this.unitService.userIdsOfWorkspace(workspaceId),
      claimedKeys: new ClaimedKeys()
    };

    // Any other error still fails the upload, but only once every unit has had its turn, as when all
    // of them were imported at once.
    await eachWithLimit(unitData, UNITS_AT_ONCE, async u => {
      try {
        await this.uploadFile(
          usedFiles,
          u,
          target,
          functionReturn,
          notXmlFiles
        );
      } catch (error) {
        // A value of the unit longer than its column -- an item id, a uuid -- failed the whole
        // upload without its report (#2133). The unit stays as far as it got, and is reported.
        if (!isValueTooLong(error)) throw error;
        functionReturn.messages.push({
          objectKey: u.fileName,
          messageKey: 'unit-upload.api-warning.value-too-long'
        });
      }
    });

    files.forEach(f => {
      if (usedFiles.indexOf(f.originalname) < 0) {
        functionReturn.messages.push({
          objectKey: f.originalname,
          // a Verona module the export laid beside the units: the import installs none (#2358)
          messageKey: /\.html$/i.test(f.originalname) ?
            'unit-upload.api-warning.module-not-installed' :
            'unit-upload.api-warning.ignore-file'
        });
      }
    });
    return functionReturn;
  }

  /** Reads the files one by one, and lets the API answer others between two of them (#2299). */
  private static async readImportData(
    files: FileIo[],
    functionReturn: RequestReportDto
  ): Promise<{
    unitData: (UnitImportData | UnitImportJsonData)[];
    notXmlFiles: { [fName: string]: FileIo };
    usedFiles: string[];
  }> {
    const jsonKeys = new Set<string>();
    const unitData: (UnitImportData | UnitImportJsonData)[] = [];
    const notXmlFiles: { [fName: string]: FileIo } = {};
    const usedFiles: string[] = [];
    const xmlCandidates: UnitImportData[] = [];

    await files.reduce(async (before, f) => {
      await before;
      await nextTurn();
      if (f.mimetype === 'application/json') {
        // the export report file is informational output of the JSON export;
        // silently accept it instead of flagging it as a broken unit file
        if (f.originalname === EXPORT_REPORT_FILENAME ||
          f.originalname.endsWith(`/${EXPORT_REPORT_FILENAME}`)) {
          usedFiles.push(f.originalname);
          return;
        }
        // Only the unit index shape is recognized here. Every other JSON file
        // becomes a lookup candidate regardless of its name: the index decides
        // what is a companion file, so spec-conform exports of third-party
        // systems (arbitrary companion names) import cleanly. Broken referenced
        // files are reported by parseCompanionJson; files no unit references
        // fall into the final ignore-file check.
        try {
          const parsed = JSON.parse(f.buffer.toString()) as Record<string, unknown>;
          if (parsed.id && parsed.userInterface) {
            const jsonData = new UnitImportJsonData(f);
            unitData.push(jsonData);
            jsonKeys.add(jsonData.key);
          } else {
            notXmlFiles[f.originalname] = f;
          }
        } catch {
          notXmlFiles[f.originalname] = f;
        }
      } else if (f.mimetype === 'text/xml') {
        try {
          xmlCandidates.push(new UnitImportData(f));
        } catch (error) {
          if (!(error instanceof NotAUnitXmlError && error.isTestcenterFile)) {
            functionReturn.messages.push({
              objectKey: f.originalname,
              messageKey: 'unit-upload.api-warning.xml-parse'
            });
          }
          usedFiles.push(f.originalname);
        }
      } else {
        notXmlFiles[f.originalname] = f;
      }
    }, Promise.resolve());

    // A unit exported in both formats comes from its JSON file, and its XML file is passed over. Of two XML
    // files with the same key, the second goes on to the import like the others, is refused there and
    // reported as already in the workspace: it used to be passed over as well, without a word in the
    // report (#2335).
    xmlCandidates.forEach(xmlData => {
      if (jsonKeys.has(xmlData.key)) {
        // and so are the files it names: they belong to the unit as well (#2358)
        usedFiles.push(xmlData.fileName, ...companionFileNames(xmlData));
      } else {
        unitData.push(xmlData);
      }
    });

    return { unitData, notXmlFiles, usedFiles };
  }

  private async uploadFile(
    usedFiles: string[],
    unitImportData: UnitImportData | UnitImportJsonData,
    target: ImportTarget,
    functionReturn: RequestReportDto,
    notXmlFiles: { [fName: string]: FileIo }
  ) {
    usedFiles.push(unitImportData.fileName);
    // the database refused it, and the error failed the whole upload without its report (#2128)
    if (!fitsColumn(unitImportData.key, UNIT_KEY_MAX_LENGTH)) {
      WorkspaceImportService.passOver(unitImportData, notXmlFiles, usedFiles);
      functionReturn.messages.push({
        objectKey: unitImportData.fileName,
        messageKey: 'unit-upload.api-warning.key-too-long'
      });
      return;
    }
    // A longer name failed the upload in the same way (#2131). The name identifies nothing, so the
    // unit is created with it shortened rather than left out.
    const nameFits = fitsColumn(unitImportData.name, UNIT_NAME_MAX_LENGTH);
    const name = nameFits ? unitImportData.name : cutToColumn(unitImportData.name, UNIT_NAME_MAX_LENGTH);
    // reported as there already when another unit of the upload has taken the key (#2335)
    const newUnitId = target.claimedKeys.claim(target.workspaceId, unitImportData.key) ?
      await this.unitService.createForImport(target.workspaceId, { key: unitImportData.key, name }, target.userIds) :
      0;
    if (newUnitId > 0) {
      // only for a unit that was created: a refused one keeps no name (#2358)
      if (!nameFits) {
        functionReturn.messages.push({
          objectKey: unitImportData.fileName,
          messageKey: 'unit-upload.api-warning.name-too-long'
        });
      }
      if (unitImportData.uuid) {
        await this.unitService.adoptUuidIfFree(newUnitId, unitImportData.uuid);
      }

      if (unitImportData.variablesFileName) {
        if (notXmlFiles[unitImportData.variablesFileName]) {
          const variablesData = parseCompanionJson<{ baseVariables?: VariableInfo[] }>(
            notXmlFiles[unitImportData.variablesFileName], functionReturn
          );
          if (variablesData) unitImportData.baseVariables = mapImportedVariables(variablesData.baseVariables);
          usedFiles.push(unitImportData.variablesFileName);
        } else {
          WorkspaceImportService.warnMissingFile(unitImportData.variablesFileName, functionReturn);
        }
      }

      if (unitImportData.definitionFileName) {
        if (notXmlFiles[unitImportData.definitionFileName]) {
          unitImportData.definition =
            notXmlFiles[unitImportData.definitionFileName].buffer.toString();
          usedFiles.push(unitImportData.definitionFileName);
          if (unitImportData.definition) {
            await this.importDefinition(newUnitId, unitImportData);
          }
        } else {
          WorkspaceImportService.warnMissingFile(unitImportData.definitionFileName, functionReturn);
        }
      } else if (unitImportData.definition) {
        // An inline definition (`<Definition>` in the XML, `isDefinitionInline` in the JSON index) has
        // no file of its own, but is stored the same way, with its variables (#1839).
        await this.importDefinition(newUnitId, unitImportData);
      }

      await this.acknowledgeResourcePackages(
        unitImportData, target.workspaceId, notXmlFiles, usedFiles, functionReturn
      );

      if (unitImportData.metadataFileName) {
        if (notXmlFiles[unitImportData.metadataFileName]) {
          const parsedMetadata = parseCompanionJson<unknown>(
            notXmlFiles[unitImportData.metadataFileName], functionReturn
          );
          if (parsedMetadata !== undefined) {
            unitImportData.metadata = mapImportedMetadata(parsedMetadata);
          }
          usedFiles.push(unitImportData.metadataFileName);
        } else {
          WorkspaceImportService.warnMissingFile(unitImportData.metadataFileName, functionReturn);
        }
      }

      if (unitImportData.itemsFileName) {
        if (notXmlFiles[unitImportData.itemsFileName]) {
          const parsedItems = parseCompanionJson<UnitItemJson[]>(
            notXmlFiles[unitImportData.itemsFileName], functionReturn
          );
          if (parsedItems !== undefined) {
            // the items file is the authority on items: an empty list also
            // overrides items embedded in a legacy metadata blob
            unitImportData.metadata = {
              ...(unitImportData.metadata ?? {}),
              items: mapImportedItems(parsedItems)
            };
          }
          usedFiles.push(unitImportData.itemsFileName);
        } else {
          WorkspaceImportService.warnMissingFile(unitImportData.itemsFileName, functionReturn);
        }
      }

      const itemUuidLookups = await this.importUnitProperties(
        target.settings,
        newUnitId,
        unitImportData
      );

      if (unitImportData.commentsFileName) {
        if (notXmlFiles[unitImportData.commentsFileName]) {
          const comments = parseCompanionJson<ImportedComment[]>(
            notXmlFiles[unitImportData.commentsFileName], functionReturn
          );
          usedFiles.push(unitImportData.commentsFileName);
          if (comments) await this.importComments(newUnitId, comments, itemUuidLookups);
        } else {
          WorkspaceImportService.warnMissingFile(unitImportData.commentsFileName, functionReturn);
        }
      }

      if (unitImportData.richNotesFileName) {
        if (notXmlFiles[unitImportData.richNotesFileName]) {
          const richNotes = parseCompanionJson<Record<string, unknown>[]>(
            notXmlFiles[unitImportData.richNotesFileName], functionReturn
          );
          usedFiles.push(unitImportData.richNotesFileName);
          if (richNotes) {
            await this.unitRichNoteService.importNotes(richNotes, newUnitId, itemUuidLookups);
          }
        } else {
          WorkspaceImportService.warnMissingFile(unitImportData.richNotesFileName, functionReturn);
        }
      }

      if (unitImportData.codingSchemeFileName) {
        if (notXmlFiles[unitImportData.codingSchemeFileName]) {
          unitImportData.codingScheme =
            notXmlFiles[unitImportData.codingSchemeFileName].buffer.toString();
          usedFiles.push(unitImportData.codingSchemeFileName);
          if (isCodingScheme(unitImportData.codingScheme)) {
            await this.importScheme(newUnitId, unitImportData);
          } else {
            // The scheme endpoint refuses it, and its error would fail the whole upload (#1986)
            functionReturn.messages.push({
              objectKey: unitImportData.codingSchemeFileName,
              messageKey: 'unit-upload.api-warning.coding-scheme'
            });
          }
        } else {
          WorkspaceImportService.warnMissingFile(unitImportData.codingSchemeFileName, functionReturn);
        }
      }
    } else {
      WorkspaceImportService.passOver(unitImportData, notXmlFiles, usedFiles);
      functionReturn.messages.push({
        objectKey: unitImportData.fileName,
        messageKey: 'unit-patch.duplicate-unit-id'
      });
    }
  }

  /**
   * The files of a unit that is not imported -- the workspace has it, or its key is too long -- count as
   * read: the report names the unit once, not every file beside it as ignored as well (#2358).
   */
  private static passOver(
    unitImportData: UnitImportData | UnitImportJsonData,
    notXmlFiles: { [fName: string]: FileIo },
    usedFiles: string[]
  ): void {
    usedFiles.push(
      ...companionFileNames(unitImportData),
      ...WorkspaceImportService.enclosedPackages(unitImportData, notXmlFiles)
    );
  }

  /** The resource packages an export laid beside a unit that names them (#1602). */
  private static enclosedPackages(
    unitImportData: UnitImportData | UnitImportJsonData,
    notXmlFiles: { [fName: string]: FileIo }
  ): string[] {
    const folder = unitImportData.fileName.substring(0, unitImportData.fileName.lastIndexOf('/') + 1);
    const packageNames = [...unitImportData.dependenciesToPlay, ...unitImportData.dependenciesToEdit]
      .filter(dependency => dependency.type !== 'WIDGET' && dependency.type !== 'SERVICE')
      .map(dependency => dependency.id)
      .filter(isResourcePackageName);
    return Object.keys(notXmlFiles).filter(fileName => fileName.startsWith(folder) &&
      packageNames.some(name => fileName.substring(folder.length).toLowerCase() === name.toLowerCase()));
  }

  /**
   * A resource package the export laid beside a unit that names it (#1602). It belongs to the unit
   * and is no "ignored file", but the import does not install it -- only an administrator installs
   * packages. If no package serves it in the workspace (#1358), the report says so.
   */
  private async acknowledgeResourcePackages(
    unitImportData: UnitImportData | UnitImportJsonData,
    workspaceId: number,
    notXmlFiles: { [fName: string]: FileIo },
    usedFiles: string[],
    functionReturn: RequestReportDto
  ): Promise<void> {
    const folder = unitImportData.fileName.substring(0, unitImportData.fileName.lastIndexOf('/') + 1);
    const enclosed = WorkspaceImportService.enclosedPackages(unitImportData, notXmlFiles);
    await Promise.all(enclosed.map(async fileName => {
      if (usedFiles.includes(fileName)) return;
      usedFiles.push(fileName);
      if (!await this.resourcePackageService.isServed(fileName.substring(folder.length), workspaceId)) {
        functionReturn.messages.push({
          objectKey: fileName,
          messageKey: 'unit-upload.api-warning.resource-package-not-installed'
        });
      }
    }));
  }

  private static warnMissingFile(fileName: string, functionReturn: RequestReportDto): void {
    functionReturn.messages.push({
      objectKey: fileName,
      messageKey: 'unit-upload.api-warning.missing-file'
    });
  }

  /**
   * The uploaded files, with every zip among them unpacked. Unpacking a large zip took seconds in which the
   * API answered no one (#2299), so it lets the API answer others between two entries.
   */
  private static async getZippedFiles(
    originalFiles: FileIo[],
    functionReturn: RequestReportDto
  ): Promise<FileIo[]> {
    const files: FileIo[] = [];
    await originalFiles.reduce(async (before, f) => {
      await before;
      if (ZIP_MIME_TYPES.indexOf(f.mimetype) >= 0) {
        try {
          const zip = new AdmZip(f.buffer);
          const zipEntries = zip.getEntries();
          await zipEntries.reduce(async (unpacked, zipEntry) => {
            await unpacked;
            await nextTurn();
            if (WorkspaceImportService.isPackingClutter(zipEntry)) return;
            const isXmlFile = /\.xml$/i.test(zipEntry.entryName);
            const isJsonFile = /\.json$/i.test(zipEntry.entryName);
            const fileContent = zipEntry.getData();
            files.push({
              originalname: `${f.originalname}/${zipEntry.entryName}`,
              // eslint-disable-next-line no-nested-ternary
              mimetype: isXmlFile ? 'text/xml' : isJsonFile ? 'application/json' : 'application/octet-stream',
              fieldname: f.fieldname,
              encoding: f.encoding,
              buffer: fileContent,
              size: fileContent.length
            });
          }, Promise.resolve());
        } catch {
          functionReturn.messages.push({
            objectKey: f.originalname,
            messageKey: 'unit-upload.api-error.zip'
          });
        }
      } else {
        files.push(f);
      }
    }, Promise.resolve());
    return files;
  }

  /**
   * What a zip holds besides the files packed into it: its folders, and what a Mac adds -- `.DS_Store`, and
   * a `._` file beside every file that has extended attributes, under `__MACOSX/` from the Finder or right
   * beside the file after a FAT stick. None of it is a file of the upload, and the report named each (#2358).
   */
  private static isPackingClutter(zipEntry: { entryName: string; isDirectory: boolean }): boolean {
    const name = zipEntry.entryName;
    const baseName = name.substring(name.lastIndexOf('/') + 1);
    return zipEntry.isDirectory ||
      name.startsWith('__MACOSX/') ||
      baseName === '.DS_Store' ||
      baseName.startsWith('._');
  }

  private async importUnitProperties(
    settings: WorkspaceSettingsDto | undefined,
    newUnitId: number,
    unitImportData: UnitImportData | UnitImportJsonData
  ): Promise<ItemUuidLookup[]> {
    let itemUuidLookups: ItemUuidLookup[] = [];
    await this.unitService.storeImportedProperties(
      newUnitId,
      {
        editor: unitImportData.editor,
        player: unitImportData.player,
        // The JSON format names no schemer, and an XML file may leave it out. Such a unit gets the
        // default of the workspace, as one created in the studio does (#2058).
        schemer: unitImportData.schemer || settings?.defaultSchemer,
        description: unitImportData.description,
        transcript: unitImportData.transcript,
        // When definition and scheme were last changed is stored with them, by importDefinition and
        // importScheme. A file may name a date for a definition or scheme it does not bring, and set
        // here, it stood beside "no coding scheme" in the unit and went out with every export (#2261).
        lastChangedMetadata: unitImportData.lastChangedMetadata
      }
    );
    if (unitImportData.metadata) {
      const metadata = UnitMetadataService.setCurrentProfiles(
        settings?.unitMDProfile,
        settings?.itemMDProfile,
        unitImportData.metadata
      );
      itemUuidLookups = await this.unitMetadataService.copyItemsWithMetadata(
        newUnitId,
        metadata
      );
    }
    return itemUuidLookups;
  }

  private async importDefinition(
    newUnitId: number,
    unitImportData: UnitImportData | UnitImportJsonData
  ) {
    await this.unitDefinitionService.storeImportedDefinition(
      newUnitId,
      {
        definition: unitImportData.definition,
        definitionType: unitImportData.definitionType,
        variables: unitImportData.baseVariables,
        dependenciesToPlay: unitImportData.dependenciesToPlay,
        dependenciesToEdit: unitImportData.dependenciesToEdit
      },
      unitImportData.lastChangedDefinition
    );
  }

  private async importScheme(
    newUnitId: number,
    unitImportData: UnitImportData | UnitImportJsonData
  ) {
    await this.unitDefinitionService.storeImportedScheme(
      newUnitId,
      {
        scheme: unitImportData.codingScheme,
        schemeType: unitImportData.schemeType
      },
      unitImportData.lastChangedScheme
    );
  }

  private async importComments(
    unitId: number,
    comments: ImportedComment[],
    itemUuidLookups: ItemUuidLookup[]
  ) {
    const mappedComments = comments.map(c => mapImportedComment(c));
    await this.unitCommentService.createComments(
      mappedComments,
      unitId,
      itemUuidLookups
    );
  }
}
