import { createMock } from '@golevelup/ts-jest';
import { UnitImportJsonData } from './unit-import-json-data.class';
import { FileIo } from '../interfaces/file-io.interface';

describe('UnitImportJsonData', () => {
  const buildIndex = (overrides: object = {}) => JSON.stringify({
    id: 'UNIT01',
    uuid: 'some-uuid',
    modifiedAt: '2023-01-01T12:00:00Z',
    label: 'Unit Label',
    description: 'Unit Description',
    userInterface: {
      player: 'iqb-player-aspect@2.0',
      editor: 'iqb-editor-aspect@2.0',
      definition: 'UNIT01.voud',
      isDefinitionInline: false,
      modifiedAt: '2023-01-02T10:00:00Z'
    },
    codingScheme: { id: 'UNIT01.vocs.json', type: 'iqb-coding-scheme', modifiedAt: '2023-01-03T08:00:00Z' },
    comments: { id: 'UNIT01.voco.json', type: 'iqb-unit-comments' },
    richNotes: { id: 'UNIT01.vorn.json', type: 'iqb-unit-rich-notes' },
    metadata: { id: 'UNIT01.vomd.json', type: 'metadata-values' },
    variables: { id: 'UNIT01.vova.json', type: 'unit-variables' },
    ...overrides
  });

  const fileIoMock = createMock<FileIo>({
    originalname: 'folder/UNIT01.json',
    buffer: Buffer.from(buildIndex())
  });

  it('should parse key, name and description from JSON index', () => {
    const data = new UnitImportJsonData(fileIoMock);

    expect(data.key).toBe('UNIT01');
    expect(data.name).toBe('Unit Label');
    expect(data.description).toBe('Unit Description');
  });

  it('should parse player and editor from userInterface', () => {
    const data = new UnitImportJsonData(fileIoMock);

    expect(data.player).toBe('iqb-player-aspect@2.0');
    expect(data.editor).toBe('iqb-editor-aspect@2.0');
  });

  it('should read the definition type from userInterface (#1368)', () => {
    const data = new UnitImportJsonData(createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex({
        userInterface: { player: 'iqb-player-aspect@3.0', type: 'aspect-unit-definition@4.12.0' }
      }))
    }));

    expect(data.definitionType).toBe('aspect-unit-definition@4.12.0');
  });

  it('should leave the definition type empty when userInterface has none', () => {
    expect(new UnitImportJsonData(fileIoMock).definitionType).toBe('');
  });

  it('should read the dependency lists from userInterface (#1602)', () => {
    const data = new UnitImportJsonData(createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex({
        userInterface: {
          player: 'iqb-player-aspect@3.0',
          playerDependencies: [{ fileName: 'GeoGebra.itcr.zip', unpackBeforeProviding: true }, 'CALC'],
          editorDependencies: [{ fileName: 'GeoGebra.itcr.zip', unpackBeforeProviding: true }]
        }
      }))
    }));

    expect(data.dependenciesToPlay).toEqual([
      { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }, { id: 'CALC', type: 'WIDGET' }
    ]);
    expect(data.dependenciesToEdit).toEqual([{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }]);
  });

  // With `isDefinitionInline` the index carries the definition itself, not a file name (#1839).
  it('should take an inline definition as the definition, not as a file name', () => {
    const data = new UnitImportJsonData(createMock<FileIo>({
      originalname: 'folder/UNIT01.json',
      buffer: Buffer.from(buildIndex({
        userInterface: { player: 'iqb-player-aspect@3.0', definition: '{"content":1}', isDefinitionInline: true }
      }))
    }));

    expect(data.definition).toBe('{"content":1}');
    expect(data.definitionFileName).toBe('');
  });

  it('should leave the definition empty when it is a file reference', () => {
    expect(new UnitImportJsonData(fileIoMock).definition).toBe('');
  });

  it('should resolve file references with folder prefix', () => {
    const data = new UnitImportJsonData(fileIoMock);

    expect(data.definitionFileName).toBe('folder/UNIT01.voud');
    expect(data.codingSchemeFileName).toBe('folder/UNIT01.vocs.json');
    expect(data.commentsFileName).toBe('folder/UNIT01.voco.json');
    expect(data.richNotesFileName).toBe('folder/UNIT01.vorn.json');
    expect(data.metadataFileName).toBe('folder/UNIT01.vomd.json');
    expect(data.variablesFileName).toBe('folder/UNIT01.vova.json');
  });

  it('should resolve file references without folder prefix for root-level files', () => {
    const rootFile = createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex())
    });
    const data = new UnitImportJsonData(rootFile);

    expect(data.definitionFileName).toBe('UNIT01.voud');
    expect(data.codingSchemeFileName).toBe('UNIT01.vocs.json');
  });

  it('should parse modifiedAt dates', () => {
    const data = new UnitImportJsonData(fileIoMock);

    expect(data.lastChangedMetadata).toEqual(new Date('2023-01-01T12:00:00Z'));
    expect(data.lastChangedDefinition).toEqual(new Date('2023-01-02T10:00:00Z'));
    expect(data.lastChangedScheme).toEqual(new Date('2023-01-03T08:00:00Z'));
  });

  it('should set empty string file references when optional blocks are absent', () => {
    const minimal = createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex({
        codingScheme: undefined,
        comments: undefined,
        richNotes: undefined,
        metadata: undefined,
        variables: undefined
      }))
    });
    const data = new UnitImportJsonData(minimal);

    expect(data.codingSchemeFileName).toBe('');
    expect(data.commentsFileName).toBe('');
    expect(data.richNotesFileName).toBe('');
    expect(data.metadataFileName).toBe('');
    expect(data.variablesFileName).toBe('');
  });

  it('should throw error if id is missing', () => {
    const invalid = createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(JSON.stringify({ userInterface: { player: '' } }))
    });

    expect(() => new UnitImportJsonData(invalid)).toThrow('unit id missing');
  });

  // #2131: creating refuses a blank key, which would fail the whole upload
  it('should take a blank id for a missing one', () => {
    const blankId = createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex({ id: '   ' }))
    });

    expect(() => new UnitImportJsonData(blankId)).toThrow('unit id missing');
  });

  // #2357: the number failed the whole upload
  it('should take a number as id for a missing one', () => {
    const numberId = createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex({ id: 123 }))
    });

    expect(() => new UnitImportJsonData(numberId)).toThrow('unit id missing');
  });

  // #2357: the database refused an invalid date, and the error failed the whole upload
  it('should take a date it cannot read for none', () => {
    const data = new UnitImportJsonData(createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex({
        modifiedAt: '13.12.2025',
        userInterface: { player: 'p', modifiedAt: '' },
        codingScheme: { id: 'UNIT01.vocs.json', modifiedAt: 'gestern' }
      }))
    }));

    expect(data.lastChangedMetadata).toBeUndefined();
    expect(data.lastChangedDefinition).toBeUndefined();
    expect(data.lastChangedScheme).toBeUndefined();
  });

  // #2335: as the XML import takes it
  it('should take the id without the blanks and line breaks around it', () => {
    const paddedId = createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(buildIndex({ id: '\n R5 \n' }))
    });

    expect(new UnitImportJsonData(paddedId).key).toBe('R5');
  });

  it('should throw error if userInterface is missing', () => {
    const invalid = createMock<FileIo>({
      originalname: 'UNIT01.json',
      buffer: Buffer.from(JSON.stringify({ id: 'UNIT01' }))
    });

    expect(() => new UnitImportJsonData(invalid)).toThrow('userInterface missing');
  });

  it('should default transcript, schemer and schemeType to empty string', () => {
    const data = new UnitImportJsonData(fileIoMock);

    expect(data.transcript).toBe('');
    expect(data.schemer).toBe('');
    expect(data.schemeType).toBe('');
  });
});
