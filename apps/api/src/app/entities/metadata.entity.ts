import { Column, PrimaryGeneratedColumn, ValueTransformer } from 'typeorm';
import { MetadataValuesEntry } from '@studio-lite-lib/api-dto';
import { toW3idProfileId } from '@studio-lite/shared-code';
import { withOwnText } from '../utils/metadata-own-text';

/**
 * Rewrites the legacy github spelling of an IQB profile id to its canonical w3id
 * form on the way into the database (#1570). Sitting on the column that both
 * UnitMetadata and UnitItemMetadata inherit, this closes the set of writers: no
 * code path — patchMetadata, the unit copy, the item endpoints, or one added
 * later — can persist a profile id in the retired spelling and undo the 19.0.0
 * migration.
 *
 * Reading canonicalizes as well, because the migration cannot be exhaustive: it
 * rewrites the github spelling but leaves w3id variants (a missing trailing slash,
 * `http://`, the `www.` alias) as they are, and its patterns are case-sensitive
 * where the code's are not. Such a row would otherwise come back in a spelling
 * that no longer equals the one a write produces, and reconcileProfilesByProfileId
 * compares exactly — it would delete the existing row and insert a new one instead
 * of updating it. Canonicalizing on the way out heals those rows on first read.
 */
export const profileIdTransformer: ValueTransformer = {
  to: (value?: string): string | undefined => (value ? toW3idProfileId(value) : value),
  from: (value?: string): string | undefined => (value ? toW3idProfileId(value) : value)
};

/**
 * Stores the entries without `valueAsText`, their text in the value itself (#2484). The studio sends back profiles
 * nobody edited as the API gave them, and a copy and an import carry the field as well; on the column none of them
 * can store it. Reading leaves the entries as they are: the API adds the field where it answers with metadata.
 */
export const entriesTransformer: ValueTransformer = {
  to: (entries?: MetadataValuesEntry[]): MetadataValuesEntry[] | undefined => (
    Array.isArray(entries) ? entries.map(withOwnText) : entries
  ),
  from: (entries?: MetadataValuesEntry[]): MetadataValuesEntry[] | undefined => entries
};

/**
 * What every metadata row has, whatever it is attached to: the profile it follows, the entries
 * filled in under that profile, and the profile's `order` (see `profile-order.ts`). Not a table of
 * its own -- {@link UnitMetadata} and {@link UnitItemMetadata} inherit it and each add the column
 * that says what the row belongs to.
 */
class Metadata {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    type: 'jsonb',
    array: false,
    default: () => "'[]'",
    nullable: false,
    transformer: entriesTransformer
  })
  entries: MetadataValuesEntry[] = [];

  @Column({
    name: 'profile_id',
    transformer: profileIdTransformer
  })
  profileId: string;

  @Column({
    name: 'order',
    type: 'integer',
    default: -1
  })
  order: number;

  @Column({
    type: 'timestamp with time zone',
    name: 'created_at'
  })
  createdAt: Date;

  @Column({
    type: 'timestamp with time zone',
    name: 'changed_at'
  })
  changedAt: Date;
}

export default Metadata;
