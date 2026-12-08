import { BadRequestException } from '@nestjs/common';
import { assertAccessLevels, isAccessLevel } from './access-level';

describe('isAccessLevel', () => {
  it.each([0, 1, 2, 3, 4])('should take the step %p of the ladder', level => {
    expect(isAccessLevel(level)).toBe(true);
  });

  // stored as they came, they opened a workspace with an unknown level or locked its user out (#2380)
  it.each([null, undefined, 5, 99, -1, 1.5, NaN, '2', 'Super', true, {}])('should refuse %p', value => {
    expect(isAccessLevel(value)).toBe(false);
  });
});

describe('assertAccessLevels', () => {
  it('should let rights through whose levels are all on the ladder', () => {
    expect(() => assertAccessLevels([{ accessLevel: 1 }, { accessLevel: 3 }])).not.toThrow();
  });

  it('should refuse rights of which one level is off the ladder', () => {
    expect(() => assertAccessLevels([{ accessLevel: 1 }, { accessLevel: null }])).toThrow(BadRequestException);
  });
});
