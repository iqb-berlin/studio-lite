import { idsByProfile } from './ids-by-profile';

describe('idsByProfile', () => {
  it('should put the ids of the rows of each profile together', () => {
    expect(idsByProfile([
      { id: 1, profileId: 'a' }, { id: 2, profileId: 'b' }, { id: 3, profileId: 'a' }
    ])).toEqual([
      { profileId: 'a', ids: [1, 3] },
      { profileId: 'b', ids: [2] }
    ]);
  });
});
