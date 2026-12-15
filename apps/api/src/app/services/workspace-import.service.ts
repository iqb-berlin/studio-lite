import { setImmediate as nextTurn } from 'timers/promises';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RequestReportDto, WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
// adm-zip is CommonJS with no statically detectable named exports: under ESM `import * as AdmZip`
// gives a namespace object that is not the class and has none of its members. The default import
// works in both.
import AdmZip from 'adm-zip';
import { VariableInfo } from '@iqbspecs/variable-info/variable-info.interface';
import { isResourcePackageName, withoutEmptyEntries } from '@studio-lite/shared-code';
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
import { KeyTurns } from '../utils/key-turns';
import { AdminWorkspaceNotFoundException } from '../exceptions/admin-workspace-not-found.exception';

import {
  companionFileNames,
  ImportedComment,
  mapImportedComment,
  mapImportedItems,
  mapImportedMetadata,
  mapImportedVariables,
  parseCompanionJson,
  readCompanionJson
} from '../utils/import-companion-files';

/** What every unit of an upload is imported into, read once for all of them (#2299). */
interface ImportTarget {
  workspaceId: number;
  settings: WorkspaceSettingsDto | undefined;
  /** the users with access, who each get a row of what they have seen of every unit */
  userIds: number[];
  /**
   * the turns of the units of the upload with the same key: the first is imported, and the next only where creating
   * the one before it failed (#2335)
   */
  keyTurns: KeyTurns;
  /**
   * the resource packages of the upload whose installation has been asked about, each once for all units that name
   * it. Not the files taken as read: those of a unit passed over count as read as well, and the check was skipped for
   * an imported unit that names the same package (#2358).
   */
  checkedPackages: Set<string>;
  /** the entries of the zips that could not be unpacked: the report names them as damaged, and not as missing */
  damagedFiles: ReadonlySet<string>;
}

/**
 * Importing units into a workspace from uploaded files: unit XML or JSON index files, the files they
 * name beside them, and zips of all of these. Each unit is created and then filled -- properties,
 * definition, scheme, metadata and items, comments, rich notes -- and every problem with a file
 * becomes a message in the report rather than an error that stops the upload.
 */
@Injectable()
export class WorkspaceImportService {
  private readonly logger = new Logger(WorkspaceImportService.name);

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
    const workspace = await this.workspacesRepository.findOne({
      where: { id: workspaceId },
      select: { id: true, settings: true }
    });
    // Refused before anything is unpacked. It failed with the first unit, whose creation the database refused,
    // and since a unit that cannot be created is reported, it would have been reported for every one (#2357).
    if (!workspace) throw new AdminWorkspaceNotFoundException(workspaceId, 'POST');

    const functionReturn: RequestReportDto = {
      source: 'upload-units',
      messages: []
    };
    const damagedFiles = new Set<string>();
    const files = await WorkspaceImportService.getZippedFiles(
      originalFiles,
      damagedFiles,
      functionReturn
    );

    const { unitData, notXmlFiles, usedFiles } =
      await WorkspaceImportService.readImportData(files, functionReturn);

