import { ReadOnlyChanges } from './read-only-changes';

// A change made in a module while the unit is only read is not saved, and the user is told so (#2443)
describe('ReadOnlyChanges', () => {
  let changes: ReadOnlyChanges;

  beforeEach(() => {
    changes = new ReadOnlyChanges();
    changes.restart('stored', 3);
  });

  it('should tell the first report after input that differs from what the module was started with', () => {
    expect(changes.isChange('stored', 4)).toBe(false);
    expect(changes.isChange('changed', 4)).toBe(true);
  });

  it('should not tell a report without input since the start', () => {
    expect(changes.isChange('changed', 3)).toBe(false);
  });

  // Aspect reports a unit it converted from an older format as it loads it
  it('should measure against what the module reported before any input', () => {
    changes.isChange('converted', 3);

    expect(changes.isChange('converted', 4)).toBe(false);
    expect(changes.isChange('changed', 5)).toBe(true);
  });

  it('should tell once per start', () => {
    changes.isChange('changed', 4);

    expect(changes.isChange('changed again', 5)).toBe(false);

    changes.restart('stored', 5);

    expect(changes.isChange('changed', 6)).toBe(true);
  });

  it('should count only the input after the start', () => {
    changes.restart('stored', 8);

    expect(changes.isChange('changed', 8)).toBe(false);
  });

  // An editor of Verona 1 reports only that the unit changed
  it('should tell a report without content after input, and keep the basis before', () => {
    expect(changes.isChange(null, 3)).toBe(false);
    expect(changes.isChange('stored', 4)).toBe(false);
    expect(changes.isChange(null, 4)).toBe(true);
  });
});
