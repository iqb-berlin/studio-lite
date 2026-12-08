import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { defer, of, throwError } from 'rxjs';
import { MetadataProfileDto, MetadataVocabularyDto } from '@studio-lite-lib/api-dto';
import MetadataProfile from '../entities/metadata-profile.entity';
import { MetadataProfileService } from './metadata-profile.service';
import { MetadataVocabularyService } from './metadata-vocabulary.service';

const mockHttpGet = <T>(httpService: DeepMocked<HttpService>, data: T) => {
  httpService.get.mockReturnValue(
    of({ data }) as unknown as ReturnType<HttpService['get']>
  );
};

describe('MetadataProfileService', () => {
  let service: MetadataProfileService;
  let metadataProfileRepository: DeepMocked<Repository<MetadataProfile>>;
  let metadataVocabularyService: DeepMocked<MetadataVocabularyService>;
  let httpService: DeepMocked<HttpService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MetadataProfileService,
        {
          provide: getRepositoryToken(MetadataProfile),
          useValue: createMock<Repository<MetadataProfile>>()
        },
        {
          provide: MetadataVocabularyService,
          useValue: createMock<MetadataVocabularyService>()
        },
        {
          provide: HttpService,
          useValue: createMock<HttpService>()
        }
      ]
    }).compile();

    service = module.get<MetadataProfileService>(MetadataProfileService);
    metadataProfileRepository = module.get(getRepositoryToken(MetadataProfile));
    metadataVocabularyService = module.get(MetadataVocabularyService);
    httpService = module.get(HttpService);
  });

  describe('getStoredMetadataProfileFromDb', () => {
    it('returns the stored profile from the DB without a background network fetch', async () => {
      const profile = new MetadataProfile();
      metadataProfileRepository.findOneBy.mockResolvedValue(profile);

      const result = await service.getStoredMetadataProfileFromDb('url');

      expect(result).toBe(profile);
      expect(metadataProfileRepository.findOneBy).toHaveBeenCalledWith({ id: 'url' });
      expect(httpService.get).not.toHaveBeenCalled();
    });

    it('returns null when the profile is not stored', async () => {
      metadataProfileRepository.findOneBy.mockResolvedValue(null);
      await expect(service.getStoredMetadataProfileFromDb('missing')).resolves.toBeNull();
      expect(httpService.get).not.toHaveBeenCalled();
    });
  });

  describe('getStoredMetadataProfile', () => {
    it('should return stored profile if found', async () => {
      const profile = new MetadataProfile();
      metadataProfileRepository.findOneBy.mockResolvedValue(profile);
      // Mock http.get just in case, because getMetadataProfile is called in background
      mockHttpGet(httpService, {} as MetadataProfileDto);

      const result = await service.getStoredMetadataProfile('url');
      expect(result).toBe(profile);
      expect(metadataProfileRepository.findOneBy).toHaveBeenCalledWith({ id: 'url' });
    });

    it('should fetch profile if not found', async () => {
      metadataProfileRepository.findOneBy.mockResolvedValue(null);
      const profileDto = { id: 'url' } as MetadataProfileDto;
      mockHttpGet(httpService, profileDto);
      metadataProfileRepository.create.mockReturnValue(new MetadataProfile());
      metadataProfileRepository.save.mockResolvedValue(new MetadataProfile());

      const result = await service.getStoredMetadataProfile('url');
      expect(result).toEqual(profileDto);
    });

    // Fetched through fetchFromOutside, which also gives up an attempt that does not answer (#2426)
    it('should try a failed fetch again and return the profile of the next attempt', async () => {
      metadataProfileRepository.findOneBy.mockResolvedValue(null);
      const profileDto = { id: 'url' } as MetadataProfileDto;
      let attempts = 0;
      httpService.get.mockReturnValue(defer(() => {
        attempts += 1;
        return attempts === 1 ? throwError(() => new Error('socket hang up')) : of({ data: profileDto });
      }) as unknown as ReturnType<HttpService['get']>);

      expect(await service.getStoredMetadataProfile('url')).toEqual(profileDto);
      expect(attempts).toBe(2);
    });

    it('should store nothing for a profile that cannot be fetched', async () => {
      metadataProfileRepository.findOneBy.mockResolvedValue(null);
      httpService.get
        .mockReturnValue(throwError(() => new Error('offline')) as unknown as ReturnType<HttpService['get']>);

      expect(await service.getStoredMetadataProfile('url')).toBeNull();
      expect(metadataProfileRepository.upsert).not.toHaveBeenCalled();
    });

    // Real iqb-vocabs profiles still declare the github spelling as their own id
    // while the app references them by w3id (#1570), so the cache key must come
    // from the request, not from the document.
    describe('keying by the requested url (#1570)', () => {
      const w3id = 'https://w3id.org/iqb/p11/unit/';
      const github = 'https://raw.githubusercontent.com/iqb-vocabs/p11/master/unit.json';
      const selfIdMismatchProfile = createMock<MetadataProfileDto>({
        id: github, groups: [], label: []
      });

      it('returns a fetched profile under the requested url, not its self-declared id', async () => {
        metadataProfileRepository.findOneBy.mockResolvedValue(null);
        mockHttpGet(httpService, selfIdMismatchProfile);

        const result = await service.getStoredMetadataProfile(w3id);

        expect((result as MetadataProfileDto).id).toBe(w3id);
      });

      it('stores it under the requested url on the first fetch', async () => {
        metadataProfileRepository.findOneBy.mockResolvedValue(null);
        mockHttpGet(httpService, selfIdMismatchProfile);

        await service.getStoredMetadataProfile(w3id);

        expect(metadataProfileRepository.upsert).toHaveBeenCalledWith(
          expect.objectContaining({ id: w3id }),
          ['id']
        );
      });

      it('refreshes that same row instead of adding one under the self-declared id', async () => {
        const storedProfile = new MetadataProfile();
        storedProfile.id = w3id;
        metadataProfileRepository.findOneBy.mockResolvedValue(storedProfile);
        mockHttpGet(httpService, selfIdMismatchProfile);

        await service.getStoredMetadataProfile(w3id);
        // let the fire-and-forget background refresh finish
        await new Promise(process.nextTick);

        expect(metadataProfileRepository.upsert).toHaveBeenCalledTimes(1);
        expect(metadataProfileRepository.upsert).toHaveBeenCalledWith(
          expect.objectContaining({ id: w3id }),
          ['id']
        );
        expect(metadataProfileRepository.save).not.toHaveBeenCalled();
      });
    });
  });

  describe('getProfileVocabularies', () => {
    it('should return vocabularies', async () => {
      const profileDto = {
        groups: [
          {
            entries: [
              { type: 'vocabulary', parameters: { url: 'vocab-url' } }
            ]
          }
        ]
      } as unknown as MetadataProfileDto; // casting as partial implementation

      // Spy on public method to return mocked profile
      jest.spyOn(service, 'getStoredMetadataProfile').mockResolvedValue(profileDto);

      metadataVocabularyService.getStoredMetadataVocabularyById
        .mockResolvedValue({ id: 'vocab-url' } as MetadataVocabularyDto);

      const result = await service.getProfileVocabularies('url');
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('vocab-url');
    });

    // TypeORM 1 throws on an undefined value in a where (#2095), and the profile comes from outside
    it('should skip vocabulary entries without a url instead of looking them up', async () => {
      const profileDto = {
        groups: [
          {
            entries: [
              { type: 'vocabulary', parameters: {} },
              { type: 'vocabulary' },
              { type: 'vocabulary', parameters: { url: 'vocab-url' } }
            ]
          }
        ]
      } as unknown as MetadataProfileDto;
      jest.spyOn(service, 'getStoredMetadataProfile').mockResolvedValue(profileDto);
      metadataVocabularyService.getStoredMetadataVocabularyById
        .mockResolvedValue({ id: 'vocab-url' } as MetadataVocabularyDto);

      const result = await service.getProfileVocabularies('url');

      expect(metadataVocabularyService.getStoredMetadataVocabularyById).toHaveBeenCalledTimes(1);
      expect(metadataVocabularyService.getStoredMetadataVocabularyById).toHaveBeenCalledWith('vocab-url');
      expect(result.map(vocabulary => vocabulary.id)).toEqual(['vocab-url']);
    });

    it('should answer a profile that can neither be read nor fetched with no vocabularies (#2095)', async () => {
      jest.spyOn(service, 'getStoredMetadataProfile').mockResolvedValue(null);

      await expect(service.getProfileVocabularies('no-profile')).resolves.toEqual([]);
      expect(metadataVocabularyService.getStoredMetadataVocabularyById).not.toHaveBeenCalled();
    });
  });
});
