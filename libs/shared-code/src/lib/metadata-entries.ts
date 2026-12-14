/** What the rule needs of a profile's values; everything else stays opaque to it. */
export interface ProfileWithEntries {
  entries?: { value?: unknown }[];
}

/** What the rule needs of the metadata of a unit: its profiles and its items' profiles. */
export interface MetadataWithProfiles<P extends ProfileWithEntries> {
  profiles?: P[];
  items?: { profiles?: P[] }[];
}

// A vocabulary field starts in the metadata form as an empty list, and the form reported every field whose
// value was not undefined or null: one nothing was chosen in came as an entry with the value [] (#2483). Only
// the entry's own value counts; a chosen concept with an empty annotation is a choice.
const isUnchosen = (value: unknown): boolean => Array.isArray(value) && !value.length;

// An import brings what an old file holds, so a list in another shape stays as it came: the rule takes
// out the empty entries it can recognise and nothing else.
const withChosenOnly = <P extends ProfileWithEntries>(profiles: P[]): P[] => profiles
  .map(profile => (Array.isArray(profile?.entries) ?
    { ...profile, entries: profile.entries.filter(entry => !isUnchosen(entry?.value)) } :
    profile));

/**
 * The metadata of a unit and its items without the vocabulary fields nothing was chosen in: every entry
 * whose value is an empty list, which holds nothing whatever the field. Every other entry stays as it
 * came: a switch left at "no" is an answer. The forms' reports pass through it, and so do imports, which
 * may bring units downloaded before #2483.
 */
export function withoutUnchosenVocabularies<P extends ProfileWithEntries, M extends MetadataWithProfiles<P>>(
  metadata: M
): M {
  return {
    ...metadata,
    ...(Array.isArray(metadata.profiles) && { profiles: withChosenOnly(metadata.profiles) }),
    ...(Array.isArray(metadata.items) && {
      items: metadata.items
        .map(item => (Array.isArray(item?.profiles) ? { ...item, profiles: withChosenOnly(item.profiles) } : item))
    })
  };
}
