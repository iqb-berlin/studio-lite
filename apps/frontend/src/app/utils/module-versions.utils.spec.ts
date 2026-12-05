import { ListedModule, shortModuleList } from './module-versions.utils';

// an installed version, keyed as the API keys it: a stable one by major and minor, a pre-release in full
const version = (key: string, number: string, isStable = true): ListedModule => ({
  key, metadata: { isStable, version: number }
});
const shortKeys = (available: ListedModule[], keep: string[] = []) => shortModuleList(available, keep)
  .map(entry => entry.key);

describe('shortModuleList (#2289)', () => {
  it('offers the newest stable version of each module', () => {
    const available = [
      version('aspect@2.4', '2.4.1'), version('aspect@2.10', '2.10.0'),
      version('speedtest@3.3', '3.3.0'), version('legacy', '1.0')
    ];

    expect(shortKeys(available)).toEqual(['aspect@2.10', 'speedtest@3.3', 'legacy']);
  });

  // the unit's version, the one chosen since and the workspace's default, in the order they are listed
  it('keeps the versions asked for, where they are installed', () => {
    const available = [
      version('aspect@2.4', '2.4.1'), version('aspect@2.8', '2.8.0'), version('aspect@2.10', '2.10.0')
    ];

    expect(shortKeys(available, ['aspect@2.8', 'aspect@2.4', 'aspect@1.0']))
      .toEqual(['aspect@2.4', 'aspect@2.8', 'aspect@2.10']);
  });

  it('offers the newest pre-release besides, where it is of a later release', () => {
    const available = [
      version('aspect@3.1', '3.1.0'),
      version('aspect@3.2.0-beta', '3.2.0-beta', false), version('aspect@3.2.0-beta.2', '3.2.0-beta.2', false)
    ];

    expect(shortKeys(available)).toEqual(['aspect@3.1', 'aspect@3.2.0-beta.2']);
  });

  // the studio lists a pre-release after its release; the version numbers say that it came before it
  it('leaves out a pre-release of a version already released', () => {
    const available = [version('aspect@3.2', '3.2.0'), version('aspect@3.2.0-beta.1', '3.2.0-beta.1', false)];

    expect(shortKeys(available)).toEqual(['aspect@3.2']);
  });

  it('offers the newest pre-release of a module without a stable version', () => {
    const available = [
      version('stars@0.7.0-beta', '0.7.0-beta', false), version('stars@0.8.0-beta', '0.8.0-beta', false)
    ];

    expect(shortKeys(available)).toEqual(['stars@0.8.0-beta']);
  });

  it('compares in the studio\'s order where a version has no numbers to read', () => {
    const available = [version('abi@3.1', '3.1'), version('abi@3.2.0-beta', '3.2.0-beta', false)];

    expect(shortKeys(available)).toEqual(['abi@3.1', 'abi@3.2.0-beta']);
  });
});
