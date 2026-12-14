import AdmZip from 'adm-zip';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { WorkspaceImportService } from './workspace-import.service';
import Workspace from '../entities/workspace.entity';
import { UnitService } from './unit.service';
import { UnitMetadataService } from './unit-metadata.service';
import { UnitDefinitionService } from './unit-definition.service';
import { UnitCommentService } from './unit-comment.service';
import { UnitRichNoteService } from './unit-rich-note.service';
import { ResourcePackageService } from './resource-package.service';
import { FileIo } from '../interfaces/file-io.interface';

describe('WorkspaceImportService', () => {
  let service: WorkspaceImportService;
  let workspaceRepository: Repository<Workspace>;
  let unitService: UnitService;
  let unitMetadataService: UnitMetadataService;
  let unitDefinitionService: UnitDefinitionService;
  let unitCommentService: UnitCommentService;
  let unitRichNoteService: UnitRichNoteService;
  let resourcePackageService: DeepMocked<ResourcePackageService>;

  beforeEach(async () => {
    workspaceRepository = createMock<Repository<Workspace>>();
    unitService = createMock<UnitService>();
    unitMetadataService = createMock<UnitMetadataService>();
    unitDefinitionService = createMock<UnitDefinitionService>();
    unitCommentService = createMock<UnitCommentService>();
    unitRichNoteService = createMock<UnitRichNoteService>();
    resourcePackageService = createMock<ResourcePackageService>();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspaceImportService,
        { provide: getRepositoryToken(Workspace), useValue: workspaceRepository },
        { provide: UnitService, useValue: unitService },
        { provide: UnitMetadataService, useValue: unitMetadataService },
        { provide: UnitDefinitionService, useValue: unitDefinitionService },
        { provide: UnitCommentService, useValue: unitCommentService },
        { provide: UnitRichNoteService, useValue: unitRichNoteService },
        { provide: ResourcePackageService, useValue: resourcePackageService }
      ]
    }).compile();

    service = module.get<WorkspaceImportService>(WorkspaceImportService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('uploadFiles', () => {
    beforeEach(() => {
      (unitService.userIdsOfWorkspace as jest.Mock).mockResolvedValue([7]);
    });

    const buildFile = (name: string, mime: string, content: string): FileIo => ({
      originalname: name,
      mimetype: mime,
      buffer: Buffer.from(content),
      fieldname: 'files',
      encoding: '7bit',
      size: content.length
    });
    const xmlUnit = (key: string) => `<Unit><Metadata><Id>${key}</Id><Label>L</Label></Metadata></Unit>`;
    const jsonIndex = (key: string, extra: object = {}) => JSON
      .stringify({ id: key, userInterface: { player: 'test-player' }, ...extra });

    it('should process upload', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('test.xml', 'text/xml', xmlUnit('1'))
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitService.createForImport).toHaveBeenCalled();
    });

    it('should report a unit whose key the workspace already holds, and import nothing of it', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(0);

      const result = await service.uploadFiles(1, [buildFile('u1.xml', 'text/xml', xmlUnit('U1'))]);

      expect(result.messages).toEqual([{ objectKey: 'u1.xml', messageKey: 'unit-patch.duplicate-unit-id' }]);
      expect(unitService.storeImportedProperties).not.toHaveBeenCalled();
    });

    // #2128: the database refused the key, and the error failed the whole upload without its report
    it('should report a unit whose key is longer than 20 characters, and import the others', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('long.xml', 'text/xml', xmlUnit('M1_002_ABCDEFGHIJKLMN')),
        buildFile('short.xml', 'text/xml', xmlUnit('M1_002_ABCDEFGHIJKLM'))
      ]);

      expect(result.messages).toEqual([{ objectKey: 'long.xml', messageKey: 'unit-upload.api-warning.key-too-long' }]);
      expect(unitService.createForImport).toHaveBeenCalledTimes(1);
      expect(unitService.createForImport).toHaveBeenCalledWith(
        1, expect.objectContaining({ key: 'M1_002_ABCDEFGHIJKLM' }), [7]
      );
    });

    // #2131: the database refused the name as well; the unit is kept with the name shortened
    it('should create a unit whose name is longer than 100 characters with the name shortened', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);
      const xml = `<Unit><Metadata><Id>U1</Id><Label>${'N'.repeat(101)}</Label></Metadata></Unit>`;

      const result = await service.uploadFiles(1, [buildFile('u1.xml', 'text/xml', xml)]);

      expect(result.messages).toEqual([{ objectKey: 'u1.xml', messageKey: 'unit-upload.api-warning.name-too-long' }]);
      expect(unitService.createForImport).toHaveBeenCalledWith(1, { key: 'U1', name: 'N'.repeat(100) }, [7]);
    });

    // #2358: every file beside a unit that is not imported stood in the report as ignored
    describe('for a unit that is not imported', () => {
      const withCompanions = (key: string, label = 'L') => [
        buildFile(`${key}.xml`, 'text/xml', `<Unit><Metadata><Id>${key}</Id><Label>${label}</Label></Metadata>` +
          `<DefinitionRef player="p">${key}.voud</DefinitionRef><CodingSchemeRef>${key}.vocs</CodingSchemeRef>` +
          '<Dependencies><File for="player">GeoGebra.itcr.zip</File></Dependencies></Unit>'),
        buildFile(`${key}.voud`, 'application/octet-stream', '{}'),
        buildFile(`${key}.vocs`, 'application/octet-stream', '{"variableCodings":[]}'),
        buildFile('GeoGebra.itcr.zip', 'application/octet-stream', 'package')
      ];

      it('should name a unit the workspace has once, and none of its files', async () => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(0);

        const result = await service.uploadFiles(1, withCompanions('U1'));

        expect(result.messages).toEqual([{ objectKey: 'U1.xml', messageKey: 'unit-patch.duplicate-unit-id' }]);
        expect(resourcePackageService.isServed).not.toHaveBeenCalled();
      });

      it('should not say that the name of a unit the workspace has was shortened', async () => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(0);

        const result = await service.uploadFiles(1, withCompanions('U1', 'N'.repeat(101)));

        expect(result.messages).toEqual([{ objectKey: 'U1.xml', messageKey: 'unit-patch.duplicate-unit-id' }]);
      });

      it('should name a unit with too long a key once, and none of its files', async () => {
        const result = await service.uploadFiles(1, withCompanions('M1_002_ABCDEFGHIJKLMN'));

        expect(result.messages).toEqual([
          { objectKey: 'M1_002_ABCDEFGHIJKLMN.xml', messageKey: 'unit-upload.api-warning.key-too-long' }
        ]);
      });

      it('should still say that a package is not installed when an imported unit names it as well', async () => {
        (unitService.createForImport as jest.Mock).mockImplementation((_, unit: { key: string }) => (
          Promise.resolve(unit.key === 'U1' ? 0 : 10)
        ));
        (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
        resourcePackageService.isServed.mockResolvedValue(false);

        const result = await service.uploadFiles(1, [
          ...withCompanions('U1'),
          ...withCompanions('U2').filter(file => file.originalname !== 'GeoGebra.itcr.zip')
        ]);

        expect(result.messages).toEqual([
          { objectKey: 'U1.xml', messageKey: 'unit-patch.duplicate-unit-id' },
          { objectKey: 'GeoGebra.itcr.zip', messageKey: 'unit-upload.api-warning.resource-package-not-installed' }
        ]);
      });
    });

    // #2358: the import installs no Verona module, and "ignored" did not say so
    it('should say of a module beside the units that the import does not install it', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);

      const result = await service.uploadFiles(1, [
        buildFile('U1.xml', 'text/xml', xmlUnit('U1')),
        buildFile('iqb-player-aspect-2.9.html', 'text/html', '<html></html>')
      ]);

      expect(result.messages).toEqual([{
        objectKey: 'iqb-player-aspect-2.9.html', messageKey: 'unit-upload.api-warning.module-not-installed'
      }]);
    });

    // #2133: a value of a unit longer than its column -- an item id, a uuid -- failed the whole upload
    describe('when the database refuses a write of one unit', () => {
      const refusedBy = (code: string) => new QueryFailedError(
        'INSERT INTO "unit_item"',
        [],
        Object.assign(new Error(`database error ${code}`), { code })
      );
      const upload = () => service.uploadFiles(1, [
        buildFile('u1.xml', 'text/xml', xmlUnit('U1')),
        buildFile('u2.xml', 'text/xml', xmlUnit('U2'))
      ]);

      beforeEach(() => {
        (unitService.createForImport as jest.Mock).mockImplementation(async (_, unit) => (unit.key === 'U1' ? 10 : 11));
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);
      });

      it('should report the unit with a value too long for its column and import the others', async () => {
        (unitService.storeImportedProperties as jest.Mock)
          .mockImplementation(async id => { if (id === 10) throw refusedBy('22001'); });

        const result = await upload();

        expect(result.messages).toEqual([
          { objectKey: 'u1.xml', messageKey: 'unit-upload.api-warning.value-too-long' }
        ]);
        expect(unitService.storeImportedProperties).toHaveBeenCalledWith(11, expect.anything());
      });

      // #2357: any other error failed the whole upload, and its report was lost
      it('should report a unit another error fills only in part, and import the others', async () => {
        (unitService.storeImportedProperties as jest.Mock)
          .mockImplementation(async id => { if (id === 10) throw refusedBy('23503'); });

        const result = await upload();

        expect(result.messages).toEqual([
          { objectKey: 'u1.xml', messageKey: 'unit-upload.api-warning.part-failed' }
        ]);
        expect(unitService.storeImportedProperties).toHaveBeenCalledWith(11, expect.anything());
      });

      // #2357: and a second upload found it in the workspace, and so did not create it either
      it('should report a unit it could not create, with none of its files, and import the others', async () => {
        (unitService.createForImport as jest.Mock)
          .mockImplementation(async (_, unit) => { if (unit.key === 'U1') throw refusedBy('23505'); return 11; });

        const result = await service.uploadFiles(1, [
          buildFile('u1.xml', 'text/xml', '<Unit><Metadata><Id>U1</Id></Metadata><DefinitionRef player="p">' +
            'u1.voud</DefinitionRef></Unit>'),
          buildFile('u1.voud', 'application/octet-stream', '{}'),
          buildFile('u2.xml', 'text/xml', xmlUnit('U2'))
        ]);

        expect(result.messages).toEqual([{ objectKey: 'u1.xml', messageKey: 'unit-patch.save-error' }]);
        expect(unitService.storeImportedProperties).toHaveBeenCalledTimes(1);
        expect(unitService.storeImportedProperties).toHaveBeenCalledWith(11, expect.anything());
      });
    });

    // #2357: a value too long cost the rest of the unit, any other error the whole upload
    describe('when a step of filling a unit fails', () => {
      const unitWithAll = '<Unit><Metadata><Id>U1</Id><Reference>U1.vomd</Reference></Metadata>' +
        '<UnitCommentsRef>U1.vouc</UnitCommentsRef><UnitRichNotesRef>U1.vorn</UnitRichNotesRef>' +
        '<CodingSchemeRef schemer="s@1">U1.vocs</CodingSchemeRef></Unit>';
      const upload = (metadata: object = { profiles: [], items: [{ id: 'I1' }] }) => service.uploadFiles(1, [
        buildFile('U1.xml', 'text/xml', unitWithAll),
        buildFile('U1.vomd', 'application/octet-stream', JSON.stringify(metadata)),
        buildFile('U1.vouc', 'application/octet-stream', JSON.stringify([{ id: 1, body: 'Kommentar' }])),
        buildFile('U1.vorn', 'application/octet-stream', JSON.stringify([{ tagId: 't', content: 'Notiz' }])),
        buildFile('U1.vocs', 'application/octet-stream', JSON.stringify({ variableCodings: [] }))
      ]);

      beforeEach(() => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(10);
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);
      });

      it('should name the file of a value too long, and fill the rest of the unit', async () => {
        (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockRejectedValue(new QueryFailedError(
          'INSERT INTO "unit_item"', [], Object.assign(new Error('value too long'), { code: '22001' })
        ));

        const result = await upload();

        expect(result.messages).toEqual([
          { objectKey: 'U1.vomd', messageKey: 'unit-upload.api-warning.value-too-long' }
        ]);
        expect(unitCommentService.createComments).toHaveBeenCalledWith(expect.anything(), 10, []);
        expect(unitRichNoteService.importNotes).toHaveBeenCalled();
        expect(unitDefinitionService.storeImportedScheme).toHaveBeenCalled();
      });

      // Read in the step that stores metadata and items, its error was named for the items file, and the items were
      // lost with it.
      it('should name a metadata file of another shape as unreadable, and still store the items', async () => {
        const result = await service.uploadFiles(1, [
          buildFile('U1.json', 'application/json', jsonIndex('U1', {
            metadata: { id: 'U1.vomd.json' }, items: { id: 'U1.voit.json' }
          })),
          buildFile('U1.vomd.json', 'application/json', JSON.stringify({
            metadata: [{ profileId: 'p', entries: {} }]
          })),
          buildFile('U1.voit.json', 'application/json', JSON.stringify([{ id: 'I1' }]))
        ]);

        expect(result.messages).toEqual([
          { objectKey: 'U1.vomd.json', messageKey: 'unit-upload.api-warning.file-unreadable' }
        ]);
        expect(unitMetadataService.copyItemsWithMetadata).toHaveBeenCalledWith(
          10,
          expect.objectContaining({ items: [expect.objectContaining({ id: 'I1' })] })
        );
      });

      // #2357: named for the items file, which had given nothing
      it('should name an error in storing the metadata for the metadata file when the items file is unreadable',
        async () => {
          (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockRejectedValue(new QueryFailedError(
            'INSERT INTO "unit_metadata"', [], Object.assign(new Error('value too long'), { code: '22001' })
          ));

          const result = await service.uploadFiles(1, [
            buildFile('U1.json', 'application/json', jsonIndex('U1', {
              metadata: { id: 'U1.vomd.json' }, items: { id: 'U1.voit.json' }
            })),
            buildFile('U1.vomd.json', 'application/json', JSON.stringify({
              metadata: [{ profileId: 'p', entries: [] }]
            })),
            buildFile('U1.voit.json', 'application/json', '{}')
          ]);

          expect(result.messages).toEqual([
            { objectKey: 'U1.voit.json', messageKey: 'unit-upload.api-warning.file-unreadable' },
            { objectKey: 'U1.vomd.json', messageKey: 'unit-upload.api-warning.value-too-long' }
          ]);
        });

      it('should name the file of another error, and fill the rest of the unit', async () => {
        (unitCommentService.createComments as jest.Mock).mockRejectedValue(new Error('null value in column "body"'));

        const result = await upload();

        expect(result.messages).toEqual([
          { objectKey: 'U1.vouc', messageKey: 'unit-upload.api-warning.part-failed' }
        ]);
        expect(unitRichNoteService.importNotes).toHaveBeenCalled();
        expect(unitDefinitionService.storeImportedScheme).toHaveBeenCalled();
      });
    });

    // #2357: comments that were no list failed the whole upload, rich notes and items were left out without a word
    it('should report a comments, rich notes or items file that holds no list as unreadable', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);

      const result = await service.uploadFiles(1, [
        buildFile('U1.json', 'application/json', jsonIndex('U1', {
          items: { id: 'U1.voit.json' }, comments: { id: 'U1.voco.json' }, richNotes: { id: 'U1.vorn.json' }
        })),
        buildFile('U1.voit.json', 'application/json', '{}'),
        buildFile('U1.voco.json', 'application/json', '{}'),
        buildFile('U1.vorn.json', 'application/json', '{}')
      ]);

      expect(result.messages).toEqual(['U1.voit.json', 'U1.voco.json', 'U1.vorn.json']
        .map(objectKey => ({ objectKey, messageKey: 'unit-upload.api-warning.file-unreadable' })));
      expect(unitMetadataService.copyItemsWithMetadata).not.toHaveBeenCalled();
      expect(unitCommentService.createComments).not.toHaveBeenCalled();
      expect(unitRichNoteService.importNotes).not.toHaveBeenCalled();
    });

    // #2357: the number failed the whole upload
    it('should report a JSON index with a number as key as no index, and import the others', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);

      const result = await service.uploadFiles(1, [
        buildFile('U1.json', 'application/json', JSON.stringify({ id: 123, userInterface: { player: 'p' } })),
        buildFile('U2.xml', 'text/xml', xmlUnit('U2'))
      ]);

      expect(result.messages).toEqual([{ objectKey: 'U1.json', messageKey: 'unit-upload.api-warning.json-parse' }]);
      expect(unitService.createForImport).toHaveBeenCalledTimes(1);
      expect(unitService.createForImport).toHaveBeenCalledWith(1, { key: 'U2', name: 'L' }, [7]);
    });

    // #2357: it failed with the first unit, and a unit that cannot be created is now reported instead
    it('should refuse an upload into a workspace that does not exist, and import nothing', async () => {
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue(null);

      await expect(service.uploadFiles(9988, [buildFile('u1.xml', 'text/xml', xmlUnit('U1'))]))
        .rejects.toBeInstanceOf(NotFoundException);
      expect(unitService.createForImport).not.toHaveBeenCalled();
    });

    // #2299: all units of an upload at once took every database connection, and others waited
    it('should import at most four units at the same time', async () => {
      let running = 0;
      let most = 0;
      (unitService.createForImport as jest.Mock).mockImplementation(async () => {
        running += 1;
        most = Math.max(most, running);
        await new Promise(resolve => { setImmediate(resolve); });
        running -= 1;
        return 0;
      });
      const files = Array.from({ length: 10 }, (_, i) => buildFile(`u${i}.xml`, 'text/xml', xmlUnit(`U${i}`)));

      await service.uploadFiles(1, files);

      expect(unitService.createForImport).toHaveBeenCalledTimes(10);
      expect(most).toBe(4);
    });

    // #2299: the workspace was read again for every unit, and who has access to it as well
    it('should read the workspace and who has access once for all units of the upload', async () => {
      (unitService.createForImport as jest.Mock).mockImplementation(async (_, unit) => Number(unit.key.substring(1)));
      (workspaceRepository.findOne as jest.Mock)
        .mockResolvedValue({ settings: { defaultSchemer: 's@1' } } as Workspace);
      const files = [1, 2, 3].map(i => buildFile(`u${i}.xml`, 'text/xml', xmlUnit(`U${i}`)));

      await service.uploadFiles(1, files);

      expect(workspaceRepository.findOne).toHaveBeenCalledTimes(1);
      expect(unitService.userIdsOfWorkspace).toHaveBeenCalledTimes(1);
      expect((unitService.createForImport as jest.Mock).mock.calls.map(([, , userIds]) => userIds))
        .toEqual([[7], [7], [7]]);
      expect((unitService.storeImportedProperties as jest.Mock).mock.calls.map(([, properties]) => properties.schemer))
        .toEqual(['s@1', 's@1', 's@1']);
    });

    // Comments and notes on an item follow it to the uuid the import gives it.
    it('should import the comments and notes of a unit, linked to its imported items', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);
      const lookups = [{ oldUuid: 'old', newUuid: 'new' }];
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue(lookups);
      const xml = '<Unit><Metadata><Id>U1</Id><Reference>U1.vomd</Reference></Metadata>' +
        '<UnitCommentsRef>U1.vouc</UnitCommentsRef><UnitRichNotesRef>U1.vorn</UnitRichNotesRef></Unit>';

      const result = await service.uploadFiles(1, [
        buildFile('U1.xml', 'text/xml', xml),
        buildFile('U1.vomd', 'application/octet-stream', JSON.stringify({ profiles: [], items: [{ uuid: 'old' }] })),
        buildFile('U1.vouc', 'application/octet-stream', JSON.stringify([{ body: 'Kommentar', itemUuids: ['old'] }])),
        buildFile('U1.vorn', 'application/octet-stream', JSON.stringify([{ tagId: 't', content: 'Notiz' }]))
      ]);

      expect(result.messages).toEqual([]);
      expect(unitCommentService.createComments).toHaveBeenCalledWith(
        [expect.objectContaining({ body: 'Kommentar', itemUuids: ['old'] })], 10, lookups
      );
      expect(unitRichNoteService.importNotes).toHaveBeenCalledWith([{ tagId: 't', content: 'Notiz' }], 10, lookups);
    });

    describe('from a zip', () => {
      // Windows reports a zip with this type, other systems with others (ZIP_MIME_TYPES).
      const zipFile = (buffer: Buffer): FileIo => ({
        originalname: 'export.zip',
        mimetype: 'application/x-zip-compressed',
        buffer,
        fieldname: 'files',
        encoding: '7bit',
        size: buffer.length
      });

      it('should import the XML and JSON units in it, with the files they refer to', async () => {
        (unitService.createForImport as jest.Mock).mockImplementation(async (_, unit) => (unit.key === 'U1' ? 10 : 11));
        (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
        const zip = new AdmZip();
        zip.addFile('U1.xml', Buffer.from(
          '<Unit><Metadata><Id>U1</Id></Metadata><DefinitionRef player="p">U1.voud</DefinitionRef></Unit>'
        ));
        zip.addFile('U1.voud', Buffer.from('{"definition":1}'));
        zip.addFile('U2.json', Buffer.from(jsonIndex('U2')));

        const result = await service.uploadFiles(1, [zipFile(zip.toBuffer())]);

        expect(result.messages).toEqual([]);
        expect((unitService.createForImport as jest.Mock).mock.calls.map(([, unit]) => unit.key).sort())
          .toEqual(['U1', 'U2']);
        expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(
          10, expect.objectContaining({ definition: '{"definition":1}' }), undefined
        );
      });

      // #2358: the Finder of a Mac packs folders, `__MACOSX/` and `.DS_Store`, and each stood in the report
      it('should pass over what a Mac packs beside the files, and the folders', async () => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(10);
        const zip = new AdmZip();
        zip.addFile('Export/', Buffer.alloc(0));
        zip.addFile('Export/U1.xml', Buffer.from(xmlUnit('U1')));
        zip.addFile('Export/.DS_Store', Buffer.from('finder'));
        zip.addFile('__MACOSX/Export/._U1.xml', Buffer.from('attributes'));
        // beside the file, after a FAT stick
        zip.addFile('Export/._U1.xml', Buffer.from('attributes'));

        const result = await service.uploadFiles(1, [zipFile(zip.toBuffer())]);

        expect(result.messages).toEqual([]);
        expect(unitService.createForImport).toHaveBeenCalledTimes(1);
      });

      // #2358: every entry starting with `._` was taken for the attributes of a Mac, the files of a unit as well
      it('should import a unit whose key starts with "._" with no file beside it of the name without', async () => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(10);
        const zip = new AdmZip();
        zip.addFile('._U1.xml', Buffer.from(xmlUnit('._U1')));

        const result = await service.uploadFiles(1, [zipFile(zip.toBuffer())]);

        expect(result.messages).toEqual([]);
        expect(unitService.createForImport).toHaveBeenCalledWith(1, { key: '._U1', name: 'L' }, [7]);
      });

      // An export lays the resource packages its units name beside them (#1602).
      describe('with a resource package beside a unit that names it', () => {
        const exportWithPackage = (packageFile: string, named = 'GeoGebra.itcr.zip', unitFile = 'U1.xml') => {
          const zip = new AdmZip();
          zip.addFile(unitFile, Buffer.from(
            '<Unit><Metadata><Id>U1</Id></Metadata><Definition player="p">{}</Definition>' +
            `<Dependencies><File for="player">${named}</File></Dependencies></Unit>`
          ));
          zip.addFile(packageFile, Buffer.from('package'));
          return zipFile(zip.toBuffer());
        };

        beforeEach(() => {
          (unitService.createForImport as jest.Mock).mockResolvedValue(10);
          (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
        });

        it('should take the package as part of the unit when the studio has it, and install nothing', async () => {
          resourcePackageService.isServed.mockResolvedValue(true);

          const result = await service.uploadFiles(1, [exportWithPackage('GeoGebra.itcr.zip')]);

          expect(result.messages).toEqual([]);
          // whether it is served depends on the target workspace's group (#1358)
          expect(resourcePackageService.isServed).toHaveBeenCalledWith('GeoGebra.itcr.zip', 1);
          expect(resourcePackageService.create).not.toHaveBeenCalled();
          expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(10, expect.objectContaining({
            dependenciesToPlay: [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }]
          }), undefined);
        });

        it('should say when the studio does not have the package, whatever its case', async () => {
          resourcePackageService.isServed.mockResolvedValue(false);

          const result = await service.uploadFiles(1, [exportWithPackage('geogebra.ITCR.zip')]);

          expect(result.messages).toEqual([{
            objectKey: 'export.zip/geogebra.ITCR.zip',
            messageKey: 'unit-upload.api-warning.resource-package-not-installed'
          }]);
        });

        // #2360: the export lays the files of a key with "/" into a folder, and the package once at the top
        it('should take the package above the folder of the unit file as part of the unit', async () => {
          resourcePackageService.isServed.mockResolvedValue(true);

          const result = await service.uploadFiles(1, [exportWithPackage('GeoGebra.itcr.zip', undefined, 'A/16.xml')]);

          expect(result.messages).toEqual([]);
          expect(resourcePackageService.isServed).toHaveBeenCalledWith('GeoGebra.itcr.zip', 1);
        });

        it('should still report a package no unit names as ignored', async () => {
          const result = await service.uploadFiles(1, [exportWithPackage('Other.itcr.zip')]);

          expect(result.messages).toEqual([{
            objectKey: 'export.zip/Other.itcr.zip', messageKey: 'unit-upload.api-warning.ignore-file'
          }]);
        });
      });

      // #2299: unpacking a large zip took seconds in which the API answered no one, and so did reading what it held
      it('should let the API answer others between two entries, while unpacking and while reading them', async () => {
        const keys = ['U1', 'U2', 'U3'];
        const zip = new AdmZip();
        keys.forEach(key => zip.addFile(`${key}.xml`, Buffer.from(xmlUnit(key))));
        let uploading = true;
        let turns = 0;
        let turnsBeforeImport = -1;
        const otherRequest = () => { turns += 1; if (uploading) setImmediate(otherRequest); };
        (unitService.createForImport as jest.Mock).mockImplementation(async () => {
          if (turnsBeforeImport < 0) turnsBeforeImport = turns;
          return 0;
        });

        setImmediate(otherRequest);
        await service.uploadFiles(1, [zipFile(zip.toBuffer())]);
        uploading = false;

        // one turn per entry while unpacking and one per entry while reading: with only one of the two, half of them
        expect(turnsBeforeImport).toBeGreaterThanOrEqual(2 * keys.length);
      });

      // #2357: it ended the zip, the entries after it were left out, and the report named only the zip
      it('should name a damaged entry and unpack the others', async () => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(10);
        const zip = new AdmZip();
        zip.addFile('U1.xml', Buffer.from(xmlUnit('U1')));
        zip.addFile('U2.xml', Buffer.from(xmlUnit('U2')));
        const packed = zip.toBuffer();
        // the data of the first entry, right after its name
        const data = packed.indexOf('U1.xml') + 'U1.xml'.length;
        packed.fill(0xff, data + 2, data + 10);

        const result = await service.uploadFiles(1, [zipFile(packed)]);

        expect(result.messages).toEqual([
          { objectKey: 'export.zip/U1.xml', messageKey: 'unit-upload.api-warning.zip-entry' }
        ]);
        expect(unitService.createForImport).toHaveBeenCalledTimes(1);
        expect(unitService.createForImport).toHaveBeenCalledWith(1, { key: 'U2', name: 'L' }, [7]);
      });

      // #2357: and as missing besides, though the upload has it
      it('should name a damaged entry a unit refers to only as damaged', async () => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(10);
        (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
        const zip = new AdmZip();
        // first, so that its name is the first in the zip
        zip.addFile('U1.vocs', Buffer.from(JSON.stringify({ variableCodings: [] })));
        zip.addFile('U1.xml', Buffer.from(
          '<Unit><Metadata><Id>U1</Id></Metadata><CodingSchemeRef schemer="s@1">U1.vocs</CodingSchemeRef></Unit>'
        ));
        const packed = zip.toBuffer();
        const data = packed.indexOf('U1.vocs') + 'U1.vocs'.length;
        packed.fill(0xff, data + 2, data + 10);

        const result = await service.uploadFiles(1, [zipFile(packed)]);

        expect(result.messages).toEqual([
          { objectKey: 'export.zip/U1.vocs', messageKey: 'unit-upload.api-warning.zip-entry' }
        ]);
        expect(unitService.createForImport).toHaveBeenCalledWith(1, { key: 'U1', name: '' }, [7]);
      });

      it('should report a zip that cannot be read', async () => {
        const result = await service.uploadFiles(1, [zipFile(Buffer.from('no zip'))]);

        expect(result.messages).toEqual([{ objectKey: 'export.zip', messageKey: 'unit-upload.api-error.zip' }]);
        expect(unitService.createForImport).not.toHaveBeenCalled();
      });
    });

    it('should prefer JSON over XML for the same unit key', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('unit01.xml', 'text/xml', xmlUnit('UNIT01')),
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01'))
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitService.createForImport).toHaveBeenCalledTimes(1);
    });

    // #2335: the second was passed over as an XML file of a JSON unit is, without a word in the report
    it('should import the first of two XML files with the same key and report the second', async () => {
      // the workspace has the key once the first is created, and only then
      let created = false;
      (unitService.createForImport as jest.Mock).mockImplementation(async () => {
        if (created) return 0;
        await new Promise(resolve => { setImmediate(resolve); });
        created = true;
        return 10;
      });
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('first.xml', 'text/xml', xmlUnit('UNIT01')),
        buildFile('second.xml', 'text/xml', xmlUnit('UNIT01'))
      ]);

      expect(result.messages).toEqual([{ objectKey: 'second.xml', messageKey: 'unit-patch.duplicate-unit-id' }]);
      expect(unitService.storeImportedProperties).toHaveBeenCalledTimes(1);
    });

    // #2335: the key stayed claimed by the first, and the second was reported as there already
    it('should import the second of two XML files with the same key when creating the first fails', async () => {
      (unitService.createForImport as jest.Mock)
        .mockRejectedValueOnce(new Error('lost'))
        .mockResolvedValueOnce(11);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('first.xml', 'text/xml', xmlUnit('UNIT01')),
        buildFile('second.xml', 'text/xml', xmlUnit('UNIT01'))
      ]);

      expect(result.messages).toEqual([{ objectKey: 'first.xml', messageKey: 'unit-patch.save-error' }]);
      expect(unitService.storeImportedProperties).toHaveBeenCalledWith(11, expect.anything());
    });

    // An export with test takers carries the Testcenter's booklet and test-taker files. Imported
    // back, the booklet became an empty unit and the test-taker file raised a warning (#1710).
    it('should pass over the booklet and test-taker files of an export', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('export.zip/UNIT01.xml', 'text/xml', xmlUnit('UNIT01')),
        buildFile(
          'export.zip/booklet1.xml',
          'text/xml',
          '<Booklet><Metadata><Id>booklet1</Id><Label/></Metadata><Units><Unit id="UNIT01"/></Units></Booklet>'
        ),
        buildFile(
          'export.zip/booklet1_testtaker.xml',
          'text/xml',
          '<Testtakers><Metadata/><Group id="booklet1_group"/></Testtakers>'
        )
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitService.createForImport).toHaveBeenCalledTimes(1);
      expect(unitService.createForImport).toHaveBeenCalledWith(1, { key: 'UNIT01', name: 'L' }, [7]);
    });

    // A definition without a file of its own was dropped together with its variables (#1839).
    describe('with an inline definition', () => {
      beforeEach(() => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(10);
        (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);
      });

      it('should store the definition and the variables of an XML unit', async () => {
        const result = await service.uploadFiles(1, [
          buildFile('unit01.xml', 'text/xml', '<Unit><Metadata><Id>UNIT01</Id><Label>L</Label></Metadata>' +
            '<Definition player="p@1.0">{"content":1}</Definition>' +
            '<BaseVariables><Variable id="v1" type="string" format="" nullable="false" multiple="false"/>' +
            '</BaseVariables></Unit>')
        ]);

        expect(result.messages).toHaveLength(0);
        expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(
          10,
          expect.objectContaining({
            definition: '{"content":1}',
            variables: [expect.objectContaining({ id: 'v1', type: 'string' })]
          }),
          undefined
        );
      });

      it('should store the definition of a JSON unit', async () => {
        const result = await service.uploadFiles(1, [
          buildFile('unit01.json', 'application/json', JSON.stringify({
            id: 'UNIT01',
            userInterface: { player: 'p@1.0', definition: '{"content":1}', isDefinitionInline: true }
          }))
        ]);

        expect(result.messages).toHaveLength(0);
        expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(
          10,
          expect.objectContaining({ definition: '{"content":1}' }),
          undefined
        );
      });

      it('should not store an empty definition without a date', async () => {
        await service.uploadFiles(1, [
          buildFile('unit01.xml', 'text/xml', '<Unit><Metadata><Id>UNIT01</Id><Label>L</Label></Metadata>' +
            '<Definition player="p@1.0"/></Unit>')
        ]);

        expect(unitDefinitionService.storeImportedDefinition).not.toHaveBeenCalled();
      });
    });

    // A file may name the date of a definition or scheme it does not bring. Set with the properties, it
    // stood beside "no coding scheme" in the unit and went out with every export (#2261).
    describe('the dates of definition and scheme (#2261)', () => {
      const propertiesOf = (call: number) => (unitService.storeImportedProperties as jest.Mock).mock.calls[call][1];

      beforeEach(() => {
        (unitService.createForImport as jest.Mock).mockResolvedValueOnce(10).mockResolvedValueOnce(11);
        (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
        (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);
      });

      it('should take no date for a definition or scheme the file does not bring', async () => {
        await service.uploadFiles(1, [
          buildFile('unit01.xml', 'text/xml', '<Unit><Metadata><Id>UNIT01</Id><Label>L</Label></Metadata>' +
            '<Definition player="p@1.0" lastChange="2024-01-22T11:50:50.210Z"/>' +
            '<CodingSchemeRef schemer="s@2.8" lastChange="2024-01-22T11:50:50.210Z"/></Unit>'),
          buildFile('unit02.json', 'application/json', jsonIndex('UNIT02', {
            userInterface: { player: 'p@1.0', modifiedAt: '2024-01-22T11:50:50.210Z' },
            codingScheme: { id: 'missing.vocs.json', modifiedAt: '2024-01-22T11:50:50.210Z' }
          }))
        ]);

        [0, 1].forEach(call => {
          expect(propertiesOf(call)).not.toHaveProperty('lastChangedDefinition');
          expect(propertiesOf(call)).not.toHaveProperty('lastChangedScheme');
        });
        expect(unitDefinitionService.storeImportedDefinition).not.toHaveBeenCalled();
        expect(unitDefinitionService.storeImportedScheme).not.toHaveBeenCalled();
      });

      it('should store the dates of a definition and scheme the file brings with them', async () => {
        const scheme = JSON.stringify({ variableCodings: [] });
        await service.uploadFiles(1, [
          buildFile('unit01.xml', 'text/xml', '<Unit><Metadata><Id>UNIT01</Id><Label>L</Label></Metadata>' +
            '<DefinitionRef player="p@1.0" lastChange="2025-12-19T19:13:44.574Z">unit01.voud</DefinitionRef>' +
            '<CodingSchemeRef schemer="s@2.8" lastChange="2024-01-22T11:50:05.750Z">unit01.vocs</CodingSchemeRef>' +
            '</Unit>'),
          buildFile('unit01.voud', 'application/octet-stream', '{"content":1}'),
          buildFile('unit01.vocs', 'application/octet-stream', scheme)
        ]);

        expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(
          10,
          expect.objectContaining({ definition: '{"content":1}' }),
          new Date('2025-12-19T19:13:44.574Z')
        );
        expect(unitDefinitionService.storeImportedScheme).toHaveBeenCalledWith(
          10,
          expect.objectContaining({ scheme }),
          new Date('2024-01-22T11:50:05.750Z')
        );
      });
    });

    it('should still warn about an XML file that is neither a unit nor a Testcenter file', async () => {
      const result = await service.uploadFiles(1, [
        buildFile('other.xml', 'text/xml', '<Something><Metadata><Id>X</Id></Metadata></Something>')
      ]);

      expect(unitService.createForImport).not.toHaveBeenCalled();
      expect(result.messages).toEqual([{
        objectKey: 'other.xml',
        messageKey: 'unit-upload.api-warning.xml-parse'
      }]);
    });

    it('should report unreferenced JSON that is not a valid unit index as ignored', async () => {
      const result = await service.uploadFiles(1, [
        buildFile('broken.json', 'application/json', JSON.stringify({ notId: 'something' }))
      ]);

      expect(result.messages).toHaveLength(1);
      expect(result.messages[0].messageKey).toBe('unit-upload.api-warning.ignore-file');
    });

    it('should report a companion JSON file no unit names as ignored, without reading it', async () => {
      const result = await service.uploadFiles(1, [
        buildFile('unit01.vocs.json', 'application/json', JSON.stringify({ something: 'else' }))
      ]);

      expect(result.messages).toEqual([
        { objectKey: 'unit01.vocs.json', messageKey: 'unit-upload.api-warning.ignore-file' }
      ]);
    });

    // #2358: the unit comes from its JSON index, and the files its XML file names stood in the report as ignored
    it('should take the files of a unit exported in both formats as read', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);

      const result = await service.uploadFiles(1, [
        buildFile('U1.json', 'application/json', jsonIndex('U1')),
        buildFile('U1.xml', 'text/xml', '<Unit><Metadata><Id>U1</Id></Metadata>' +
          '<CodingSchemeRef>U1.vocs</CodingSchemeRef></Unit>'),
        buildFile('U1.vocs', 'application/octet-stream', '{"variableCodings":[]}')
      ]);

      expect(result.messages).toEqual([]);
      expect(unitService.createForImport).toHaveBeenCalledTimes(1);
    });

    it('should import companion files with arbitrary names when the index references them', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitDefinitionService.storeImportedScheme as jest.Mock).mockResolvedValue(undefined);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const schemeContent = JSON.stringify({ variableCodings: [] });
      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          codingScheme: { id: 'scheme.json', type: 'iqb-coding-scheme' }
        })),
        buildFile('scheme.json', 'application/json', schemeContent)
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitDefinitionService.storeImportedScheme).toHaveBeenCalledWith(
        10,
        expect.objectContaining({ scheme: schemeContent }),
        undefined
      );
    });

    // The scheme endpoint refuses such a scheme, and its exception failed the whole upload (#1986).
    it('should report a scheme without a list of codings and import the rest of the unit', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitDefinitionService.storeImportedScheme as jest.Mock)
        .mockRejectedValue(new BadRequestException('The coding scheme has no list of variable codings'));

      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          userInterface: { player: 'p', definition: 'unit01.voud' },
          codingScheme: { id: 'unit01.vocs.json' }
        })),
        buildFile('unit01.voud', 'application/octet-stream', '{"type":"aspect-unit-definition"}'),
        buildFile('unit01.vocs.json', 'application/json', '{"version":"3.0"}')
      ]);

      expect(result.messages).toEqual([
        { objectKey: 'unit01.vocs.json', messageKey: 'unit-upload.api-warning.coding-scheme' }
      ]);
      expect(unitDefinitionService.storeImportedScheme).not.toHaveBeenCalled();
      expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalled();
    });

    // The JSON format names no schemer, and an XML file may leave it out: such a unit gets the default of
    // the workspace, as one created in the studio does, instead of none (#2058).
    describe('the schemer', () => {
      const xmlWithScheme = (attributes: string) => '<Unit><Metadata><Id>U1</Id><Label>L</Label></Metadata>' +
        `<CodingSchemeRef ${attributes}>U1.vocs</CodingSchemeRef></Unit>`;
      const importedSchemer = () => (unitService.storeImportedProperties as jest.Mock).mock.calls[0][1].schemer;
      const givenDefault = (defaultSchemer?: string) => (workspaceRepository.findOne as jest.Mock)
        .mockResolvedValue({ settings: { defaultSchemer } } as Workspace);

      beforeEach(() => {
        (unitService.createForImport as jest.Mock).mockResolvedValue(10);
        (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      });

      it.each([
        ['a JSON unit', buildFile('U1.json', 'application/json', jsonIndex('U1'))],
        ['an XML unit with an empty schemer', buildFile('U1.xml', 'text/xml', xmlWithScheme('schemer=""'))],
        ['an XML unit without one', buildFile('U1.xml', 'text/xml', xmlWithScheme('schemeType="iqb@3.0"'))]
      ])('should give %s the default schemer of the workspace', async (_, file) => {
        givenDefault('iqb-schemer@2.9');

        await service.uploadFiles(1, [file]);

        expect(importedSchemer()).toBe('iqb-schemer@2.9');
      });

      it('should keep the schemer an XML unit names', async () => {
        givenDefault('iqb-schemer@2.9');

        const file = buildFile('U1.xml', 'text/xml', xmlWithScheme('schemer="iqb-schemer@1.5"'));

        await service.uploadFiles(1, [file]);

        expect(importedSchemer()).toBe('iqb-schemer@1.5');
      });

      it('should leave the schemer empty in a workspace without a default', async () => {
        givenDefault(undefined);

        await service.uploadFiles(1, [buildFile('U1.json', 'application/json', jsonIndex('U1'))]);

        expect(importedSchemer()).toBeFalsy();
      });
    });

    it('should warn when definition file referenced in index is missing from upload', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile(
          'unit01.json',
          'application/json',
          jsonIndex('UNIT01', { userInterface: { player: 'p', definition: 'unit01.voud' } })
        )
      ]);

      expect(result.messages.some(m => m.messageKey === 'unit-upload.api-warning.missing-file')).toBe(true);
    });

    it('should load baseVariables from vova.json before importing definition', async () => {
      const baseVariables = [{
        id: 'VAR1',
        type: 'string',
        format: 'text',
        nullable: false,
        multiple: false
      }];
      const vovaContent = JSON.stringify({ baseVariables, derivedVariables: [] });

      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitDefinitionService.storeImportedDefinition as jest.Mock).mockResolvedValue(undefined);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          userInterface: { player: 'p', definition: 'unit01.voud' },
          variables: { id: 'unit01.vova.json', type: 'unit-variables' }
        })),
        buildFile('unit01.voud', 'application/octet-stream', '<definition/>'),
        buildFile('unit01.vova.json', 'application/json', vovaContent)
      ]);

      expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(
        10,
        expect.objectContaining({ variables: baseVariables }),
        undefined
      );
    });

    // JSON exports of units the XML import had given the text "false" carry it on (#1987).
    it('should store a valuesComplete from vova.json given as text as a boolean', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);

      await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          userInterface: { player: 'p', definition: 'unit01.voud' },
          variables: { id: 'unit01.vova.json', type: 'unit-variables' }
        })),
        buildFile('unit01.voud', 'application/octet-stream', '<definition/>'),
        buildFile('unit01.vova.json', 'application/json', '{"baseVariables":[{"id":"V1","valuesComplete":"false"}]}')
      ]);

      expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(
        10,
        expect.objectContaining({ variables: [{ id: 'V1', valuesComplete: false }] }),
        undefined
      );
    });

    it('should hand the definition type of the index on with the definition (#1368)', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitDefinitionService.storeImportedDefinition as jest.Mock).mockResolvedValue(undefined);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          userInterface: { player: 'p', definition: 'unit01.voud', type: 'aspect-unit-definition@4.12.0' }
        })),
        buildFile('unit01.voud', 'application/octet-stream', '<definition/>')
      ]);

      expect(unitDefinitionService.storeImportedDefinition).toHaveBeenCalledWith(
        10,
        expect.objectContaining({
          definition: '<definition/>',
          definitionType: 'aspect-unit-definition@4.12.0'
        }),
        undefined
      );
    });

    it('should import vomd (unit-metadata@0.1) and voit (unit-items@0.2) files', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const vomdContent = JSON.stringify({
        changedAt: '2026-05-01T08:00:00.000Z',
        metadata: [{
          profileId: 'https://example.org/unit-profile.json',
          entries: [{
            id: 'a1',
            label: [{ lang: 'de', value: 'Für SPF geeignet' }],
            value: { raw: 'false', asText: [{ lang: 'de', value: 'nein' }] }
          }]
        }]
      });
      const voitContent = JSON.stringify([{
        uuid: 'item-uuid-1',
        id: 'ITEM1',
        order: 0,
        sourceVariableId: 'VAR1',
        sourceVariableUuid: 'var-uuid-1'
      }]);

      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          metadata: { id: 'unit01.vomd.json', type: 'unit-metadata@0.1' },
          items: { id: 'unit01.voit.json', type: 'unit-items@0.2' }
        })),
        buildFile('unit01.vomd.json', 'application/json', vomdContent),
        buildFile('unit01.voit.json', 'application/json', voitContent)
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitMetadataService.copyItemsWithMetadata).toHaveBeenCalledWith(10, {
        profiles: [{
          profileId: 'https://example.org/unit-profile.json',
          order: -1,
          entries: [{
            id: 'a1',
            label: [{ lang: 'de', value: 'Für SPF geeignet' }],
            value: 'false',
            valueAsText: [{ lang: 'de', value: 'nein' }]
          }]
        }],
        items: [{
          uuid: 'item-uuid-1',
          id: 'ITEM1',
          description: undefined,
          order: 0,
          variableId: 'VAR1',
          variableReadOnlyId: 'var-uuid-1',
          createdAt: undefined,
          changedAt: undefined,
          profiles: []
        }]
      });
    });

    it('should still import a legacy raw vomd blob with embedded items', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const legacyVomd = JSON.stringify({
        profiles: [{ profileId: 'p1', isCurrent: true, entries: [] }],
        items: [{ id: 'ITEM1', variableId: 'VAR1', profiles: [] }]
      });

      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          metadata: { id: 'unit01.vomd.json', type: 'metadata-values' }
        })),
        buildFile('unit01.vomd.json', 'application/json', legacyVomd)
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitMetadataService.copyItemsWithMetadata).toHaveBeenCalledWith(10, {
        profiles: [{ profileId: 'p1', order: -1, entries: [] }],
        items: [{ id: 'ITEM1', variableId: 'VAR1', profiles: [] }]
      });
    });

    // #2483: units downloaded before it hold the vocabulary fields nothing was chosen in as entries with []
    it('should leave out the vocabulary fields nothing was chosen in, of the unit and of its items', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);
      const phones = {
        id: 'iqb_phones',
        value: [{ id: 'https://w3id.org/iqb/v24/kh/b6h', label: [{ lang: 'de', value: 'optional' }], annotation: [] }]
      };
      const legacyVomd = JSON.stringify({
        profiles: [{ profileId: 'p1', isCurrent: true, entries: [{ id: 'iqb_school_type', value: [] }, phones] }],
        items: [{ id: 'ITEM1', profiles: [{ profileId: 'p2', entries: [{ id: 'topic', value: [] }] }] }]
      });

      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          metadata: { id: 'unit01.vomd.json', type: 'metadata-values' }
        })),
        buildFile('unit01.vomd.json', 'application/json', legacyVomd)
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitMetadataService.copyItemsWithMetadata).toHaveBeenCalledWith(10, {
        profiles: [{ profileId: 'p1', order: -1, entries: [phones] }],
        items: [{ id: 'ITEM1', profiles: [{ profileId: 'p2', order: -1, entries: [] }] }]
      });
    });

    it('should adopt the unit uuid from the index when present', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', { uuid: 'imported-unit-uuid' }))
      ]);

      expect(unitService.adoptUuidIfFree).toHaveBeenCalledWith(10, 'imported-unit-uuid');
    });

    it('should not try to adopt a uuid when the index has none', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01'))
      ]);

      expect(unitService.adoptUuidIfFree).not.toHaveBeenCalled();
    });

    it('should warn and continue when a companion JSON file is broken', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          metadata: { id: 'unit01.vomd.json', type: 'unit-metadata@0.1' },
          items: { id: 'unit01.voit.json', type: 'unit-items@0.2' }
        })),
        buildFile('unit01.vomd.json', 'application/json', '{ "metadata": broken !!!'),
        buildFile('unit01.voit.json', 'application/json', '[{ "id": "X", broken !!!')
      ]);

      const parseWarnings = result.messages
        .filter(m => m.messageKey === 'unit-upload.api-warning.file-unreadable')
        .map(m => m.objectKey);
      expect(parseWarnings).toEqual(expect.arrayContaining(['unit01.vomd.json', 'unit01.voit.json']));
      expect(unitService.createForImport).toHaveBeenCalledTimes(1);
      expect(unitMetadataService.copyItemsWithMetadata).not.toHaveBeenCalled();
    });

    it('should import remaining blocks when only one companion file is broken', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const voitContent = JSON.stringify([{ id: 'ITEM1', sourceVariableId: 'VAR1' }]);
      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          metadata: { id: 'unit01.vomd.json', type: 'unit-metadata@0.1' },
          items: { id: 'unit01.voit.json', type: 'unit-items@0.2' }
        })),
        buildFile('unit01.vomd.json', 'application/json', '{ broken'),
        buildFile('unit01.voit.json', 'application/json', voitContent)
      ]);

      expect(result.messages.map(m => m.objectKey)).toEqual(['unit01.vomd.json']);
      expect(unitMetadataService.copyItemsWithMetadata).toHaveBeenCalledWith(10, expect.objectContaining({
        items: [expect.objectContaining({ id: 'ITEM1', variableId: 'VAR1' })]
      }));
    });

    it('should clear legacy items when the items file is legitimately empty', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const legacyBlob = JSON.stringify({ profiles: [], items: [{ id: 'OLD' }] });
      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          metadata: { id: 'unit01.vomd.json', type: 'metadata-values' },
          items: { id: 'unit01.voit.json', type: 'unit-items@0.2' }
        })),
        buildFile('unit01.vomd.json', 'application/json', legacyBlob),
        buildFile('unit01.voit.json', 'application/json', '[]')
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitMetadataService.copyItemsWithMetadata).toHaveBeenCalledWith(10, expect.objectContaining({
        items: []
      }));
    });

    it('should silently accept an export report file without creating units or warnings', async () => {
      const result = await service.uploadFiles(1, [
        buildFile('_export-report.json', 'application/json', JSON.stringify({
          messages: [{ unitKey: 'U1', messageKey: 'dropped-content.metadata-not-exported' }]
        }))
      ]);

      expect(result.messages).toHaveLength(0);
      expect(unitService.createForImport).not.toHaveBeenCalled();
    });

    it('should warn when the items file referenced in the index is missing from the upload', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          items: { id: 'unit01.voit.json', type: 'unit-items@0.2' }
        }))
      ]);

      expect(result.messages).toEqual([{
        objectKey: 'unit01.voit.json',
        messageKey: 'unit-upload.api-warning.missing-file'
      }]);
    });

    it('does not warn when imported vocabulary entries carry an annotation (it is now persisted)', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (unitMetadataService.copyItemsWithMetadata as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const vomdContent = JSON.stringify({
        metadata: [{
          profileId: 'https://example.org/unit-profile.json',
          entries: [{
            id: 'a1',
            value: [{
              id: 'https://w3id.org/iqb/vocab/p2',
              label: [{ lang: 'de', value: 'Anwenden' }],
              annotation: [{ lang: 'de', value: '1.2' }]
            }]
          }]
        }]
      });
      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          metadata: { id: 'unit01.vomd.json', type: 'unit-metadata@0.1' }
        })),
        buildFile('unit01.vomd.json', 'application/json', vomdContent)
      ]);

      expect(result.messages.some(
        message => message.messageKey === 'unit-upload.api-warning.annotation-dropped'
      )).toBe(false);
    });

    it('should warn when coding scheme file referenced in index is missing from upload', async () => {
      (unitService.createForImport as jest.Mock).mockResolvedValue(10);
      (unitService.storeImportedProperties as jest.Mock).mockResolvedValue([]);
      (workspaceRepository.findOne as jest.Mock).mockResolvedValue({ settings: {} } as Workspace);

      const result = await service.uploadFiles(1, [
        buildFile('unit01.json', 'application/json', jsonIndex('UNIT01', {
          codingScheme: { id: 'unit01.vocs.json', type: 'iqb-coding-scheme' }
        }))
      ]);

      expect(result.messages.some(m => m.messageKey === 'unit-upload.api-warning.missing-file')).toBe(true);
    });
  });
});
