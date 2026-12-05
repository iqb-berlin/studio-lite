// major.minor.patch, an optional pre-release after "-" and optional build metadata after "+"
const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/;

interface Version {
  release: number[];
  preRelease: string[];
}

function parseVersion(version: unknown): Version | null {
  if (typeof version !== 'string') return null;
  const match = VERSION_PATTERN.exec(version.trim());
  if (!match) return null;
  return {
    release: [match[1], match[2], match[3]].map(Number),
    preRelease: match[4] ? match[4].split('.') : []
  };
}

function compareIdentifiers(a: string, b: string): number {
  const aIsNumber = /^\d+$/.test(a);
  const bIsNumber = /^\d+$/.test(b);
  if (aIsNumber && bIsNumber) return Number(a) - Number(b);
  if (aIsNumber) return -1;
  if (bIsNumber) return 1;
  // Semantic Versioning orders these by ASCII, not as a person would sort text
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function comparePreRelease(a: string[], b: string[]): number {
  // a release ranks above every pre-release of it
  if (!a.length || !b.length) return b.length - a.length;
  const length = Math.min(a.length, b.length);
  const firstDifference = a.slice(0, length)
    .map((identifier, i) => compareIdentifiers(identifier, b[i]))
    .find(difference => difference !== 0);
  return firstDifference ?? a.length - b.length;
}

/**
 * Whether `version` ranks below `than` as Semantic Versioning orders them: numbers as numbers (3.1.10
 * above 3.1.9), a pre-release below its release (3.1.0-RC1 below 3.1.0), build metadata ignored.
 *
 * A version that does not read as major.minor.patch on either side gives `false`: only what is certainly
 * lower is held back, anything else goes on being installed as it always was (#2268).
 */
export function isLowerVersion(version: unknown, than: unknown): boolean {
  const a = parseVersion(version);
  const b = parseVersion(than);
  if (!a || !b) return false;
  const releaseDifference = a.release
    .map((part, i) => part - b.release[i])
    .find(difference => difference !== 0);
  return (releaseDifference ?? comparePreRelease(a.preRelease, b.preRelease)) < 0;
}
