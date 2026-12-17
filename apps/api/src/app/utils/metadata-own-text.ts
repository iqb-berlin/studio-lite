import { MetadataValuesEntry } from '@studio-lite-lib/api-dto';

type SimpleValue = { raw?: unknown; asText?: unknown };

const isWritten = (text: unknown): boolean => !!text && typeof text === 'object' &&
  ![undefined, null, ''].includes((text as { value?: string | null }).value);

// The texts of a `valueAsText` or `asText` that say something; older forms stored one object instead of a list.
const textsOf = (stored: unknown): unknown[] => (Array.isArray(stored) ? stored : [stored]).filter(isWritten);

// A vocabulary term or a text of a text field: what carries its own text. A language nobody wrote in has no value.
const isTermOrText = (item: unknown): boolean => !!item && typeof item === 'object' &&
  ('id' in item || 'lang' in item || typeof (item as { value?: unknown }).value === 'string');

/**
 * The entry as the schema metadata-values@3.x has it, for storing: without `valueAsText`, which the schema does
 * not know and the API adds when reading (`ensureValueAsText`), and with its text in the value itself (#2484).
 * - Of a simple value -- yes/no, a number, a time -- `valueAsText` can be the only text there is: the older forms
 *   and the import keep the raw value as a plain string. It moves into the value then, as { raw, asText }, the
 *   shape the form stores. A text the value has already stays.
 * - A vocabulary term and a text carry their own.
 * - An entry of another shape stays as it came: what its text is, only `valueAsText` may say.
 */
export function withOwnText(entry: MetadataValuesEntry): MetadataValuesEntry {
  if (!entry || typeof entry !== 'object' || !('valueAsText' in entry)) return entry;
  const { valueAsText, ...own } = entry;
  const value: unknown = entry.value;
  if (Array.isArray(value)) return value.every(isTermOrText) ? own as MetadataValuesEntry : entry;
  const simple: SimpleValue | undefined = typeof value === 'string' ? { raw: value } : value as SimpleValue | undefined;
  if (typeof simple?.raw !== 'string') return entry;
  const texts = textsOf(valueAsText);
  if (!texts.length || textsOf(simple.asText).length) return own as MetadataValuesEntry;
  return { ...own, value: { ...simple, asText: texts } } as unknown as MetadataValuesEntry;
}
