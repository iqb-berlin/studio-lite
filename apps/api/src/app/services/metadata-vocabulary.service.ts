import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { MetadataVocabularyDto } from '@studio-lite-lib/api-dto';
import MetadataVocabulary from '../entities/metadata-vocabulary.entity';
import { fetchFromOutside } from '../utils/fetch-from-outside';

/**
 * The controlled vocabularies a profile's fields draw their values from, cached much like the
 * profiles themselves ({@link MetadataProfileService}): read from the database, refreshed in the
 * background, fetched on first use.
 *
 * A vocabulary is addressed by its URL, and one that does not name a document itself is asked for
 * its `index.jsonld`. A fetch that fails or does not answer is tried again and then given up on
 * ({@link fetchFromOutside}): the studio keeps working with the copy it has.
 */
@Injectable()
export class MetadataVocabularyService {
  constructor(
    @InjectRepository(MetadataVocabulary)
    private metadataVocabularyRepository: Repository<MetadataVocabulary>,
    private http: HttpService) {}

  async getStoredMetadataVocabularyById(id: string): Promise<MetadataVocabularyDto | null> {
    const storedVocabulary = await this.metadataVocabularyRepository
      .findOneBy({ id: id });
    if (storedVocabulary) {
      // without await to update the stored vocabulary in the background; a failed fetch or a failed
      // write must not escape as an unhandled rejection on a read path (as in MetadataProfileService)
      this.getMetadataVocabulary(id).catch(() => undefined);
      return storedVocabulary;
    }
    return this.getMetadataVocabulary(id);
  }

  /**
   * DB-only read, without the refresh in the background: for read paths that only need the stored
   * vocabulary -- the term labels of every unit of a units list -- so they do not fetch it per unit.
   */
  getStoredMetadataVocabularyFromDb(id: string): Promise<MetadataVocabulary | null> {
    return this.metadataVocabularyRepository.findOneBy({ id: id });
  }

  /**
   * The vocabulary is stored and returned under the id it was asked for, not under the one it declares itself, as
   * the profiles are (#1570): `…/v05/r1/index.json` declares `…/v05/r1/`, so its copy was never found and every read
   * fetched it again (#2424).
   */
  private async getMetadataVocabulary(id: string): Promise<MetadataVocabularyDto | null> {
    const url = id.endsWith('.json') || id.endsWith('.jsonld') ? id : `${id}index.jsonld`;
    const vocabulary = await fetchFromOutside<MetadataVocabularyDto>(this.http, url);
    if (!vocabulary) return null;
    const keyedVocabulary = { ...vocabulary, id };
    await this.storeVocabulary(keyedVocabulary);
    return keyedVocabulary;
  }

  /**
   * One upsert rather than a lookup followed by an insert or a save: two parallel requests for the
   * same vocabulary both saw nothing and both inserted. That is the normal case, not a rare one --
   * getProfileVocabularies resolves a profile's vocabularies with Promise.all and the item profiles
   * name the same vocabulary more than once. Now that the table has its primary key, the loser of
   * that race would fail on the duplicate key instead of quietly adding another row.
   */
  private async storeVocabulary(vocabulary: MetadataVocabularyDto): Promise<void> {
    await this.metadataVocabularyRepository
      .upsert({ ...vocabulary, modifiedAt: new Date() }, ['id']);
  }
}
