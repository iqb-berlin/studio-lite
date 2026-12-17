import { unitGroupAsWritten } from './unit-group.utils';

// A name the workspace had in another case made a second group beside it (#2566)
describe('unitGroupAsWritten', () => {
  const groups = ['Block 1', 'Zusatz'];

  it.each([
    ['as it is written there, for a name in another case', 'block 1', 'Block 1'],
    ['as it is, for the name of a group there is', 'Zusatz', 'Zusatz'],
    ['as typed, for a new group', 'Block 2', 'Block 2']
  ])('should give the group %s', (_, name, expected) => {
    expect(unitGroupAsWritten(groups, name)).toBe(expected);
  });

  it('should give the spelling typed exactly where the group is there in two', () => {
    expect(unitGroupAsWritten(['Block 1', 'block 1'], 'block 1')).toBe('block 1');
  });
});
