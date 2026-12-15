import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import {
  EntityManager, FindOperator, Repository
} from 'typeorm';
import { UnitItemWithMetadataDto, UnitMetadataDto, UnitMetadataValues } from '@studio-lite-lib/api-dto';
import { UnitMetadataService, newMetadataReadCache } from './unit-metadata.service';
import UnitMetadata from '../entities/unit-metadata.entity';
import Unit from '../entities/unit.entity';
import Workspace from '../entities/workspace.entity';
import { UnitItemService } from './unit-item.service';
import { UnitMetadataToDeleteService } from './unit-metadata-to-delete.service';
import { MetadataProfileService } from './metadata-profile.service';
import { MetadataVocabularyService } from './metadata-vocabulary.service';
import MetadataVocabulary from '../entities/metadata-vocabulary.entity';
import { UnitNotFoundException } from '../exceptions/unit-not-found.exception';
import MetadataProfile from '../entities/metadata-profile.entity';
import UnitMetadataToDelete from '../entities/unit-metadata-to-delete.entity';

describe('UnitMetadataService', () => {
  let service: UnitMetadataService;
  let repository: Repository<UnitMetadata>;
  let unitsRepository: DeepMocked<Repository<Unit>>;
  let workspaceRepository: DeepMocked<Repository<Workspace>>;
  let unitItemService: DeepMocked<UnitItemService>;
  let unitMetadataToDeleteService: DeepMocked<UnitMetadataToDeleteService>;
  let metadataProfileService: DeepMocked<MetadataProfileService>;
  let metadataVocabularyService: DeepMocked<MetadataVocabularyService>;

  const mockRepository = {
    find: jest.fn(),
    findBy: jest.fn(),
    create: jest.fn(),
    insert: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UnitMetadataService,
        {
          provide: getRepositoryToken(UnitMetadata),
          useValue: mockRepository
        },
        {
          provide: getRepositoryToken(Unit),
          useValue: createMock<Repository<Unit>>()
        },
        {
          provide: getRepositoryToken(Workspace),
          useValue: createMock<Repository<Workspace>>()
        },
        {
          provide: UnitItemService,
          useValue: createMock<UnitItemService>()
        },
        {
          provide: UnitMetadataToDeleteService,
          useValue: createMock<UnitMetadataToDeleteService>()
        },
        {
          provide: MetadataProfileService,
          useValue: createMock<MetadataProfileService>()
        },
        {
          provide: MetadataVocabularyService,
          useValue: createMock<MetadataVocabularyService>()
        }
      ]
    }).compile();

    service = module.get<UnitMetadataService>(UnitMetadataService);
    repository = module.get<Repository<UnitMetadata>>(getRepositoryToken(UnitMetadata));
    unitsRepository = module.get(getRepositoryToken(Unit));
    workspaceRepository = module.get(getRepositoryToken(Workspace));
    unitItemService = module.get(UnitItemService);
    unitMetadataToDeleteService = module.get(UnitMetadataToDeleteService);
    metadataProfileService = module.get(MetadataProfileService);
    metadataVocabularyService = module.get(MetadataVocabularyService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // The database answers in the order it finds the rows, and a profile written anew may be found later (#2503)
  describe('getAllByUnitId', () => {
    it('should give the profiles in the order they were created, whatever order the rows come in (#2503)', async () => {
      mockRepository.findBy.mockResolvedValue([{ id: 8, profileId: 'b' }, { id: 7, profileId: 'a' }]);

      expect((await service.getAllByUnitId(1)).map(profile => profile.profileId)).toEqual(['a', 'b']);
    });
  });

  describe('getAllByUnitIds', () => {
    it('should not query for an empty list', async () => {
      mockRepository.findBy.mockClear();

      expect(await service.getAllByUnitIds([])).toEqual([]);
      expect(repository.findBy).not.toHaveBeenCalled();
    });

    it('should give the profiles in the order they were created, whatever order the rows come in (#2503)', async () => {
      mockRepository.findBy.mockResolvedValue([{ id: 9, unitId: 2 }, { id: 3, unitId: 1 }, { id: 5, unitId: 2 }]);

      expect((await service.getAllByUnitIds([1, 2])).map(profile => profile.id)).toEqual([3, 5, 9]);
    });
  });

  describe('addMetadata', () => {
    it('sets the NOT NULL columns and default order when the client omits them', async () => {
      // Regression: created_at/changed_at are NOT NULL without a DB default; the
      // profile form re-emits without them, so the INSERT must fill them or
      // Postgres rejects the row and the save crashes. `order` defaults to -1.
      const dto = { profileId: 'profile1' } as UnitMetadataDto;
      mockRepository.create.mockImplementation((value: UnitMetadata) => value);
      mockRepository.save.mockResolvedValue({ id: 5 } as UnitMetadata);

      await service.addMetadata(1, dto);

      expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({
        order: -1,
        createdAt: expect.any(Date),
        changedAt: expect.any(Date)
      }));
    });
  });

  describe('updateMetadata', () => {
    it('should update existing metadata', async () => {
      const id = 123;
      const dto = {
        id: 123, profileId: 'p1', key: 'k1', value: 'v2', unitId: 1
      } as UnitMetadataDto;

      mockRepository.update.mockResolvedValue({ affected: 1 });

      const result = await service.updateMetadata(id, dto);

      expect(repository.update).toHaveBeenCalledWith(
        id,
        expect.objectContaining({ profileId: 'p1', changedAt: expect.any(Date) })
      );
      expect(result).toBe(id);
    });

    it('should leave the row with its unit, whatever unitId the payload names (#1816)', async () => {
      mockRepository.update.mockResolvedValue({ affected: 1 });

      await service.updateMetadata(123, { id: 123, profileId: 'p1', unitId: 99 } as UnitMetadataDto);

      expect(repository.update).toHaveBeenCalledWith(123, expect.not.objectContaining({ unitId: 99 }));
    });
  });

  // The row CRUD of this service is what the whole-metadata methods below call; spied on, so the
  // tests see which rows they write.
  describe('whole metadata of a unit', () => {
    let crud: {
      getAllByUnitId: jest.SpyInstance;
      updateMetadata: jest.SpyInstance;
      addMetadata: jest.SpyInstance;
      removeMetadata: jest.SpyInstance;
    };

    beforeEach(() => {
      crud = {
        getAllByUnitId: jest.spyOn(service, 'getAllByUnitId').mockResolvedValue([]),
        updateMetadata: jest.spyOn(service, 'updateMetadata').mockResolvedValue(0),
        addMetadata: jest.spyOn(service, 'addMetadata').mockResolvedValue(0),
        removeMetadata: jest.spyOn(service, 'removeMetadata').mockResolvedValue()
      };
    });

    describe('patchUnitMetadata', () => {
      it('updates the matching stored profile by profileId instead of re-inserting', async () => {
        // The incoming profile has no row id (the profile form drops it) but keeps
        // its profileId; it must update the stored row, not delete + re-insert.
        crud.getAllByUnitId.mockResolvedValue([
          { id: 7, profileId: 'p1' },
          { id: 8, profileId: 'p2' }
        ] as UnitMetadataDto[]);

        await service.patchUnitMetadata(1, [{ profileId: 'p1' } as UnitMetadataDto]);

        expect(crud.updateMetadata)
          .toHaveBeenCalledWith(7, expect.objectContaining({ id: 7, profileId: 'p1' }), undefined);
        expect(crud.addMetadata).not.toHaveBeenCalled();
        // p2 is gone from the incoming payload -> removed
        expect(crud.removeMetadata).toHaveBeenCalledWith(8, undefined);
      });

      it('inserts a profile that has no stored counterpart', async () => {
        crud.getAllByUnitId.mockResolvedValue([]);

        await service.patchUnitMetadata(1, [{ profileId: 'p-new' } as UnitMetadataDto]);

        expect(crud.addMetadata)
          .toHaveBeenCalledWith(1, expect.objectContaining({ profileId: 'p-new' }), undefined);
        expect(crud.removeMetadata).not.toHaveBeenCalled();
      });
    });

    describe('patchItemsMetadata', () => {
      it('should leave alone an item the unit does not have, neither updating nor creating it (#1816)', async () => {
        unitItemService.getAllByUnitIdWithMetadata
          .mockResolvedValue([{ uuid: 'own', id: 'item_1' } as UnitItemWithMetadataDto]);

        await service.patchItemsMetadata(1, [
          { uuid: 'own', id: 'item_1' } as UnitItemWithMetadataDto,
          { uuid: 'foreign', id: 'item_9' } as UnitItemWithMetadataDto
        ]);

        expect(unitItemService.updateItem).toHaveBeenCalledTimes(1);
        expect(unitItemService.updateItem).toHaveBeenCalledWith('own', expect.anything(), undefined);
        expect(unitItemService.addItem).not.toHaveBeenCalled();
        expect(unitItemService.removeItem).not.toHaveBeenCalled();
      });
    });

    describe('patchMetadata', () => {
      it('runs the whole save in one transaction and threads the manager through', async () => {
        const manager = createMock<EntityManager>();
        const transaction = jest.fn().mockImplementation(
          (runInTransaction: (m: EntityManager) => Promise<unknown>) => runInTransaction(manager)
        );
        Object.defineProperty(unitsRepository, 'manager', {
          value: { transaction } as unknown as EntityManager,
          configurable: true
        });
        unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 10 } as Unit);
        workspaceRepository.findOne.mockResolvedValue({ id: 10, settings: {} } as unknown as Workspace);
        crud.getAllByUnitId.mockResolvedValue([]);
        unitItemService.getAllByUnitIdWithMetadata.mockResolvedValue([]);

        await service.patchMetadata(1, { profiles: [], items: [] });

        expect(transaction).toHaveBeenCalled();
        expect(crud.getAllByUnitId).toHaveBeenCalledWith(1, manager);
        expect(unitItemService.getAllByUnitIdWithMetadata).toHaveBeenCalledWith(1, manager);
        expect(unitMetadataToDeleteService.upsertOneForUnit).toHaveBeenCalledWith(1, manager);
      });

      it('flags the current profile as order 0 from the workspace settings on save', async () => {
        const manager = createMock<EntityManager>();
        const transaction = jest.fn().mockImplementation(
          (runInTransaction: (m: EntityManager) => Promise<unknown>) => runInTransaction(manager)
        );
        Object.defineProperty(unitsRepository, 'manager', {
          value: { transaction } as unknown as EntityManager,
          configurable: true
        });
        unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 10 } as Unit);
        workspaceRepository.findOne.mockResolvedValue({
          id: 10,
          settings: { unitMDProfile: 'profile-a', itemMDProfile: 'profile-b' }
        } as unknown as Workspace);
        crud.getAllByUnitId.mockResolvedValue([]);
        unitItemService.getAllByUnitIdWithMetadata.mockResolvedValue([]);

        const patchUnitMetadataSpy = jest.spyOn(service, 'patchUnitMetadata').mockResolvedValue();
        jest.spyOn(service, 'patchItemsMetadata').mockResolvedValue();

        await service.patchMetadata(1, {
          profiles: [{ profileId: 'profile-a' }, { profileId: 'other' }]
        });

        const savedProfiles = patchUnitMetadataSpy.mock.calls[0][1];
        expect(savedProfiles[0]).toMatchObject({ profileId: 'profile-a', order: 0 });
        expect(savedProfiles[1]).toMatchObject({ profileId: 'other', order: -1 });
      });

      it('canonicalizes a github profile id from the client to w3id and still flags it current (#1570)', async () => {
        const manager = createMock<EntityManager>();
        const transaction = jest.fn().mockImplementation(
          (runInTransaction: (m: EntityManager) => Promise<unknown>) => runInTransaction(manager)
        );
        Object.defineProperty(unitsRepository, 'manager', {
          value: { transaction } as unknown as EntityManager,
          configurable: true
        });
        unitsRepository.findOne.mockResolvedValue({ id: 1, workspaceId: 10 } as Unit);
        workspaceRepository.findOne.mockResolvedValue({
          id: 10,
          settings: {
            unitMDProfile: 'https://w3id.org/iqb/p11/unit/',
            itemMDProfile: 'https://w3id.org/iqb/p11/item/'
          }
        } as unknown as Workspace);
        crud.getAllByUnitId.mockResolvedValue([]);
        unitItemService.getAllByUnitIdWithMetadata.mockResolvedValue([]);

        const patchUnitMetadataSpy = jest.spyOn(service, 'patchUnitMetadata').mockResolvedValue();
        const patchItemsMetadataSpy = jest.spyOn(service, 'patchItemsMetadata').mockResolvedValue();

        // a client still holding pre-#1570 state sends the github spelling
        await service.patchMetadata(1, {
          profiles: [{ profileId: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json' }],
          items: [{
            uuid: 'u-1',
            profiles: [{ profileId: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/item.json' }]
          }]
        });

        const savedProfiles = patchUnitMetadataSpy.mock.calls[0][1];
        expect(savedProfiles[0]).toMatchObject({ profileId: 'https://w3id.org/iqb/p11/unit/', order: 0 });
        const savedItems = patchItemsMetadataSpy.mock.calls[0][1];
        expect(savedItems[0].profiles[0]).toMatchObject({
          profileId: 'https://w3id.org/iqb/p11/item/',
          order: 0
        });
      });
    });

    describe('setCurrentProfiles', () => {
      it('should set current profile', () => {
        const metadata = {
          profiles: [{ profileId: 'p1' }, { profileId: 'p2' }],
          items: []
        } as UnitMetadataValues;
        const result = UnitMetadataService.setCurrentProfiles('p1', 'p2', metadata);
        expect(result.profiles[0].order).toBe(0);
        expect(result.profiles[1].order).toBe(-1);
      });

      // This is the single place that canonicalizes profile ids (#1570); it sits on
      // the units read (incl. the legacy unit.metadata blob the migration cannot
      // reach), the save, the unit copy and the import.
      it('rewrites github-spelled profile ids to w3id on unit and item level', () => {
        const metadata = {
          profiles: [{ profileId: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json' }],
          items: [{
            uuid: 'u-1',
            profiles: [{ profileId: 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/item.json' }]
          }]
        } as unknown as UnitMetadataValues;

        const result = UnitMetadataService.setCurrentProfiles(
          'https://w3id.org/iqb/p11/unit/',
          'https://w3id.org/iqb/p11/item/',
          metadata
        );

        expect(result.profiles[0].profileId).toBe('https://w3id.org/iqb/p11/unit/');
        expect(result.items[0].profiles[0].profileId).toBe('https://w3id.org/iqb/p11/item/');
        // the canonical comparison still recognizes them as the configured profiles
        expect(result.profiles[0].order).toBe(0);
        expect(result.items[0].profiles[0].order).toBe(0);
      });

      it('leaves foreign profile ids untouched', () => {
        const metadata = {
          profiles: [{ profileId: 'https://example.org/own/profile.json' }]
        } as unknown as UnitMetadataValues;

        const result = UnitMetadataService.setCurrentProfiles('https://w3id.org/iqb/p11/unit/', '', metadata);

        expect(result.profiles[0].profileId).toBe('https://example.org/own/profile.json');
      });
    });

    describe('buildHideNumberingMap', () => {
      it('extracts hideNumbering per entry from the stored profile definition', async () => {
        metadataProfileService.getStoredMetadataProfileFromDb.mockResolvedValue({
          id: 'p1',
          groups: [{
            entries: [
              { id: 'e1', parameters: { hideNumbering: true } },
              { id: 'e2', parameters: { hideNumbering: false } },
              { id: 'e3', parameters: null }
            ]
          }]
        } as never);

        const metadata = {
          profiles: [{ profileId: 'p1', entries: [] }],
          items: [{ id: 'i1', profiles: [{ profileId: 'p1', entries: [] }] }]
        } as unknown as UnitMetadataValues;

        const map = await service.buildHideNumberingMap(metadata);

        // only the flagged entry is recorded; false/null yield no entry
        expect(map).toEqual({ p1: { e1: true } });
        // the profile is looked up once even though two profiles reference it
        expect(metadataProfileService.getStoredMetadataProfileFromDb).toHaveBeenCalledTimes(1);
      });

      it('takes the flags of a profile only an item uses', async () => {
        metadataProfileService.getStoredMetadataProfileFromDb.mockResolvedValue(createMock<MetadataProfile>({
          id: 'item-profile',
          groups: [{ entries: [{ id: 'e1', parameters: { hideNumbering: true } }] }]
        }));
        const metadata = {
          profiles: [],
          items: [{ id: 'i1', profiles: [{ profileId: 'item-profile', entries: [] }] }]
        } as unknown as UnitMetadataValues;

        expect(await service.buildHideNumberingMap(metadata)).toEqual({ 'item-profile': { e1: true } });
      });

      it('returns an empty map when the profile is not stored', async () => {
        metadataProfileService.getStoredMetadataProfileFromDb.mockResolvedValue(null);
        const metadata = { profiles: [{ profileId: 'p1', entries: [] }] } as unknown as UnitMetadataValues;
        await expect(service.buildHideNumberingMap(metadata)).resolves.toEqual({});
      });

      it('returns an empty map for undefined metadata', async () => {
        await expect(service.buildHideNumberingMap(undefined)).resolves.toEqual({});
      });

      it('reuses a shared profile cache across units so the profile is fetched once', async () => {
        metadataProfileService.getStoredMetadataProfileFromDb.mockResolvedValue({
          id: 'p1',
          groups: [{ entries: [{ id: 'e1', parameters: { hideNumbering: true } }] }]
        } as never);
        const cache = new Map();
        const metadata = { profiles: [{ profileId: 'p1', entries: [] }] } as unknown as UnitMetadataValues;

        await service.buildHideNumberingMap(metadata, cache);
        await service.buildHideNumberingMap(metadata, cache);

        expect(metadataProfileService.getStoredMetadataProfileFromDb).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('findOnesMetadata', () => {
    // What the metadata view of a unit and the copy of a unit read (#1958).
    it('should put the profiles of the unit and of its items together and fill in their display text', async () => {
      const text = [{ lang: 'de', value: 'Mathematik' }];
      mockRepository.findBy.mockResolvedValue([
        { profileId: 'unit-profile', entries: [{ id: 'subject', value: text }] } as UnitMetadataDto
      ]);
      unitItemService.getAllByUnitIdWithMetadata.mockResolvedValue([{
        uuid: 'item-uuid',
        profiles: [{ profileId: 'item-profile', entries: [{ id: 'topic', value: text }] }]
      } as UnitItemWithMetadataDto]);
      metadataProfileService.getStoredMetadataProfileFromDb.mockResolvedValue(null);

      const result = await service.findOnesMetadata(5);

      expect(mockRepository.findBy).toHaveBeenCalledWith({ unitId: 5 });
      expect(unitItemService.getAllByUnitIdWithMetadata).toHaveBeenCalledWith(5);
      expect(result.profiles?.[0].entries?.[0].valueAsText).toEqual(text);
      expect(result.items?.[0].profiles[0].entries?.[0].valueAsText).toEqual(text);
    });
  });

  // The units list reads the stored profile and vocabulary once for all units, from the database only,
  // and every unit reads its terms in every language the vocabulary has (#2207).
  describe('the texts of profile and vocabulary', () => {
    it('should read a vocabulary once per request and put its labels in place of the stored ones', async () => {
      const url = 'https://w3id.org/iqb/v85/dt/';
      metadataProfileService.getStoredMetadataProfileFromDb.mockResolvedValue({
        id: 'p1',
        groups: [{
          entries: [{
            id: 'data', label: [], type: 'VOCABULARY', parameters: { url }
          }]
        }]
      } as never);
      metadataVocabularyService.getStoredMetadataVocabularyFromDb.mockResolvedValue(createMock<MetadataVocabulary>({
        hasTopConcept: [{ id: `${url}3`, prefLabel: { de: 'Umfragedaten', en: 'Survey data' } as never, narrower: [] }]
      }));
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set([1, 2]));
      mockRepository.findBy.mockResolvedValue([1, 2].map(unitId => ({
        unitId,
        profileId: 'p1',
        entries: [{ id: 'data', value: [{ id: `${url}3`, label: [{ lang: 'de', value: 'Umfragedaten' }] }] }]
      } as UnitMetadataDto)));
      unitItemService.getAllByUnitIdsWithMetadata.mockResolvedValue([]);
      const cache = newMetadataReadCache();

      const units = await Promise.all([1, 2].map(id => service
        .getModifiedMetadataForUnit({ id } as Unit, {} as Workspace, cache)));

      expect(metadataVocabularyService.getStoredMetadataVocabularyFromDb).toHaveBeenCalledTimes(1);
      expect(metadataVocabularyService.getStoredMetadataVocabularyFromDb).toHaveBeenCalledWith(url);
      expect(metadataVocabularyService.getStoredMetadataVocabularyById).not.toHaveBeenCalled();
      units.forEach(unit => expect((unit.metadata as UnitMetadataValues).profiles[0].entries[0].valueAsText)
        .toEqual([{ lang: 'de', value: 'Umfragedaten' }, { lang: 'en', value: 'Survey data' }]));
    });
  });

  // A unit whose metadata was saved since the tables came carries the marker and is read from them;
  // any other still from its metadata column.
  describe('reading the metadata of a unit', () => {
    const column = {
      profiles: [{ profileId: 'p-a', entries: [] }, { profileId: 'p-b', entries: [] }],
      items: []
    } as unknown as UnitMetadataValues;

    beforeEach(() => {
      mockRepository.findBy.mockResolvedValue([{ unitId: 1, profileId: 'from-table', entries: [] } as UnitMetadataDto]);
      unitItemService.getAllByUnitIdWithMetadata.mockResolvedValue([]);
      unitItemService.getAllByUnitIdsWithMetadata.mockResolvedValue([]);
      metadataProfileService.getStoredMetadataProfileFromDb.mockResolvedValue(null);
    });

    it('should read a unit with the marker from the tables', async () => {
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set([1]));

      const unit = await service.getModifiedMetadataForUnit({ id: 1, metadata: column } as Unit, {} as Workspace);

      expect((unit.metadata as UnitMetadataValues).profiles.map(profile => profile.profileId)).toEqual(['from-table']);
    });

    it('should read a unit without the marker from its column, with the current profile flagged', async () => {
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set());
      const workspace = { settings: { unitMDProfile: 'p-b' } } as Workspace;

      const unit = await service.getModifiedMetadataForUnit({ id: 1, metadata: column } as Unit, workspace);

      const { profiles } = unit.metadata as UnitMetadataValues;
      expect(profiles.map(({ profileId, order }) => ({ profileId, order }))).toEqual([
        { profileId: 'p-a', order: -1 }, { profileId: 'p-b', order: 0 }
      ]);
    });

    // The metadata route read the tables alone and answered nothing for such a unit; the tab of its own
    // would have shown none, and its next save written over them (#2200).
    it('should answer the metadata route of a unit without the marker from its column', async () => {
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set());
      unitsRepository.findOne.mockResolvedValue({ id: 1, metadata: column } as Unit);
      workspaceRepository.findOne.mockResolvedValue({ settings: { unitMDProfile: 'p-b' } } as Workspace);

      const metadata = await service.findOnesCurrentMetadata(1, 3) as unknown as UnitMetadataValues;

      expect(unitsRepository.findOne)
        .toHaveBeenCalledWith(expect.objectContaining({ where: { id: 1, workspaceId: 3 } }));
      expect(metadata.profiles.map(({ profileId, order }) => ({ profileId, order }))).toEqual([
        { profileId: 'p-a', order: -1 }, { profileId: 'p-b', order: 0 }
      ]);
    });

    it('should answer the metadata route of a unit with the marker from the tables', async () => {
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set([1]));
      unitsRepository.findOne.mockResolvedValue({ id: 1, metadata: column } as Unit);

      const metadata = await service.findOnesCurrentMetadata(1, 3) as unknown as UnitMetadataValues;

      expect(metadata.profiles.map(profile => profile.profileId)).toEqual(['from-table']);
    });

    // Four queries for all the units, where each unit asked for its own (#2288).
    it('should read the metadata of many units at once, each from where it keeps them', async () => {
      unitMetadataToDeleteService.findMarkedUnitIds.mockResolvedValue(new Set([2]));
      mockRepository.findBy.mockResolvedValue([{ unitId: 2, profileId: 'from-table', entries: [] } as UnitMetadataDto]);
      unitItemService.getAllByUnitIdsWithMetadata.mockResolvedValue([
        {
          unitId: 2, id: 'I1', uuid: 'u1', profiles: []
        }
      ] as UnitItemWithMetadataDto[]);
      const workspace = { settings: { unitMDProfile: 'p-b' } } as Workspace;

      const metadata = await service.findAllCurrentMetadata(
        [{ id: 1, metadata: column }, { id: 2, metadata: column }],
        workspace
      );

      expect(metadata.get(1).profiles.map(({ profileId, order }) => ({ profileId, order }))).toEqual([
        { profileId: 'p-a', order: -1 }, { profileId: 'p-b', order: 0 }
      ]);
      expect(metadata.get(2).profiles.map(profile => profile.profileId)).toEqual(['from-table']);
      expect(metadata.get(2).items.map(item => item.id)).toEqual(['I1']);
      expect(unitMetadataToDeleteService.findMarkedUnitIds).toHaveBeenCalledWith([1, 2]);
      expect(unitItemService.getAllByUnitIdsWithMetadata).toHaveBeenCalledWith([2]);
      expect(unitItemService.getAllByUnitIdWithMetadata).not.toHaveBeenCalled();
    });

    it('should refuse the metadata of a unit the workspace does not hold', async () => {
      unitsRepository.findOne.mockResolvedValue(null);

      await expect(service.findOnesCurrentMetadata(1, 3)).rejects.toThrow(UnitNotFoundException);
    });

    // A copy takes its metadata from where the source keeps it.
    it.each([
      ['the tables of a source with the marker', createMock<UnitMetadataToDelete>({ unitId: 7 }), ['from-table']],
      ['the column of a source without it', null, ['p-a', 'p-b']]
    ])('should copy from %s', async (_, marker, profileIds) => {
      unitMetadataToDeleteService.getOneByUnit.mockResolvedValue(marker);

      const metadata = await service.getMetadataOfUnit({ id: 2, metadata: column } as Unit, 7);

      expect(unitMetadataToDeleteService.getOneByUnit).toHaveBeenCalledWith(7);
      expect(metadata.profiles.map(profile => profile.profileId)).toEqual(profileIds);
    });
  });

  // A change of the workspace's profile writes the rows of each profile together, not row by row (#2288).
  describe('patchMetadataCurrentProfile', () => {
    it('should mark the rows of the current profile as current, whatever the spelling of its id', async () => {
      const p11 = 'https://w3id.org/iqb/p11/unit/';
      mockRepository.find.mockResolvedValue([
        { id: 1, profileId: p11 }, { id: 2, profileId: 'https://w3id.org/iqb/p12/unit/' }, { id: 3, profileId: p11 }
      ]);

      await service.patchMetadataCurrentProfile(
        [5, 6],
        'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json',
        'item-profile'
      );

      expect(mockRepository.update.mock.calls.map(([criteria, values]) => ({
        ids: (criteria.id as FindOperator<number>).objectLiteralParameters.ids,
        profileId: values.profileId,
        order: values.order
      }))).toEqual([
        { ids: [1, 3], profileId: p11, order: 0 },
        { ids: [2], profileId: 'https://w3id.org/iqb/p12/unit/', order: -1 }
      ]);
      expect(unitItemService.patchItemMetadataCurrentProfile).toHaveBeenCalledWith([5, 6], 'item-profile', undefined);
    });
  });

  describe('copyItemsWithMetadata', () => {
    beforeEach(() => {
      mockRepository.create.mockImplementation(row => row);
    });

    // #2299: each profile and item was written on its own, every one in a transaction of its own
    it('should write the profiles with one statement, then the items, and mark the unit last', async () => {
      const items = [{ uuid: 'old-1' }, { uuid: 'old-2' }];
      // the comments and notes of the copy are linked to its items through this lookup
      const lookups = [{ oldUuid: 'old-1', newUuid: 'new-1' }, { oldUuid: 'old-2', newUuid: 'new-2' }];
      unitItemService.addItemsOfNewUnit.mockResolvedValue(lookups);

      const result = await service.copyItemsWithMetadata(5, {
        profiles: [{ id: 3, profileId: 'p' }, { profileId: 'q', order: 0 }],
        items
      } as unknown as UnitMetadataValues);

      expect(result).toBe(lookups);
      expect(mockRepository.insert).toHaveBeenCalledTimes(1);
      expect(mockRepository.insert).toHaveBeenCalledWith([
        {
          unitId: 5, profileId: 'p', order: -1, createdAt: expect.any(Date), changedAt: expect.any(Date)
        },
        {
          unitId: 5, profileId: 'q', order: 0, createdAt: expect.any(Date), changedAt: expect.any(Date)
        }
      ]);
      expect(mockRepository.save).not.toHaveBeenCalled();
      expect(unitItemService.addItemsOfNewUnit).toHaveBeenCalledWith(5, items);
      const [profilesWritten] = mockRepository.insert.mock.invocationCallOrder;
      const [itemsWritten] = unitItemService.addItemsOfNewUnit.mock.invocationCallOrder;
      const [marked] = unitMetadataToDeleteService.upsertOneForUnit.mock.invocationCallOrder;
      expect(profilesWritten).toBeLessThan(itemsWritten);
      expect(itemsWritten).toBeLessThan(marked);
    });

    it('should copy a unit without profiles and items, and still mark it', async () => {
      unitItemService.addItemsOfNewUnit.mockResolvedValue([]);

      expect(await service.copyItemsWithMetadata(5, {} as UnitMetadataValues)).toEqual([]);
      expect(mockRepository.insert).not.toHaveBeenCalled();
      expect(unitMetadataToDeleteService.upsertOneForUnit).toHaveBeenCalledWith(5);
    });
  });

  describe('patchMetadata', () => {
    it('should throw for an unknown unit and write nothing', async () => {
      unitsRepository.findOne.mockResolvedValue(null);

      await expect(service.patchMetadata(9, { profiles: [] })).rejects.toThrow(UnitNotFoundException);
      expect(workspaceRepository.findOne).not.toHaveBeenCalled();
      expect(mockRepository.save).not.toHaveBeenCalled();
    });
  });

  // the metadata route writes them on their own: dated like a save of the properties, and answered as
  // stored, so that the tab takes the uuids of the items it created (#1830, #2200)
  describe('patchMetadataOfUnit', () => {
    it('should write the metadata, date the change and answer them as stored', async () => {
      const sent = { profiles: [], items: [{ id: 'item_1' }] } as unknown as UnitMetadataValues;
      const stored = { profiles: [], items: [{ id: 'item_1', uuid: 'u-1' }] };
      const patch = jest.spyOn(service, 'patchMetadata').mockResolvedValue();
      const read = jest.spyOn(service, 'findOnesCurrentMetadata')
        .mockResolvedValue(stored as unknown as Awaited<ReturnType<UnitMetadataService['findOnesCurrentMetadata']>>);

      const answer = await service.patchMetadataOfUnit(1, 3, sent, 'Muster, Erika');

      expect(patch).toHaveBeenCalledWith(1, sent, 'Muster, Erika');
      expect(unitsRepository.update).toHaveBeenCalledWith(1, {
        lastChangedMetadata: expect.any(Date), lastChangedMetadataUser: 'Muster, Erika'
      });
      expect(read).toHaveBeenCalledWith(1, 3);
      expect(answer).toBe(stored);
    });
  });
});
