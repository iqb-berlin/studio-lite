import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConflictException, NotAcceptableException, StreamableFile } from '@nestjs/common';
import { Response } from 'express';
import { VeronaModulesService } from './verona-modules.service';
import VeronaModule from '../entities/verona-module.entity';

describe('VeronaModulesService', () => {
  let service: VeronaModulesService;

  const mockManager = {
    query: jest.fn(),
    findOne: jest.fn(),
    upsert: jest.fn()
  };

  const mockRepository = {
    find: jest.fn(),
    findOne: jest.fn(),
    delete: jest.fn(),
    manager: {
      transaction: jest.fn(work => work(mockManager))
    }
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VeronaModulesService,
        {
          provide: getRepositoryToken(VeronaModule),
          useValue: mockRepository
        }
      ]
    }).compile();

    service = module.get<VeronaModulesService>(VeronaModulesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getVeronaModule', () => {
    it('should return module file info if download false', async () => {
      const key = 'module-1';
      const file = {
        key, metadata: { name: 'm', id: 'm', version: '1' }, file: Buffer.from('content') as unknown as Uint8Array
      } as VeronaModule;
      mockRepository.findOne.mockResolvedValue(file);

      const result = await service.getVeronaModule(key, {} as Response, false);
      expect(result).toHaveProperty('fileName');
    });

    it('should return streamable file if download true', async () => {
      const key = 'module-1';
      const file = {
        key, metadata: { name: 'm', id: 'm', version: '1' }, file: Buffer.from('content') as unknown as Uint8Array
      } as VeronaModule;
      mockRepository.findOne.mockResolvedValue(file);
      const res = { set: jest.fn() } as unknown as Response;

      const result = await service.getVeronaModule(key, res, true);
      expect(result).toBeInstanceOf(StreamableFile);
      expect(res.set).toHaveBeenCalled();
    });
  });

  describe('findFileById', () => {
    it('should throw if not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);
      await expect(service.findFileById('key')).rejects.toThrow();
    });
  });

  describe('findAll', () => {
    it('should return modules', async () => {
      const modules = [{
        key: 'k', metadata: { type: 'editor', model: '', name: 'n' }, file_size: 1, file_datetime: new Date()
      }];
      mockRepository.find.mockResolvedValue(modules);

      const result = await service.findAll();
      expect(result).toHaveLength(1);
    });

    it('should order the modules by name and then by version (#1872)', async () => {
      // "Player" begins "Player Plus": joined with the key into one string, it came second
      mockRepository.find.mockResolvedValue([
        { key: 'plus@1.0', metadata: { type: 'player', name: 'Player Plus' } },
        { key: 'player@1.10', metadata: { type: 'player', name: 'Player' } },
        { key: 'aspect@2.0', metadata: { type: 'player', name: 'aspect' } },
        { key: 'player@1.9', metadata: { type: 'player', name: 'Player' } }
      ]);

      const result = await service.findAll();

      expect(result.map(module => module.key)).toEqual(['aspect@2.0', 'player@1.9', 'player@1.10', 'plus@1.0']);
    });

    it('should filter by type', async () => {
      const modules = [
        { key: 'e', metadata: { type: 'editor', name: 'e' } },
        { key: 'p', metadata: { type: 'player', name: 'p' } }
      ];
      mockRepository.find.mockResolvedValue(modules);

      const result = await service.findAll('editor');
      expect(result).toHaveLength(1);
      expect(result[0].key).toBe('e');
    });

    it('should match the query type case-insensitively (upper-case query, legacy metadata)', async () => {
      const modules = [
        { key: 'e', metadata: { type: 'editor', name: 'e' } },
        { key: 'p', metadata: { type: 'player', name: 'p' } }
      ];
      mockRepository.find.mockResolvedValue(modules);

      const result = await service.findAll('EDITOR');
      expect(result).toHaveLength(1);
      expect(result[0].key).toBe('e');
    });

    it('should match the query type case-insensitively (legacy query, upper-case metadata)', async () => {
      const modules = [
        { key: 'e', metadata: { type: 'EDITOR', name: 'e' } },
        { key: 'p', metadata: { type: 'PLAYER', name: 'p' } }
      ];
      mockRepository.find.mockResolvedValue(modules);

      const result = await service.findAll('editor');
      expect(result).toHaveLength(1);
      expect(result[0].key).toBe('e');
    });
  });

  describe('upload', () => {
    const buildModuleBuffer = (type: string, version = '1.0.3'): Buffer => {
      const jsonLd = JSON.stringify({
        type,
        model: 'm',
        id: 'mod',
        version,
        specVersion: '5.0',
        name: [{ lang: 'de', value: 'Name' }]
      });
      return Buffer.from(
        `<html><head><script type="application/ld+json">${jsonLd}</script></head></html>`
      );
    };
    const installed = (version?: string) => ({ key: 'mod@1.0', metadata: { version } } as VeronaModule);

    it('accepts an upper-case metadata type against a legacy lower-case allowedTypes filter', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(service.upload(buildModuleBuffer('EDITOR'), ['editor'])).resolves.toBeUndefined();
      expect(mockManager.upsert).toHaveBeenCalled();
    });

    it('should store a module under its key with its file', async () => {
      mockManager.findOne.mockResolvedValue(null);
      const file = buildModuleBuffer('EDITOR');

      await service.upload(file, ['EDITOR']);

      expect(mockManager.upsert).toHaveBeenCalledWith(
        VeronaModule,
        expect.objectContaining({
          key: 'mod@1.0',
          metadata: expect.objectContaining({ id: 'mod', version: '1.0.3' }),
          file,
          fileSize: file.length
        }),
        ['key']
      );
    });

    // Every patch version of a minor version shares the key; the highest of them stays (#2268).
    it.each([
      ['the same version', '1.0.3'],
      ['a lower version', '1.0.2'],
      ['a pre-release of it', '1.0.3-RC1'],
      ['a version that does not read as one', undefined]
    ])('should replace the installed module when that has %s', async (_, installedVersion) => {
      mockManager.findOne.mockResolvedValue(installed(installedVersion));

      await service.upload(buildModuleBuffer('EDITOR'), ['EDITOR']);

      expect(mockManager.upsert).toHaveBeenCalled();
    });

    it('should keep a higher installed version and name it in the answer (#2268)', async () => {
      mockManager.findOne.mockResolvedValue(installed('1.0.10'));

      const refusal = service.upload(buildModuleBuffer('EDITOR', '1.0.9'), ['EDITOR']);

      await expect(refusal).rejects.toThrow(ConflictException);
      await expect(refusal).rejects.toMatchObject({ response: { installedVersion: '1.0.10' } });
      expect(mockManager.upsert).not.toHaveBeenCalled();
    });

    // The upload page names the reason in the language of the interface (#2318)
    it('rejects a metadata type that is not in allowedTypes, and says why', async () => {
      const refusal = service.upload(buildModuleBuffer('EDITOR'), ['player']);

      await expect(refusal).rejects.toThrow(NotAcceptableException);
      await expect(refusal).rejects.toMatchObject({
        message: 'verona module type not accepted',
        response: { reason: 'module-type-not-accepted' }
      });
      expect(mockManager.upsert).not.toHaveBeenCalled();
    });

    // A file without readable metadata ended in a SyntaxError and a 500 (#1985).
    it.each([
      ['no metadata script', '<html><head><title>No module</title></head></html>'],
      ['metadata that are no JSON', '<html><head><script type="application/ld+json">{"id": </script></head></html>'],
      ['metadata that are null', '<html><head><script type="application/ld+json">null</script></head></html>']
    ])('rejects a file with %s as invalid metadata', async (_, html) => {
      const refusal = service.upload(Buffer.from(html));

      await expect(refusal).rejects.toThrow(NotAcceptableException);
      await expect(refusal).rejects.toMatchObject({
        message: 'verona module metadata invalid',
        response: { reason: 'module-metadata-invalid' }
      });
      expect(mockManager.upsert).not.toHaveBeenCalled();
    });
  });
});
