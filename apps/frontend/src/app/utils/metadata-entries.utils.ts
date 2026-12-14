import { ProfileValues, UnitMetadataValues } from '@studio-lite-lib/api-dto';

// A vocabulary field starts in the form as an empty list, and the form reports every field whose value
// is not undefined or null: one nothing was chosen in came as an entry with the value [] (#2483).
const isUnchosen = (value: unknown): boolean => Array.isArray(value) && !value.length;

const withChosenOnly = (profiles?: ProfileValues[]): ProfileValues[] | undefined => profiles
  ?.map(profile => (profile.entries ?
    { ...profile, entries: profile.entries.filter(entry => !isUnchosen(entry.value)) } :
    profile));

/**
 * The metadata of a unit and its items without the vocabulary fields nothing was chosen in: every entry
 * whose value is an empty list, which holds nothing whatever the field. Every other entry stays as the
 * form reported it: a switch left at "no" is an answer.
 */
export function withoutUnchosenVocabularies(metadata: UnitMetadataValues): UnitMetadataValues {
  return {
    ...metadata,
    ...(metadata.profiles && { profiles: withChosenOnly(metadata.profiles) }),
    ...(metadata.items && {
      items: metadata.items.map(item => (item.profiles ? { ...item, profiles: withChosenOnly(item.profiles) } : item))
    })
  };
}
