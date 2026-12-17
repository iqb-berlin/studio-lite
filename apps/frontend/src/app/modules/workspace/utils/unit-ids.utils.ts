/** Whether two lists name the same units, in whatever order. */
export function sameUnits(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every(id => b.includes(id));
}

/** Those of the units that the workspace still has, in their order. */
export function remainingUnits(ids: number[], units: { id: number }[]): number[] {
  const present = new Set(units.map(unit => unit.id));
  return ids.filter(id => present.has(id));
}

/**
 * The units chosen for a group once its units have changed elsewhere: those that joined it are chosen, those that
 * left it are not, and what was ticked or unticked meanwhile stays.
 */
export function rebaseChosenUnits(chosen: number[], before: number[], now: number[]): number[] {
  const joined = now.filter(id => !before.includes(id) && !chosen.includes(id));
  const left = before.filter(id => !now.includes(id));
  return [...chosen.filter(id => !left.includes(id)), ...joined];
}