    const target: ImportTarget = {
      workspaceId,
      settings: workspace.settings,
      userIds: await this.unitService.userIdsOfWorkspace(workspaceId),
      keyTurns: new KeyTurns(),
      checkedPackages: new Set<string>(),
      damagedFiles
    };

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
        // Filling a created unit reports its own errors, step by step. What fails here came before: the unit
        // was not created, and a second upload can create it. Any such error failed the whole upload, once
        // every unit had had its turn, and the report was lost (#2357).
        this.logError(u.fileName, error);
        WorkspaceImportService.passOver(u, notXmlFiles, usedFiles);
        functionReturn.messages.push({
          objectKey: u.fileName,
          messageKey: isValueTooLong(error) ? 'unit-upload.api-warning.value-too-long' : 'unit-patch.save-error'
        });
      }
    });

    files.forEach(f => {
      if (usedFiles.indexOf(f.originalname) < 0) {
        functionReturn.messages.push({
          objectKey: f.originalname,
          // Most likely a Verona module the export laid beside the units: the import installs none (#2358). Only the
          // name says so, and the text holds for any other HTML file as well.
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
            WorkspaceImportService.readIndex(f, unitData, jsonKeys, usedFiles, functionReturn);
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

  /**
   * A unit index, as a unit to import. One the import cannot take -- a number as its key, a blank one -- is
   * named in the report as no index: as a number, the key failed the whole upload (#2357).
   */
  private static readIndex(
    file: FileIo,
    unitData: (UnitImportData | UnitImportJsonData)[],
    jsonKeys: Set<string>,
    usedFiles: string[],
    functionReturn: RequestReportDto
  ): void {
    try {
      const jsonData = new UnitImportJsonData(file);
      unitData.push(jsonData);
      jsonKeys.add(jsonData.key);
    } catch {
      usedFiles.push(file.originalname);
      functionReturn.messages.push({
        objectKey: file.originalname,
        messageKey: 'unit-upload.api-warning.json-parse'
      });
    }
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
    // Units of the upload with the same key take their turns in its order: the first is created, and the next
    // finds the key taken, or free again where creating the one before it failed (#2335).
    const newUnitId = await target.keyTurns.inTurn(
      target.workspaceId,
      unitImportData.key,
      () => this.unitService.createForImport(target.workspaceId, { key: unitImportData.key, name }, target.userIds)
    );
    if (newUnitId <= 0) {
      WorkspaceImportService.passOver(unitImportData, notXmlFiles, usedFiles);
      functionReturn.messages.push({
        objectKey: unitImportData.fileName,
        messageKey: 'unit-patch.duplicate-unit-id'
      });
      return;
    }
    // only for a unit that was created: a refused one keeps no name (#2358)
    if (!nameFits) {
      functionReturn.messages.push({
        objectKey: unitImportData.fileName,
        messageKey: 'unit-upload.api-warning.name-too-long'
      });
    }
    await this.fillUnit(newUnitId, unitImportData, target, functionReturn, notXmlFiles, usedFiles);
  }

  /**
   * Fills a created unit, step by step. A step that fails costs only itself: the report names its file, and the
   * steps after it still run. A value too long for its column cost the rest of the unit (#2133), any other error
   * the whole upload (#2357). The unit stays as far as it got, as it has since #2133.
   */
  private async fillUnit(
    newUnitId: number,
    unitImportData: UnitImportData | UnitImportJsonData,
    target: ImportTarget,
    functionReturn: RequestReportDto,
    notXmlFiles: { [fName: string]: FileIo },
    usedFiles: string[]
  ): Promise<void> {
    const step = (fileName: string, work: () => Promise<unknown>) => this.fillStep(fileName, functionReturn, work);
    const companion = (fileName: string) => WorkspaceImportService.companion(
      fileName, notXmlFiles, usedFiles, target.damagedFiles, functionReturn
    );

    if (unitImportData.uuid) {
      await step(unitImportData.fileName, () => this.unitService.adoptUuidIfFree(newUnitId, unitImportData.uuid));
    }

    const variablesFile = companion(unitImportData.variablesFileName);
    if (variablesFile) {
      const variablesData = parseCompanionJson<{ baseVariables?: VariableInfo[] }>(variablesFile, functionReturn);
      if (variablesData) unitImportData.baseVariables = mapImportedVariables(variablesData.baseVariables);
    }

    // An inline definition (`<Definition>` in the XML, `isDefinitionInline` in the JSON index) has no file of its
    // own, but is stored the same way, with its variables (#1839).
    const definitionFile = companion(unitImportData.definitionFileName);
    if (definitionFile) unitImportData.definition = definitionFile.buffer.toString();
    if (unitImportData.definition) {
      await step(
        unitImportData.definitionFileName || unitImportData.fileName,
        () => this.importDefinition(newUnitId, unitImportData)
      );
    }

    await step(unitImportData.fileName, () => this.acknowledgeResourcePackages(
      unitImportData, target, notXmlFiles, usedFiles, functionReturn
    ));

    const metadataFile = companion(unitImportData.metadataFileName);
    const itemsFile = companion(unitImportData.itemsFileName);

    await step(unitImportData.fileName, () => this.importUnitProperties(target.settings, newUnitId, unitImportData));

    let itemUuidLookups: ItemUuidLookup[] = [];
    const metadataRead = WorkspaceImportService.readMetadata(unitImportData, metadataFile, itemsFile, functionReturn);
    if (unitImportData.metadata) {
      await step(
        metadataRead?.originalname ?? unitImportData.fileName,
        async () => {
          itemUuidLookups = await this.importMetadata(target.settings, newUnitId, unitImportData);
        }
      );
    }

    const commentsFile = companion(unitImportData.commentsFileName);
    if (commentsFile) {
      const comments = parseCompanionJson<ImportedComment[]>(commentsFile, functionReturn, 'list');
      if (comments) {
        await step(commentsFile.originalname, () => this.importComments(newUnitId, comments, itemUuidLookups));
      }
    }

    const richNotesFile = companion(unitImportData.richNotesFileName);
    if (richNotesFile) {
      const richNotes = parseCompanionJson<Record<string, unknown>[]>(richNotesFile, functionReturn, 'list');
      if (richNotes) {
        await step(
          richNotesFile.originalname,
          () => this.unitRichNoteService.importNotes(richNotes, newUnitId, itemUuidLookups)
        );
      }
    }

    const codingSchemeFile = companion(unitImportData.codingSchemeFileName);
    if (codingSchemeFile) {
      unitImportData.codingScheme = codingSchemeFile.buffer.toString();
      if (isCodingScheme(unitImportData.codingScheme)) {
        await step(codingSchemeFile.originalname, () => this.importScheme(newUnitId, unitImportData));
      } else {
        // The scheme endpoint refuses it, and its error would fail the whole upload (#1986)
        functionReturn.messages.push({
          objectKey: codingSchemeFile.originalname,
          messageKey: 'unit-upload.api-warning.coding-scheme'
        });
      }
    }
  }

  /**
   * The metadata and items files of a unit, each on its own: one that cannot be read -- broken, or of another shape,
   * such as `entries` that are no list -- is named as unreadable, and the other is still read (#2357). Returns the
   * file the step that stores them is named for: the items file if its items were read, as a value too long is mostly
   * an item id, else the metadata file if it was read. In the XML format the items come from the metadata file.
   */
  private static readMetadata(
    unitImportData: UnitImportData | UnitImportJsonData,
    metadataFile: FileIo | undefined,
    itemsFile: FileIo | undefined,
    functionReturn: RequestReportDto
  ): FileIo | undefined {
    let read: FileIo | undefined;
    if (metadataFile) {
      const metadata = readCompanionJson(metadataFile, functionReturn, mapImportedMetadata);
      if (metadata !== undefined) {
        unitImportData.metadata = metadata;
        read = metadataFile;
      }
    }
    if (itemsFile) {
      const items = readCompanionJson(
        itemsFile,
        functionReturn,
        parsed => mapImportedItems(parsed as UnitItemJson[]),
        'list'
      );
      if (items !== undefined) {
        // the items file is the authority on items: an empty list also
        // overrides items embedded in a legacy metadata blob
        unitImportData.metadata = {
          ...(unitImportData.metadata ?? {}),
          items
        };
        read = itemsFile;
      }
    }
    return read;
  }

  /** One step of {@link fillUnit}: its error is logged and reported for its file, and the import goes on. */
  private async fillStep(
    fileName: string,
    functionReturn: RequestReportDto,
    work: () => Promise<unknown>
  ): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.logError(fileName, error);
      functionReturn.messages.push({
        objectKey: fileName,
        messageKey: isValueTooLong(error) ?
          'unit-upload.api-warning.value-too-long' :
          'unit-upload.api-warning.part-failed'
      });
    }
  }

  private logError(fileName: string, error: unknown): void {
    // a value too long is the file's fault, and the report says so
    if (isValueTooLong(error)) return;
    this.logger.error(
      `Import of ${fileName}: ${error instanceof Error ? error.message : error}`,
      error instanceof Error ? error.stack : undefined
    );
  }

  /**
   * The file a unit names, taken as read; one the upload does not have is reported as missing. A damaged entry of a
   * zip is not missing, and the report has named it as damaged already (#2357).
   */
  private static companion(
    fileName: string,
    notXmlFiles: { [fName: string]: FileIo },
    usedFiles: string[],
    damagedFiles: ReadonlySet<string>,
    functionReturn: RequestReportDto
  ): FileIo | undefined {
    if (!fileName) return undefined;
    const file = notXmlFiles[fileName];
    if (!file) {
      if (!damagedFiles.has(fileName)) WorkspaceImportService.warnMissingFile(fileName, functionReturn);
      return undefined;
    }
    usedFiles.push(fileName);
    return file;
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

  /**
   * The resource packages an export laid beside a unit that names them (#1602): in the folder of the unit file, or in
   * one above it. The export lays each package once, at the top of the zip, and the files of a key with "/" in a
   * folder below it (#2360).
   */
  private static enclosedPackages(
    unitImportData: UnitImportData | UnitImportJsonData,
    notXmlFiles: { [fName: string]: FileIo }
  ): string[] {
    const packageNames = [...unitImportData.dependenciesToPlay, ...unitImportData.dependenciesToEdit]
      .filter(dependency => dependency.type !== 'WIDGET' && dependency.type !== 'SERVICE')
      .map(dependency => dependency.id.toLowerCase())
      .filter(isResourcePackageName);
    // the folder of the unit file and every one above it, up to the top of the upload ('')
    const names = unitImportData.fileName.split('/').slice(0, -1);
    const folders = ['', ...names.map((_, depth) => `${names.slice(0, depth + 1).join('/')}/`)];
    return Object.keys(notXmlFiles).filter(fileName => folders.some(folder => fileName.startsWith(folder) &&
      packageNames.includes(fileName.substring(folder.length).toLowerCase())));
  }

  /**
   * A resource package the export laid beside a unit that names it (#1602). It belongs to the unit
   * and is no "ignored file", but the import does not install it -- only an administrator installs
   * packages. If no package serves it in the workspace (#1358), the report says so.
   */
  private async acknowledgeResourcePackages(
    unitImportData: UnitImportData | UnitImportJsonData,
    target: ImportTarget,
    notXmlFiles: { [fName: string]: FileIo },
    usedFiles: string[],
    functionReturn: RequestReportDto
  ): Promise<void> {
    const enclosed = WorkspaceImportService.enclosedPackages(unitImportData, notXmlFiles);
    await Promise.all(enclosed.map(async fileName => {
      usedFiles.push(fileName);
      if (target.checkedPackages.has(fileName)) return;
      target.checkedPackages.add(fileName);
      const packageName = fileName.substring(fileName.lastIndexOf('/') + 1);
      if (!await this.resourcePackageService.isServed(packageName, target.workspaceId)) {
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
    damagedFiles: Set<string>,
    functionReturn: RequestReportDto
  ): Promise<FileIo[]> {
    const files: FileIo[] = [];
    await originalFiles.reduce(async (before, f) => {
      await before;
      if (ZIP_MIME_TYPES.indexOf(f.mimetype) >= 0) {
        try {
          const zip = new AdmZip(f.buffer);
          const zipEntries = zip.getEntries();
          const entryNames = new Set(zipEntries.map(zipEntry => zipEntry.entryName));
          await zipEntries.reduce(async (unpacked, zipEntry) => {
            await unpacked;
            await nextTurn();
            if (WorkspaceImportService.isPackingClutter(zipEntry, entryNames)) return;
            const isXmlFile = /\.xml$/i.test(zipEntry.entryName);
            const isJsonFile = /\.json$/i.test(zipEntry.entryName);
            const fileContent = WorkspaceImportService.unpacked(zipEntry);
            if (!fileContent) {
              // A damaged entry is named, and the others are unpacked. It ended the zip: the entries before it
              // were imported, and those after it left out, under one message for the whole zip (#2357).
              damagedFiles.add(`${f.originalname}/${zipEntry.entryName}`);
              functionReturn.messages.push({
                objectKey: `${f.originalname}/${zipEntry.entryName}`,
                messageKey: 'unit-upload.api-warning.zip-entry'
              });
              return;
            }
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

  private static unpacked(zipEntry: { getData: () => Buffer }): Buffer | undefined {
    try {
      return zipEntry.getData();
    } catch {
      return undefined;
    }
  }

  /**
   * What a zip holds besides the files packed into it: its folders, and what a Mac adds -- `.DS_Store`, and
   * a `._` file beside every file that has extended attributes, under `__MACOSX/` from the Finder or right
   * beside the file after a FAT stick. None of it is a file of the upload, and the report named each (#2358).
   * A `._` file beside is one only where the file it belongs to lies beside it: a unit's key can start with `._`.
   */
  private static isPackingClutter(
    zipEntry: { entryName: string; isDirectory: boolean },
    entryNames: ReadonlySet<string>
  ): boolean {
    const name = zipEntry.entryName;
    const folder = name.substring(0, name.lastIndexOf('/') + 1);
    const baseName = name.substring(folder.length);
    return zipEntry.isDirectory ||
      name.startsWith('__MACOSX/') ||
      baseName === '.DS_Store' ||
      (baseName.startsWith('._') && entryNames.has(folder + baseName.substring(2)));
  }

  private async importUnitProperties(
    settings: WorkspaceSettingsDto | undefined,
    newUnitId: number,
    unitImportData: UnitImportData | UnitImportJsonData
  ): Promise<void> {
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
  }

  private async importMetadata(
    settings: WorkspaceSettingsDto | undefined,
    newUnitId: number,
    unitImportData: UnitImportData | UnitImportJsonData
  ): Promise<ItemUuidLookup[]> {
    const metadata = UnitMetadataService.setCurrentProfiles(
      settings?.unitMDProfile,
      settings?.itemMDProfile,
      unitImportData.metadata
    );
    // a unit downloaded before #2483, #2495 and #2496 holds its fields nothing was chosen or written in as entries:
    // vocabularies with [], texts emptied again, times at 00:00
    return this.unitMetadataService.copyItemsWithMetadata(newUnitId, withoutEmptyEntries(metadata));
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
