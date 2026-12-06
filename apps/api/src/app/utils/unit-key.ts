import { FindOperator, QueryFailedError, Raw } from 'typeorm';

/**
 * The index that keeps the keys of a workspace apart as the studio compares them, without case and
 * without blanks, tabs and line breaks around them (#2335): on `workspace_id` and
 * `UPPER(BTRIM(key, E' \t\n\r'))`, from the changelog of 24.0.0.
 */
export const UNIT_KEY_INDEX = 'uq_unit_workspace_key';

// What the index passes over at both ends of a key. TRIM alone takes only blanks, and an XML file
// can hold line breaks around its <Id>.
const KEY_EDGE = "E' \\t\\n\\r'";

/** The key in any spelling the index takes for the same one (#2335). */
export const sameKey = (key: string): FindOperator<string> => Raw(
  column => `UPPER(BTRIM(${column}, ${KEY_EDGE})) = UPPER(BTRIM(:key, ${KEY_EDGE}))`,
  { key }
);

/**
 * Whether the database refused a key because the workspace has it already, in some spelling: another
 * request wrote it between the check and the write (#2335). Any other unique violation is not this one.
 */
export function isTakenKeyError(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const { code, constraint } = (error.driverError ?? {}) as { code?: string; constraint?: string };
  return code === '23505' && constraint === UNIT_KEY_INDEX;
}

/** The key in the workspace as the index compares it, near enough: JavaScript also makes "SS" of "ß". */
export const keyInWorkspace = (workspaceId: number, key: string): string => (
  `${workspaceId} ${(key ?? '').trim().toUpperCase()}`
);

/**
 * The keys the units of one request take, workspace by workspace (#2335). A request works on several
 * units at a time, and two of them with the same key would each find it free before the other is written.
 * Whichever claims it first takes it; the other is refused, without asking the database.
 */
export class ClaimedKeys {
  private readonly claims = new Set<string>();

  /** Claims the key in the workspace; false if a unit of the request has done so already, in any spelling. */
  claim(workspaceId: number, key: string): boolean {
    const claim = keyInWorkspace(workspaceId, key);
    if (this.claims.has(claim)) return false;
    this.claims.add(claim);
    return true;
  }
}
