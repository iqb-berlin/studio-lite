import { loginOfToken, tokenPayload } from './token-payload.utils';

const token = (payload: object) => {
  const encoded = btoa(JSON.stringify(payload)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `header.${encoded}.signature`;
};

describe('tokenPayload', () => {
  // base64url without padding, as the API signs it; the name may hold any character
  it('should read the payload of a token', () => {
    const name = 'Jürgen ?>';
    const encoded = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ username: name, sid: 's' }))))
      .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

    expect(tokenPayload(`header.${encoded}.signature`)).toEqual({ username: name, sid: 's' });
  });

  it('should read nothing from a token that is missing or cannot be read', () => {
    expect(tokenPayload(null)).toBeNull();
    expect(tokenPayload('no-token')).toBeNull();
    expect(tokenPayload('header.bnVsbA.signature')).toBeNull();
  });
});

// A tab follows another tab's login only when it is another one (#2440).
describe('loginOfToken', () => {
  it('should be the same for two tokens of one login', () => {
    expect(loginOfToken(token({ sub: 2, sub2: 0, sid: 'a' }))).toBe(loginOfToken(token({ sub: 2, sub2: 0, sid: 'b' })));
  });

  it('should tell accounts and reviews apart', () => {
    expect(loginOfToken(token({ sub: 2, sub2: 0 }))).not.toBe(loginOfToken(token({ sub: 1, sub2: 0 })));
    expect(loginOfToken(token({ sub: 0, sub2: 4 }))).not.toBe(loginOfToken(token({ sub: 0, sub2: 5 })));
  });

  it('should be empty without a readable token', () => {
    expect(loginOfToken(null)).toBe('');
    expect(loginOfToken('no-token')).toBe('');
  });
});
