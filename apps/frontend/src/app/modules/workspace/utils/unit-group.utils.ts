/**
 * The group a name typed in stands for: a group there is, in whatever case the name was typed, as it is written
 * there; otherwise the name itself. The API takes a name it has in another case for that group and stores no new
 * one, so a unit filed under the name as typed stood in a second group that the settings did not keep (#2566).
 * Where older data has the group in two spellings, the one typed exactly is taken.
 */
export function unitGroupAsWritten(groups: string[], name: string): string {
  return groups.find(group => group === name) ??
    groups.find(group => group.toUpperCase() === name.toUpperCase()) ??
    name;
}
