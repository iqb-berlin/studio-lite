import { MetadataValuesEntry, TopConcept, VocabularyValueEntry } from '@studio-lite-lib/api-dto';
import { compareText } from '@studio-lite/shared-code';
import { valueTextsIn, textIn } from '../../../utils/metadata-language.utils';
import { DurationService } from '../../metadata/services/duration.service';
import { DiagramField, DiagramSubject } from './diagram-fields.utils';

/** A place on an axis: a term, an answer, a range of numbers. `NO_VALUE` is the place of those without a value. */
export interface DiagramCategory {
  id: string;
  text: string;
}

export interface DiagramAxis {
  /** missing where the axis has a single place for all, as no field was chosen for it */
  field?: DiagramField;
  /** the places in the order of the axis; that of those without a value last, and only if there are some */
  categories: DiagramCategory[];
  /** the ids of the places a subject stands at: several for several terms */
  placesOf: (subject: DiagramSubject) => string[];
}

export interface DiagramAxisOptions {
  /** the single terms of a vocabulary instead of its areas */
  terms: boolean;
  language: string;
  /** what the place of those without a value is called */
  noValue: string;
}

export const NO_VALUE = '';
/** The place of the rare values put together where a diagram has no colour for each. */
export const OTHERS = 'diagram-others';
/** An axis no field was chosen for. */
export const ONE_PLACE: DiagramAxis = { categories: [{ id: 'all', text: '' }], placesOf: () => ['all'] };
/** More ranges than this are hard to take in; a field with no more values than this shows them as they are. */
export const MAX_RANGES = 8;
// so that a range of times begins at a round one, where 1, 2 and 5 times a power of ten would not
const DURATION_STEPS = [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];

export function isNumberField(field: DiagramField | undefined): boolean {
  return field?.kind === 'number' || field?.kind === 'duration';
}

// The form stores a yes/no value and a number as { raw, asText }, older studios as a plain string; in old rows they
// may be a number or a boolean
const rawOf = (value: unknown): string | undefined => {
  const raw = value && typeof value === 'object' ? (value as { raw?: unknown }).raw : value;
  return ['string', 'number', 'boolean'].includes(typeof raw) ? String(raw) : undefined;
};

/** The number a field holds, a time in seconds; `undefined` where it holds none. */
export function numberOf(entry: MetadataValuesEntry | undefined): number | undefined {
  const raw = rawOf(entry?.value)?.trim();
  const value = raw ? Number(raw) : NaN;
  return Number.isFinite(value) ? value : undefined;
}

export function numberText(value: number, field: DiagramField, language: string): string {
  if (field.kind !== 'duration') return value.toLocaleString(language, { maximumFractionDigits: 10 });
  const { minutes, seconds } = DurationService.convertSecondsToMinutes(value);
  return `${minutes}:${seconds}`;
}

// 0.3 / 0.1 is a little less than 3: without the rest, a number on a bound fell into the range before
const rangeOf = (value: number, step: number): number => Math.floor(value / step + 1e-9);

/** The smallest round step that covers the numbers with no more than `MAX_RANGES` ranges. */
export function roundStep(min: number, max: number, field: DiagramField): number {
  const ranges = (step: number) => rangeOf(max, step) - rangeOf(min, step) + 1;
  const round = field.kind === 'duration' ? DURATION_STEPS.find(step => ranges(step) <= MAX_RANGES) : undefined;
  if (round) return round;
  const power = 10 ** Math.floor(Math.log10(Math.max(max - min, Number.MIN_VALUE) / MAX_RANGES));
  return [1, 2, 5, 10, 20].map(factor => factor * power).find(step => ranges(step) <= MAX_RANGES) ?? 50 * power;
}

/** Round numbers from below the smallest to above the largest, for an axis where each number has its exact place. */
export function numberTicks(values: number[], field: DiagramField): number[] {
  if (!values.length) return [0, 1];
  const [min, max] = [Math.min(...values), Math.max(...values)];
  // a single number stands in the middle, but no axis goes below 0 for it: there are no times or counts there
  const below = min >= 0 ? Math.max(0, min - 1) : min - 1;
  const [from, to] = min === max ? [below, max + 1] : [min, max];
  const step = roundStep(from, to, field);
  const first = rangeOf(from, step);
  const last = Math.ceil(to / step - 1e-9);
  // rounded, as 3 * 0.1 is a little more than 0.3
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toPrecision(12)));
}

type Places = Pick<DiagramAxis, 'categories' | 'placesOf'>;

const numberPlaces = (field: DiagramField, subjects: DiagramSubject[], language: string): Places => {
  const valueOf = (subject: DiagramSubject) => numberOf(subject.entries[field.key]);
  const values = [...new Set(subjects.map(valueOf))]
    .filter((value): value is number => value !== undefined)
    .sort((a, b) => a - b);
  if (values.length <= MAX_RANGES) {
    return {
      categories: values.map(value => ({ id: String(value), text: numberText(value, field, language) })),
      placesOf: subject => {
        const value = valueOf(subject);
        return value === undefined ? [] : [String(value)];
      }
    };
  }
  const [min, max] = [values[0], values[values.length - 1]];
  const step = roundStep(min, max, field);
  const first = rangeOf(min, step);
  const whole = values.every(Number.isInteger) && Number.isInteger(step);
  // the empty ranges between as well: without them, the axis would not be even
  const ranges = Array.from({ length: rangeOf(max, step) - first + 1 }, (_, index) => first + index);
  const textOf = (range: number) => {
    const from = numberText(range * step, field, language);
    // whole numbers name the last one of the range, others the bound that is no longer part of it
    if (!whole) return `${from} – < ${numberText((range + 1) * step, field, language)}`;
    return step === 1 ? from : `${from} – ${numberText((range + 1) * step - 1, field, language)}`;
  };
  return {
    categories: ranges.map(range => ({ id: String(range), text: textOf(range) })),
    placesOf: subject => {
      const value = valueOf(subject);
      return value === undefined ? [] : [String(rangeOf(value, step))];
    }
  };
};

