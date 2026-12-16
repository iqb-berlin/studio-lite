import {
  MetadataValuesEntry, ProfileValues, TopConcept, UnitMetadataReportDto
} from '@studio-lite-lib/api-dto';
import {
  MDProfileEntry, ProfileEntryParametersBoolean, ProfileEntryParametersNumber, ProfileEntryParametersText,
  ProfileEntryParametersVocabulary
} from '@iqbspecs/metadata-profile';
import { isCurrentFromOrder } from '@studio-lite/shared-code';
import { textIn } from '../../../utils/metadata-language.utils';
import { filterKind, MetadataFilterKind } from '../../../utils/metadata-filter.utils';

/** What a diagram counts. */
export type DiagramLevel = 'units' | 'items';

/** A profile field an axis can show. */
export interface DiagramField {
  /** whose field it is, and its id, as the address names it: `unit.w8`, `item.s4`; both profiles may use an id */
  key: string;
  name: string;
  kind: MetadataFilterKind;
  /** the names of yes and no, for a yes/no field */
  yesNo?: { true: string; false: string };
  /** the terms of a vocabulary field, as its vocabulary orders them; empty where it could not be loaded */
  concepts: TopConcept[];
  /** whether its values may lie below the top level of the vocabulary, so that its areas group them */
  hasAreas: boolean;
  hideNumbering: boolean;
}

/** A unit or an item, with the metadata of both by the key of the field. */
export interface DiagramSubject {
  unitId: number;
  unitKey: string;
  unitName?: string;
  /** `null` for a unit; the empty string for an item without an id */
  itemId: string | null;
  entries: Record<string, MetadataValuesEntry>;
}

// A text over several lines, or with markup, has no place beside an axis
const isSingleLine = (entry: MDProfileEntry): boolean => !['MULTILINE', 'HTML']
  .includes((entry.parameters as ProfileEntryParametersText | null)?.format?.toUpperCase() ?? '');

const fieldOf = (
  source: 'unit' | 'item', entry: MDProfileEntry, conceptsOf: (url: string) => TopConcept[], language: string
): DiagramField => {
  const kind = filterKind(entry.type, !!(entry.parameters as ProfileEntryParametersNumber | null)?.isPeriodSeconds);
  const vocabulary = kind === 'vocabulary' ? entry.parameters as ProfileEntryParametersVocabulary | null : null;
  const answers = kind === 'boolean' ? entry.parameters as ProfileEntryParametersBoolean | null : null;
  const concepts = vocabulary ? conceptsOf(vocabulary.url) : [];
  return {
    key: `${source}.${entry.id}`,
    name: textIn(entry.label, language) || entry.id,
    kind,
    ...(kind === 'boolean' && {
      yesNo: {
        true: textIn(answers?.trueLabel, language) || 'true', false: textIn(answers?.falseLabel, language) || 'false'
      }
    }),
    concepts,
    hasAreas: vocabulary?.maxLevel !== 1 && concepts.some(concept => !!concept.narrower?.length),
    hideNumbering: !!vocabulary?.hideNumbering
  };
};

/**
 * The fields the axes of a diagram can show, in the order of the profiles: for units those of their profile, for
 * items those of theirs, then those of the unit they belong to.
 */
export function diagramFields(
  level: DiagramLevel,
  profiles: { unit: MDProfileEntry[]; item: MDProfileEntry[] },
  conceptsOf: (vocabularyUrl: string) => TopConcept[],
  language: string
): DiagramField[] {
  const fields = (source: 'unit' | 'item') => profiles[source]
    .filter(isSingleLine)
    .map(entry => fieldOf(source, entry, conceptsOf, language));
  return level === 'items' ? [...fields('item'), ...fields('unit')] : fields('unit');
}

/**
 * The field an axis shows: the one the address names, if the profiles have it. Otherwise one that is filled in at
 * all, with few values, as a term or yes and no, and not the one on the other axis where there is a choice.
 */
export function chosenField(
  fields: DiagramField[], key: string | null, subjects: DiagramSubject[], other?: DiagramField
): DiagramField | undefined {
  const named = fields.find(field => field.key === key);
  if (named) return named;
  const free = fields.filter(field => field !== other);
  const filled = free.filter(field => subjects.some(subject => field.key in subject.entries));
  const hasFewValues = (field: DiagramField) => field.kind === 'vocabulary' || field.kind === 'boolean';
  return filled.find(hasFewValues) ?? filled[0] ?? free.find(hasFewValues) ?? free[0] ?? fields[0];
}

const entriesOf = (source: 'unit' | 'item', profiles: ProfileValues[] | undefined) => Object.fromEntries(
  (profiles?.find(profile => isCurrentFromOrder(profile.order))?.entries ?? [])
    .map(entry => [`${source}.${entry.id}`, entry])
);

/** The units, or the items of all of them, in the order of the report; an item has the fields of its unit as well. */
export function diagramSubjects(
  level: DiagramLevel, report: UnitMetadataReportDto[], unitNames: Map<number, string | undefined>
): DiagramSubject[] {
  return report.flatMap(({ id, key, metadata }) => {
    const unit: DiagramSubject = {
      unitId: id,
      unitKey: key,
      unitName: unitNames.get(id),
      itemId: null,
      entries: entriesOf('unit', metadata?.profiles)
    };
    if (level === 'units') return [unit];
    return (metadata?.items ?? []).map(item => ({
      ...unit, itemId: item.id ?? '', entries: { ...unit.entries, ...entriesOf('item', item.profiles) }
    }));
  });
}
