import { compareText, VeronaModuleKeyCollection } from '@studio-lite/shared-code';

// the module a key names, as the studio picks a version by it (`id@major.minor`)
const MODULE_KEY = /^([A-Za-z\d_-]+)@\d/;

/** The module a key names: the part before `@`, as the API builds the key from the module's id. */
export function moduleOf(key: string): string | undefined {
  return MODULE_KEY.exec(key)?.[1];
}

/** Whether a key names a later version, in the order the studio lists modules in. */
export function isLater(key: string, than: string): boolean {
  return compareText(VeronaModuleKeyCollection.getSortKey(key), VeronaModuleKeyCollection.getSortKey(than)) > 0;
}

/** The numbers of a version, without a pre-release suffix. */
export function versionNumbers(version: string | undefined): number[] | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version ?? '');
  return match ? match.slice(1).map(Number) : undefined;
}

/** What the short list asks of an installed version; the fields are those of `VeronaModuleClass`. */
export interface ListedModule {
  key: string;
  metadata: { isStable: boolean; version: string };
}

const newest = <T extends ListedModule>(versions: T[]): T | undefined => versions
  .reduce<T | undefined>((last, version) => (!last || isLater(version.key, last.key) ? version : last), undefined);

/**
 * Whether a pre-release is of a later release than a stable version. The studio lists a pre-release after
 * its release (`3.2.0-beta.1` after `3.2`), so the version numbers decide; only where one of them has none
 * to read does the studio's order.
 */
function isOfLaterRelease(preRelease: ListedModule, stable: ListedModule): boolean {
  const numbers = versionNumbers(preRelease.metadata.version);
  const stableNumbers = versionNumbers(stable.metadata.version);
  if (!numbers || !stableNumbers) return isLater(preRelease.key, stable.key);
  return (numbers.map((part, i) => part - stableNumbers[i]).find(diff => diff !== 0) ?? 0) > 0;
}

/**
 * The versions a short module selection offers (#2289): of each module the newest stable version, and its
 * newest pre-release where that is of a later release -- or, for a module without a stable version, the
 * newest pre-release. Kept besides are the versions named in `keep` (the unit's, the one chosen, the
 * workspace's default), wherever they are in `available`. Versions keep the order of `available`; what is
 * not in it is not offered, so pre-releases a workspace does not allow stay out unless kept.
 */
export function shortModuleList<T extends ListedModule>(available: T[], keep: string[]): T[] {
  const byModule = new Map<string, T[]>();
  available.forEach(version => {
    const module = moduleOf(version.key) ?? version.key;
    byModule.set(module, [...byModule.get(module) ?? [], version]);
  });
  const shown = new Set(keep);
  byModule.forEach(versions => {
    const stable = newest(versions.filter(version => version.metadata.isStable));
    const preRelease = newest(versions.filter(version => !version.metadata.isStable));
    if (stable) shown.add(stable.key);
    if (preRelease && (!stable || isOfLaterRelease(preRelease, stable))) shown.add(preRelease.key);
  });
  return available.filter(version => shown.has(version.key));
}
