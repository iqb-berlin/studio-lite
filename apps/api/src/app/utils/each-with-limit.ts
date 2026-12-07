/**
 * How many units a request works on at the same time: an import (#2299), submitting, returning, moving and
 * copying (#2334), and an export (#2340). Each holds a database connection while it works on a unit; all units at
 * once took every connection of the pool, and everyone else in the studio waited.
 */
export const UNITS_AT_ONCE = 4;

/**
 * Runs `work` for every item, at most `limit` of them at the same time. As soon as one finishes, the
 * next begins: a long item holds up its own place only, not a whole package of others (#2299).
 * A failure stops no other item. Once every item has had its turn, the first failure is thrown.
 */
export async function eachWithLimit<T>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<void>
): Promise<void> {
  const errors: unknown[] = [];
  let next = 0;
  const takeTurns = async (): Promise<void> => {
    if (next >= items.length) return;
    const item = items[next];
    next += 1;
    try {
      await work(item);
    } catch (error) {
      errors.push(error);
    }
    await takeTurns();
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => takeTurns()));
  if (errors.length) throw errors[0];
}
