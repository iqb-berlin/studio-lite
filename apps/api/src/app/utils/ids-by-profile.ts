/**
 * The ids of metadata rows by the profile they are of. A change of the workspace's profile writes
 * the rows of each profile in one statement, where it wrote each row on its own (#2288).
 */
export function idsByProfile(rows: { id: number; profileId: string }[]): { profileId: string; ids: number[] }[] {
  const byProfile = new Map<string, number[]>();
  rows.forEach(row => {
    const ids = byProfile.get(row.profileId);
    if (ids) ids.push(row.id);
    else byProfile.set(row.profileId, [row.id]);
  });
  return [...byProfile].map(([profileId, ids]) => ({ profileId, ids }));
}
