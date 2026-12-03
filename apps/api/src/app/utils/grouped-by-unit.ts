/**
 * Rows of many units by the unit they belong to, each unit's rows in the order they came: what a
 * query for all the units together hands back to code that works per unit (#2288).
 */
export function groupedByUnit<T extends { unitId?: number }>(rows: T[]): Map<number, T[]> {
  const byUnit = new Map<number, T[]>();
  rows.forEach(row => {
    const ofUnit = byUnit.get(row.unitId);
    if (ofUnit) ofUnit.push(row);
    else byUnit.set(row.unitId, [row]);
  });
  return byUnit;
}
