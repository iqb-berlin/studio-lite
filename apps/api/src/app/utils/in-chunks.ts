/**
 * The rows in packages of at most `size`, in their order: one statement each, so that none carries
 * more than the 65,535 parameters PostgreSQL takes (#2288).
 */
export function inChunks<T>(rows: T[], size: number): T[][] {
  return Array.from(
    { length: Math.ceil(rows.length / size) },
    (_, index) => rows.slice(index * size, (index + 1) * size)
  );
}
