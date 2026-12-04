import { isLowerVersion } from './module-version';

describe('isLowerVersion', () => {
  it.each([
    ['3.1.9', '3.1.10'],
    ['3.1.10', '3.2.0'],
    ['3.1.0-RC1', '3.1.0'],
    ['3.1.0-RC1', '3.1.0-RC2'],
    ['3.1.0-beta', '3.1.0-beta.1'],
    ['3.1.0-1', '3.1.0-alpha'],
    ['3.1.0-beta.2', '3.1.0-beta.10']
  ])('should hold %p below %p', (version, than) => {
    expect(isLowerVersion(version, than)).toBe(true);
    expect(isLowerVersion(than, version)).toBe(false);
  });

  it.each([
    ['3.1.9', '3.1.9'],
    ['3.1.9+build.7', '3.1.9']
  ])('should not hold %p below %p', (version, than) => {
    expect(isLowerVersion(version, than)).toBe(false);
  });

  // only what is certainly lower is held back (#2268)
  it.each([
    ['3.1', '3.1.9'],
    ['3.1.0', 'latest'],
    ['3.1.0', undefined]
  ])('should not hold %p below %p, one of which does not read as a version', (version, than) => {
    expect(isLowerVersion(version, than)).toBe(false);
  });
});
