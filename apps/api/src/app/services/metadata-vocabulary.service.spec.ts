import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import {
  defer, Observable, of, throwError
} from 'rxjs';
import { MetadataVocabularyDto } from '@studio-lite-lib/api-dto';
import { MetadataVocabularyService } from './metadata-vocabulary.service';
import MetadataVocabulary from '../entities/metadata-vocabulary.entity';

const mockHttpGet = <T>(httpService: DeepMocked<HttpService>, data: T) => {
  httpService.get.mockReturnValue(
    of({ data }) as unknown as ReturnType<HttpService['get']>
  );
};

/**
 * `retry` re-subscribes to the observable `http.get` returned rather than calling
 * `http.get` again, so the attempts have to be counted per subscription.
 * Returns a getter for the number of subscriptions so far.
 */
const mockHttpAttempts = (
  httpService: DeepMocked<HttpService>,
  perAttempt: (attempt: number) => Observable<unknown>
): (() => number) => {
  let attempts = 0;
  httpService.get.mockReturnValue(
    defer(() => {
      attempts += 1;
      return perAttempt(attempts);
    }) as unknown as ReturnType<HttpService['get']>
  );
  return () => attempts;
};

describe('MetadataVocabularyService', () => {
  let service: MetadataVocabularyService;
  let metadataVocabularyRepository: DeepMocked<Repository<MetadataVocabulary>>;
  let httpService: DeepMocked<HttpService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MetadataVocabularyService,
        {
          provide: getRepositoryToken(MetadataVocabulary),
          useValue: createMock<Repository<MetadataVocabulary>>()
        },
        {
          provide: HttpService,
          useValue: createMock<HttpService>()
        }
      ]
    }).compile();

    service = module.get<MetadataVocabularyService>(MetadataVocabularyService);
    metadataVocabularyRepository = module.get(getRepositoryToken(MetadataVocabulary));
    httpService = module.get(HttpService);
  });

  describe('getStoredMetadataVocabularyById', () => {
    it('should return stored vocabulary if found', async () => {
      const vocab = Object.assign(new MetadataVocabulary(), { hasTopConcept: [] });
      metadataVocabularyRepository.findOneBy.mockResolvedValue(vocab);
      mockHttpGet(httpService, {} as MetadataVocabularyDto);

      const result = await service.getStoredMetadataVocabularyById('id');
      expect(result).toBe(vocab);
    });

    // A vocabulary named by its base address is fetched from its index file.
    it.each([
      ['https://w3id.org/iqb/v1/', 'https://w3id.org/iqb/v1/index.jsonld'],
      ['https://example.org/v.json', 'https://example.org/v.json'],
      ['https://example.org/v.jsonld', 'https://example.org/v.jsonld']
    ])('should fetch the vocabulary %s from %s', async (id, url) => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      mockHttpGet(httpService, { id } as MetadataVocabularyDto);

      await service.getStoredMetadataVocabularyById(id);

      expect(httpService.get).toHaveBeenCalledWith(url);
    });

    it('should fetch vocabulary if not found', async () => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      const vocabDto = { id: 'id', hasTopConcept: [] } as MetadataVocabularyDto;
      mockHttpGet(httpService, vocabDto);

      const result = await service.getStoredMetadataVocabularyById('id');
      expect(result).toEqual(vocabDto);
    });

    // The rich note tags name the IQB vocabulary as …/v05/r1/index.json, and it declares …/v05/r1/ (#2424)
    it('should return and store a vocabulary under the id asked for, not the one it declares (#2424)', async () => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      const asked = 'https://w3id.org/iqb/v05/r1/index.json';
      mockHttpGet(httpService, { id: 'https://w3id.org/iqb/v05/r1/', hasTopConcept: [] } as MetadataVocabularyDto);

      const result = await service.getStoredMetadataVocabularyById(asked);

      expect(result.id).toBe(asked);
      expect(metadataVocabularyRepository.upsert).toHaveBeenCalledWith(expect.objectContaining({ id: asked }), ['id']);
    });

    it('should retry a failed fetch and return the vocabulary once it succeeds', async () => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      const vocabDto = { id: 'id', hasTopConcept: [] } as MetadataVocabularyDto;
      const attempts = mockHttpAttempts(httpService, attempt => (
        attempt === 1 ? throwError(() => ({ message: 'socket hang up' })) : of({ data: vocabDto })
      ));

      const result = await service.getStoredMetadataVocabularyById('id');
      expect(result).toEqual(vocabDto);
      expect(attempts()).toBe(2);
    });

    it('should give up after the retries are used up and return null', async () => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      const attempts = mockHttpAttempts(
        httpService,
        () => throwError(() => ({ message: 'socket hang up' }))
      );

      const result = await service.getStoredMetadataVocabularyById('id');
      expect(result).toBeNull();
      expect(attempts()).toBe(3);
      expect(metadataVocabularyRepository.upsert).not.toHaveBeenCalled();
    });

    // skohub.io, where w3id sends the IQB vocabularies, did not answer on 21.12.2026 (#2599)
    describe('when the address of an IQB vocabulary fails', () => {
      const id = 'https://w3id.org/iqb/v51/a1/';
      const copyUrl = 'https://w3id.org/iqb/w51/a1/index.json';
      const copy = { id: 'https://w3id.org/iqb/v51/a1/', hasTopConcept: [{ id: `${id}c6u` }] };
      const fails = (): Observable<never> => throwError(() => ({ message: 'timeout' }));
      // the copy answers with `data`; the vocabulary's own address as `ownAnswer` says, by default not at all
      const answerCopyWith = (data: unknown, ownAnswer: () => Observable<unknown> = fails): void => {
        httpService.get.mockImplementation(url => (url === copyUrl ?
          of({ data }) :
          ownAnswer()
        ) as unknown as ReturnType<HttpService['get']>);
      };
      const askedUrls = (): string[] => httpService.get.mock.calls.map(([url]) => url);

      beforeEach(() => metadataVocabularyRepository.findOneBy.mockResolvedValue(null));

      it('should fetch its copy and store it under the address asked for', async () => {
        answerCopyWith(copy);

        const result = await service.getStoredMetadataVocabularyById(id);

        expect(askedUrls()).toEqual([`${id}index.jsonld`, copyUrl]);
        expect(result).toEqual({ ...copy, id });
        expect(metadataVocabularyRepository.upsert).toHaveBeenCalledWith(expect.objectContaining({ id }), ['id']);
      });

      // a page in the vocabulary's place, status 200, was stored as the vocabulary
      it('should fetch its copy when the address answers with a page instead of the vocabulary', async () => {
        answerCopyWith(copy, () => of({ data: '<!DOCTYPE html><html></html>' }));

        const result = await service.getStoredMetadataVocabularyById(id);

        expect(askedUrls()).toEqual([`${id}index.jsonld`, copyUrl]);
        expect(result).toEqual({ ...copy, id });
      });

      // the stored vocabulary may be newer than the copy
      it('should keep a stored vocabulary whose refresh fails, without asking for the copy', async () => {
        jest.useFakeTimers();
        try {
          const stored = Object.assign(new MetadataVocabulary(), { hasTopConcept: [] });
          metadataVocabularyRepository.findOneBy.mockResolvedValue(stored);
          answerCopyWith(copy);

          const result = await service.getStoredMetadataVocabularyById(id);
          // the refresh in the background, through its retries
          await jest.advanceTimersByTimeAsync(10000);

          expect(result).toBe(stored);
          expect(askedUrls()).toEqual([`${id}index.jsonld`]);
          expect(metadataVocabularyRepository.upsert).not.toHaveBeenCalled();
        } finally {
          jest.useRealTimers();
        }
      });

      // a page stored as the vocabulary before such answers were refused: the row has its id and no concepts
      it('should replace a stored row without concepts by the copy', async () => {
        metadataVocabularyRepository.findOneBy.mockResolvedValue(
          Object.assign(new MetadataVocabulary(), { id, hasTopConcept: null })
        );
        answerCopyWith(copy);

        const result = await service.getStoredMetadataVocabularyById(id);

        expect(askedUrls()).toEqual([`${id}index.jsonld`, copyUrl]);
        expect(result).toEqual({ ...copy, id });
      });

      // as long as w3id knows no `w…` address, it answers with its page for unknown ids, status 200
      it('should store nothing when the copy is no vocabulary', async () => {
        answerCopyWith('<!DOCTYPE html><html></html>');

        const result = await service.getStoredMetadataVocabularyById(id);

        expect(result).toBeNull();
        expect(metadataVocabularyRepository.upsert).not.toHaveBeenCalled();
      });

      it('should not ask for the copy while the address answers', async () => {
        mockHttpGet(httpService, copy);

        await service.getStoredMetadataVocabularyById(id);

        expect(askedUrls()).toEqual([`${id}index.jsonld`]);
      });
    });

    it('should store no page that a host answers with in place of a vocabulary', async () => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      mockHttpGet(httpService, '<!DOCTYPE html><html></html>');

      const result = await service.getStoredMetadataVocabularyById('https://w3id.org/kim/schularten/');

      expect(result).toBeNull();
      expect(metadataVocabularyRepository.upsert).not.toHaveBeenCalled();
    });

    it('should ask no second address for a vocabulary of another publisher', async () => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      httpService.get.mockReturnValue(
        throwError(() => ({ message: 'timeout' })) as unknown as ReturnType<HttpService['get']>
      );

      const result = await service.getStoredMetadataVocabularyById('https://w3id.org/kim/schularten/');

      expect(result).toBeNull();
      expect(httpService.get.mock.calls.map(([url]) => url)).toEqual(['https://w3id.org/kim/schularten/index.jsonld']);
    });

    /**
     * The table carries no unique index in the entity alone -- the primary key added in
     * changelog 19.0.0 is what makes "id" a conflict target. Storing through a single
     * upsert is what keeps two parallel requests for the same vocabulary from racing:
     * one of them would otherwise fail on the duplicate key.
     */
    it('should store a fetched vocabulary with one upsert keyed on the id', async () => {
      metadataVocabularyRepository.findOneBy.mockResolvedValue(null);
      const vocabDto = { id: 'id', hasTopConcept: [] } as MetadataVocabularyDto;
      mockHttpGet(httpService, vocabDto);

      await service.getStoredMetadataVocabularyById('id');

      expect(metadataVocabularyRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'id', modifiedAt: expect.any(Date) }),
        ['id']
      );
      expect(metadataVocabularyRepository.save).not.toHaveBeenCalled();
    });
  });
});
