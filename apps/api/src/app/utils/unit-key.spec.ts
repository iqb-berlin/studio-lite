import { QueryFailedError } from 'typeorm';
import { ClaimedKeys, isTakenKeyError, UNIT_KEY_INDEX } from './unit-key';

describe('unit key', () => {
  const violation = (code: string, constraint: string) => new QueryFailedError(
    'INSERT',
    [],
    Object.assign(new Error(code), { code, constraint })
  );

  // #2335: another request wrote the key between the check and the write
  it('takes a violation of the key index for a key the workspace has', () => {
    expect(isTakenKeyError(violation('23505', UNIT_KEY_INDEX))).toBe(true);
  });

  it.each([
    ['another unique violation', violation('23505', 'unit_uuid_unique')],
    ['another error of the index', violation('23503', UNIT_KEY_INDEX)],
    ['an error not from the database', new Error('23505')]
  ])('takes %s for no taken key', (_, error) => {
    expect(isTakenKeyError(error)).toBe(false);
  });

  describe('claimed in a request', () => {
    it('refuses a key a unit of the request has claimed, in any spelling', () => {
      const claimed = new ClaimedKeys();

      expect(claimed.claim(1, 'M1')).toBe(true);
      expect(claimed.claim(1, ' m1 ')).toBe(false);
    });

    it('lets each workspace have the key', () => {
      const claimed = new ClaimedKeys();

      expect(claimed.claim(1, 'M1')).toBe(true);
      expect(claimed.claim(2, 'M1')).toBe(true);
    });
  });
});
