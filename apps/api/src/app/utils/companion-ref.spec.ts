import { companionRef } from './companion-ref';

describe('companionRef', () => {
  // #2360: named with its folder, the import looked for the file in a folder below its own
  it('should name a file of a key with "/" without the folders the export lays it into', () => {
    expect(companionRef('A/16.voud')).toBe('16.voud');
    expect(companionRef('A/B/16.vocs.json')).toBe('16.vocs.json');
  });

  it('should name a file of any other key as it is called', () => {
    expect(companionRef('UNIT01.voud')).toBe('UNIT01.voud');
    // the import sees no folder in it either
    expect(companionRef('A\\16.voud')).toBe('A\\16.voud');
  });
});
