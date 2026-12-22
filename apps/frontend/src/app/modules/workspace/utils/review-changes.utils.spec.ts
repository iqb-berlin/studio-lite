import { sameReviewSettings, sameUnitIds } from './review-changes.utils';

describe('sameReviewSettings', () => {
  const reviewConfig = {
    canComment: true, showCoding: true, showMetadata: true, showOthersComments: true
  };

  // the database returns `reviewConfig` first, the copy being edited has `bookletConfig` first (#2600)
  it('should take settings in another order of keys for the same (#2600)', () => {
    expect(sameReviewSettings(
      { reviewConfig, bookletConfig: { pagingMode: 'separate' } },
      { bookletConfig: { pagingMode: 'separate' }, reviewConfig: { ...reviewConfig } }
    )).toBe(true);
  });

  it('should take a missing config for an empty one', () => {
    expect(sameReviewSettings({ reviewConfig }, { bookletConfig: {}, reviewConfig })).toBe(true);
  });

  it('should take a missing key for one without a value', () => {
    expect(sameReviewSettings(
      { bookletConfig: {} },
      { bookletConfig: { pagingMode: undefined } }
    )).toBe(true);
  });

  it.each([
    ['a value of the review config', { reviewConfig: { ...reviewConfig, showCoding: false } }],
    ['a value of the booklet config', { reviewConfig, bookletConfig: { pagingMode: 'concat-scroll' } }]
  ])('should tell %s that differs', (_, other) => {
    expect(sameReviewSettings({ reviewConfig, bookletConfig: {} }, other)).toBe(false);
  });

  it('should take no settings for empty ones', () => {
    expect(sameReviewSettings(null, { bookletConfig: {}, reviewConfig: {} })).toBe(true);
  });
});

describe('sameUnitIds', () => {
  it.each([
    [[1, 2, 3], [3, 1, 2], true],
    [[1, 2], [1, 2, 3], false],
    [[1, 2], [1, 3], false],
    [[], [], true]
  ])('should compare %p with %p regardless of order: %p', (a, b, same) => {
    expect(sameUnitIds(a, b)).toBe(same);
  });
});
