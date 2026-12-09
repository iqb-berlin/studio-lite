/** What the frontend reads from the payload of an access token the API issued. */
export interface TokenPayload {
  /** The account, 0 for a review login. */
  sub?: number;
  /** The review of a review login, otherwise 0 or missing. */
  sub2?: number;
  /** The session the token belongs to. */
  sid?: string;
}

/** The payload of an access token, or null when there is none or it cannot be read. */
export function tokenPayload(token: string | null | undefined): TokenPayload | null {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join('')
    );
    const payload: unknown = JSON.parse(jsonPayload);
    return payload && typeof payload === 'object' ? payload as TokenPayload : null;
  } catch {
    return null;
  }
}

/**
 * The login a token belongs to -- account and review -- as one value to compare, or '' without a
 * readable token. A refresh gives a new token to the same login, so tokens are not compared
 * themselves (#2440).
 */
export function loginOfToken(token: string | null | undefined): string {
  const payload = tokenPayload(token);
  return payload ? `${payload.sub ?? 0}:${payload.sub2 ?? 0}` : '';
}
