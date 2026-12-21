import { isPlainObject } from './is-plain-object';

/**
 * An IQB vocabulary, `w3id.org/iqb/v<n>/…`: w3id sends it on to skohub.io. Other publishers' vocabularies, and the
 * IQB profiles (`…/iqb/p<n>/…`), have no second address.
 */
const IQB_VOCABULARY = /^https?:\/\/w3id\.org\/iqb\/v(\d+)\/(.*)$/;

/**
 * The second address of an IQB vocabulary, for when skohub.io does not answer (#2599): `w3id.org/iqb/w<n>/…`,
 * which w3id sends on to the copy in `iqb-vocabs/vocabulary-json`. That copy has `index.json` where skohub.io has
 * `index.jsonld`, in the same form and with the same concept ids. `null` for a vocabulary without a copy.
 *
 * The address needs its rule in `ids/iqb/.htaccess` of w3id, whose target keeps the `v` of vocabulary-json's
 * folders: `RewriteRule ^w([0-9]+)/(.*) https://raw.githubusercontent.com/iqb-vocabs/vocabulary-json/refs/heads/
 * master/docs/v$1/$2 [R=302,L]`. Without it, w3id answers with its page for unknown ids.
 *
 * The file is named as {@link MetadataVocabularyService} names it for the first address: a vocabulary that names
 * no file of its own is asked for its index.
 */
export function vocabularyFallbackUrl(id: string): string | null {
  const match = IQB_VOCABULARY.exec(id);
  if (!match) return null;
  const [, version, path] = match;
  let file = `${path}index.json`;
  if (path.endsWith('.json')) file = path;
  if (path.endsWith('.jsonld')) file = path.slice(0, -'ld'.length);
  return `https://w3id.org/iqb/w${version}/${file}`;
}

/**
 * Whether an answer is a vocabulary: an object with its list of top concepts. A host can answer with a page in its
 * place, HTML with status 200 -- w3id does so for an id it does not know, as a `w…` address without its rule --,
 * and that page must not be stored as the vocabulary.
 */
export function isVocabulary(data: unknown): boolean {
  return isPlainObject(data) && Array.isArray(data.hasTopConcept);
}
