/** What the rule needs of an entry; everything else stays opaque to it. */
export interface EntryWithValue {
  value?: unknown;
  valueAsText?: unknown;
}

/** What the rule needs of a profile's values. */
export interface ProfileWithEntries {
  entries?: EntryWithValue[];
}

/** What the rule needs of the metadata of a unit: its profiles and its items' profiles. */
export interface MetadataWithProfiles<P extends ProfileWithEntries> {
  profiles?: P[];
  items?: { profiles?: P[] }[];
}

type Text = { lang?: unknown; value?: unknown };

// A text of the profile, or of a value's texts: an object with a string value, or a language without one -- a
// language of the field nobody wrote in comes from the form without a value. A vocabulary concept carries an id.
const isText = (item: unknown): item is Text => {
  if (!item || typeof item !== 'object' || Array.isArray(item) || 'id' in item) return false;
  const { value } = item as Text;
  return typeof value === 'string' || ('lang' in item && (value === undefined || value === null));
};

// A number emptied again; metadata-components before 1.3.0 read it back as NaN and stored that at the next edit.
const isWithoutNumber = (raw: unknown): boolean => raw === '' || raw === 'NaN';

const isWritten = (text: Text): boolean => typeof text.value === 'string' && !!text.value.trim();

// A simple value -- a switch, a number, a time -- comes from the form as { raw, asText }; the legacy form
// stored the raw value as a plain string, with its text in the entry's `valueAsText`: one object or a list.
const simpleOf = (value: unknown): { raw?: unknown; asText?: unknown } | undefined => (
  value && typeof value === 'object' && !Array.isArray(value) ? value as { raw?: unknown; asText?: unknown } : undefined
);

const rawOf = (value: unknown): unknown => {
  const simple = simpleOf(value);
  return simple ? simple.raw : value;
};

// A time field holds seconds and is written as minutes:seconds, `00:00` for 0; a number field writes 0 as `0`.
const isTimeAtZero = (entry: EntryWithValue): boolean => {
  const simple = simpleOf(entry.value);
  if (rawOf(entry.value) !== '0') return false;
  const stored = simple?.asText ?? entry.valueAsText;
  const texts: unknown[] = Array.isArray(stored) ? stored : [stored];
  return !!texts.length &&
    texts.every(text => isText(text) && typeof text.value === 'string' && /^0+:0+$/.test(text.value));
};

/**
 * The entry without what holds nothing, or undefined when nothing is left (#2483, #2495, #2496):
 * - a vocabulary field nothing was chosen in, whose value is an empty list;
 * - a text emptied again or holding blanks only, in every language it has, written in or not; of a text in
 *   several languages only the languages it was written in stay;
 * - a time set back to 00:00;
 * - a simple value without a raw value: a number emptied again, a switch stored without one.
 * A number of 0 is an answer. Only the entry's own value counts: a chosen concept with an empty annotation is a
 * choice. An entry of another shape stays as it came.
 */
const withoutEmptyParts = <E extends EntryWithValue>(entry: E): E | undefined => {
  if (!entry || typeof entry !== 'object') return entry;
  const { value } = entry;
  if (Array.isArray(value) && !value.length) return undefined;
  if (Array.isArray(value) && value.every(isText)) {
    const written = value.filter(isWritten);
    if (!written.length) return undefined;
    return written.length === value.length ? entry : { ...entry, value: written };
  }
  return isWithoutNumber(rawOf(value)) || isTimeAtZero(entry) ? undefined : entry;
};

// A switch at "no": the value every switch starts with, which the form reports whatever was touched.
const isSwitchAtNo = (entry: unknown): boolean => !!entry && typeof entry === 'object' &&
  rawOf((entry as EntryWithValue).value) === 'false';

/**
 * The entries of a profile without those that hold nothing. Where nothing else is left but switches at
 * "no", they go too: they say only what every switch starts with. Once a field of the profile holds a value --
 * a switch at "yes" included -- every switch stays, the untouched ones as "no".
 */
const withAnswersOf = <E extends EntryWithValue>(entries: E[]): E[] => {
  const kept = entries.flatMap(entry => {
    const answer = withoutEmptyParts(entry);
    return answer === undefined ? [] : [answer];
  });
  return kept.every(isSwitchAtNo) ? [] : kept;
};

// An import brings what an old file holds, so a list in another shape stays as it came: the rule takes
// out the empty entries it can recognise and nothing else. A profile left without entries goes as a whole,
// so that its stored row goes too: a unit or item where nothing was filled in holds no profile, as one never
// opened does.
const withAnswersOnly = <P extends ProfileWithEntries>(profiles: P[]): P[] => profiles
  .flatMap(profile => {
    if (!Array.isArray(profile?.entries)) return [profile];
    const entries = withAnswersOf(profile.entries);
    return entries.length ? [{ ...profile, entries }] : [];
  });

/**
 * The metadata of a unit and its items without the entries that hold nothing (see `withoutEmptyParts` and
 * `withAnswersOf`).
 * The forms' reports pass through it, and so do imports, which may bring units downloaded before.
 */
export function withoutEmptyEntries<M extends MetadataWithProfiles<ProfileWithEntries>>(metadata: M): M {
  return {
    ...metadata,
    ...(Array.isArray(metadata.profiles) && { profiles: withAnswersOnly(metadata.profiles) }),
    ...(Array.isArray(metadata.items) && {
      items: metadata.items
        .map(item => (Array.isArray(item?.profiles) ? { ...item, profiles: withAnswersOnly(item.profiles) } : item))
    })
  };
}
