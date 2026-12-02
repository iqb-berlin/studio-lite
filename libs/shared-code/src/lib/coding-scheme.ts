import {
  CodingSchemeData,
  VariableCodingData
} from '@iqbspecs/coding-scheme/coding-scheme.interface';

/*
 * What both export formats read from a unit's coding scheme, and the unit check with them (#2135).
 */

/** Whether the unit has a coding scheme -- what decides whether the export writes one. */
export function hasCodingScheme(scheme?: string | null): boolean {
  return !!scheme;
}

function parseCodings(scheme: string | null | undefined): VariableCodingData[] {
  if (!scheme) return [];
  let codingScheme: Partial<CodingSchemeData> | null;
  try {
    codingScheme = JSON.parse(scheme) as Partial<CodingSchemeData> | null;
  } catch {
    return [];
  }
  const codings: unknown = codingScheme?.variableCodings;
  if (!Array.isArray(codings)) return [];
  return codings.filter((coding: unknown): coding is VariableCodingData => !!coding && typeof coding === 'object');
}

function isDerived(coding: VariableCodingData): boolean {
  return coding.sourceType !== 'BASE' && coding.sourceType !== 'BASE_NO_VALUE';
}

/**
 * The codings of a scheme that derive a variable rather than code one the player reports -- what
 * the XML export and the unit check list as derived variables. An unreadable scheme derives nothing,
 * and neither does an entry that is no coding: the export check asks this of every unit of a
 * workspace, and one broken scheme must not fail it for all of them (#2135).
 */
export function parseDerivedCodings(scheme: string | null | undefined): VariableCodingData[] {
  return parseCodings(scheme).filter(isDerived);
}

/**
 * The id a derived variable is exported under: its alias, or its id where it has none. The
 * conflict check asks the same, so it names exactly the ids the export writes (#2119).
 */
export function derivedVariableId(coding: Pick<VariableCodingData, 'id' | 'alias'>): string {
  return coding.alias || coding.id;
}

/**
 * Resolve technical base IDs against the saved definition. A coding can outlive its base variable.
 * Publish a derived entry only after all of its sources resolve, so cycles and incomplete chains
 * cannot contribute partial lists. The queue also handles deep imported schemes without recursion.
 */
export function exportedDerivedVariables(
  scheme: string | null | undefined,
  variables: readonly { id: string; alias?: string; type: string }[],
  onUnresolved?: (id: string) => void
): { id: string; basedOn: string[] }[] {
  const codings = parseCodings(scheme).filter(c => typeof c.id === 'string' && c.id && c.sourceType);
  // The definition may have changed since the scheme was saved. Include uncoded elements,
  // and keep orphaned codings in the index so their IDs cannot resolve to somebody else's alias.
  const bases = new Map<string, typeof variables[number] | null>();
  variables.forEach(variable => {
    if (variable?.id) bases.set(variable.id, bases.has(variable.id) ? null : variable);
  });
  const codedIds = new Set(codings.map(c => c.id));
  bases.forEach((base, id) => {
    if (!codedIds.has(id)) codings.push({ id, alias: base?.alias, sourceType: 'BASE' });
  });

  interface SourceNode {
    coding: VariableCodingData;
    sources: SourceNode[];
    dependents: SourceNode[];
    remaining: number;
    basedOn: string[];
  }
  const nodes: SourceNode[] = codings.map(coding => ({
    coding, sources: [], dependents: [], remaining: 0, basedOn: []
  }));
  function indexBy(key: 'id' | 'alias') {
    const index = new Map<string, SourceNode | null>();
    nodes.forEach(node => {
      const { coding } = node;
      const name = key === 'alias' && !isDerived(coding) ?
        bases.get(coding.id)?.alias || coding.alias : coding[key];
      if (name) index.set(name, index.has(name) ? null : node);
    });
    return index;
  }
  const ids = indexBy('id');
  const aliases = indexBy('alias');
  const ready: SourceNode[] = [];
  nodes.forEach(node => {
    const { coding } = node;
    if (ids.get(coding.id) !== node) return;
    if (!isDerived(coding)) {
      const base = bases.get(coding.id);
      if (base) {
        if (coding.sourceType === 'BASE' && base.type !== 'no-value' && base.type !== 'NO_VALUE') {
          node.basedOn.push(coding.id);
        }
        ready.push(node);
      }
    } else if (!bases.has(coding.id) && Array.isArray(coding.deriveSources) && coding.deriveSources.length) {
      // Missing or ambiguous sources never decrement this count. Their dependents stay unresolved.
      node.remaining = coding.deriveSources.length;
      coding.deriveSources.forEach(ref => {
        if (typeof ref !== 'string' || !ref) return;
        const source = ids.has(ref) ? ids.get(ref) : aliases.get(ref);
        if (source) {
          node.sources.push(source);
          source.dependents.push(node);
        }
      });
    }
  });
  const complete = new Set<SourceNode>();
  for (let i = 0; i < ready.length; i++) {
    ready[i].dependents.forEach(dependent => {
      dependent.remaining -= 1;
      if (dependent.remaining === 0) {
        const ordered = new Set<string>();
        dependent.sources.forEach(source => source.basedOn.forEach(id => ordered.add(id)));
        dependent.basedOn = Array.from(ordered);
        complete.add(dependent);
        ready.push(dependent);
      }
    });
  }
  return nodes.flatMap(node => {
    if (!isDerived(node.coding)) return [];
    const id = derivedVariableId(node.coding);
    if (complete.has(node)) return [{ id, basedOn: node.basedOn }];
    onUnresolved?.(id);
    return [];
  });
}

/**
 * The scheme as the server stores it once the variables of the unit are saved: a base coding takes the
 * name of its element; the coding of an element without a value goes with the element, as it has
 * nothing to code; a base coding whose element is gone stays, so that the schemer shows it as
 * orphaned. The save of the definition asks it of the variables it receives, the unit check of those
 * the editor reports before they are saved (#2135); both ask here, so that they cannot drift apart.
 *
 * A scheme without a list of codings stays as it is: one stored before 9.3.0 may have none, or be no
 * JSON at all, and the save must not fail on it (#2057).
 */
export function schemeWithVariables(
  scheme: string,
  variables: readonly { id: string; alias?: string }[]
): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(scheme);
  } catch {
    return scheme;
  }
  const schemeObject = parsed as Partial<CodingSchemeData> | null;
  const codings: unknown = schemeObject?.variableCodings;
  if (!Array.isArray(codings)) return scheme;
  // the first variable of an id names its codings, as the save always did; a list that is not one, or
  // an entry that is no variable, must not fail the save or the unit check
  const names = new Map<string, string>();
  (Array.isArray(variables) ? variables : [])
    .filter(variable => !!variable && typeof variable === 'object')
    .forEach(variable => {
      if (!names.has(variable.id)) names.set(variable.id, variable.alias || variable.id);
    });
  const variableCodings = codings
    .map((coding: unknown) => {
      if (!coding || typeof coding !== 'object') return coding;
      const { id, sourceType } = coding as VariableCodingData;
      const name = names.get(id);
      if (sourceType === 'BASE_NO_VALUE') return name === undefined ? undefined : { ...coding, alias: name };
      if (sourceType === 'BASE' && name !== undefined) return { ...coding, alias: name };
      return coding;
    })
    .filter(coding => coding !== undefined);
  return JSON.stringify({ ...schemeObject, variableCodings });
}