const termsOf = (entry: MetadataValuesEntry | undefined): VocabularyValueEntry[] => (
  Array.isArray(entry?.value) ?
    (entry.value as VocabularyValueEntry[]).filter(term => !!term?.id) :
    []
);

const vocabularyPlaces = (
  field: DiagramField, subjects: DiagramSubject[], { terms, language }: DiagramAxisOptions
): Places => {
  const byArea = field.hasAreas && !terms;
  const placeOfTerm = new Map<string, string>();
  const inOrder: DiagramCategory[] = [];
  const add = (concept: TopConcept, area: TopConcept | null) => {
    placeOfTerm.set(concept.id, (byArea && area ? area : concept).id);
    if (!byArea || !area) {
      const label = concept.prefLabel?.[language] ?? Object.values(concept.prefLabel ?? {})[0] ?? concept.id;
      const notation = field.hideNumbering ? '' : concept.notation?.[0] ?? '';
      inOrder.push({ id: concept.id, text: `${notation} ${label}`.trim() });
    }
    concept.narrower?.forEach(narrower => add(narrower, area ?? concept));
  };
  field.concepts.forEach(concept => add(concept, null));
  // A term the vocabulary no longer has, or all of them where it could not be loaded, with the label stored
  const unknown = new Map<string, string>();
  subjects.flatMap(subject => termsOf(subject.entries[field.key]))
    .filter(term => !placeOfTerm.has(term.id))
    .forEach(term => unknown.set(term.id, textIn(term.label ?? term.text, language) || term.id));
  return {
    categories: [
      ...inOrder,
      ...[...unknown].map(([id, text]) => ({ id, text })).sort((a, b) => compareText(a.text, b.text))
    ],
    placesOf: subject => [...new Set(
      termsOf(subject.entries[field.key]).map(term => placeOfTerm.get(term.id) ?? term.id)
    )]
  };
};

const textPlaces = (field: DiagramField, subjects: DiagramSubject[], language: string): Places => {
  const textOf = (subject: DiagramSubject) => {
    const entry = subject.entries[field.key];
    return entry ? valueTextsIn(entry, language).map(text => text.value?.trim()).filter(Boolean).join(', ') : '';
  };
  return {
    categories: [...new Set(subjects.map(textOf))].filter(Boolean).sort(compareText).map(text => ({ id: text, text })),
    placesOf: subject => [textOf(subject)].filter(Boolean)
  };
};

const yesNoPlaces = (field: DiagramField): Places => ({
  categories: [
    { id: 'true', text: field.yesNo?.true ?? 'true' },
    { id: 'false', text: field.yesNo?.false ?? 'false' }
  ],
  placesOf: subject => [rawOf(subject.entries[field.key]?.value) ?? ''].filter(raw => raw === 'true' || raw === 'false')
});

/**
 * The places of an axis and who stands at them. Terms keep the order of their vocabulary, as "very low" to "very
 * high" has one the alphabet does not; only those that occur get a place, as a vocabulary may have more than a
 * hundred. Numbers are put in ranges.
 */
export function diagramAxis(
  field: DiagramField, subjects: DiagramSubject[], options: DiagramAxisOptions
): DiagramAxis {
  const places = (): Places => {
    switch (field.kind) {
      case 'vocabulary': return vocabularyPlaces(field, subjects, options);
      case 'boolean': return yesNoPlaces(field);
      case 'number':
      case 'duration': return numberPlaces(field, subjects, options.language);
      default: return textPlaces(field, subjects, options.language);
    }
  };
  const { categories, placesOf } = places();
  const placesOrNone = (subject: DiagramSubject) => {
    const found = placesOf(subject);
    return found.length ? found : [NO_VALUE];
  };
  const taken = new Set(subjects.flatMap(placesOrNone));
  return {
    field,
    categories: [
      ...categories.filter(category => isNumberField(field) || taken.has(category.id)),
      ...(taken.has(NO_VALUE) ? [{ id: NO_VALUE, text: options.noValue }] : [])
    ],
    placesOf: placesOrNone
  };
}

/**
 * The axis with no more than `most` values: the rarest beyond them are put together, after the others. Those without
 * a value keep their own place and do not count.
 */
export function withoutRareValues(
  axis: DiagramAxis, subjects: DiagramSubject[], most: number, othersText: (count: number) => string
): DiagramAxis {
  const values = axis.categories.filter(({ id }) => id !== NO_VALUE);
  if (values.length <= most) return axis;
  const counts = new Map<string, number>();
  subjects.flatMap(axis.placesOf).forEach(id => counts.set(id, (counts.get(id) ?? 0) + 1));
  const kept = new Set([...values]
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
    .slice(0, most)
    .map(({ id }) => id));
  return {
    field: axis.field,
    categories: [
      ...values.filter(({ id }) => kept.has(id)),
      { id: OTHERS, text: othersText(values.length - most) },
      ...axis.categories.filter(({ id }) => id === NO_VALUE)
    ],
    placesOf: subject => [...new Set(
      axis.placesOf(subject).map(id => (kept.has(id) || id === NO_VALUE ? id : OTHERS))
    )]
  };
}
