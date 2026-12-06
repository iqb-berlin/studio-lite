/**
 * How a unit file names a companion file that lies beside it: without its folders. The export lays the files of a
 * key with "/" into a folder -- `A/16.xml`, `A/16.voud` -- and the import resolves a name relative to the folder of
 * the unit file. Named with the folder, `A/16.voud` was looked for as `A/A/16.voud`, and the unit came back
 * empty (#2360). Cut where the import cuts the folder off (`UnitImportData.getFolder`): at the last "/".
 */
export function companionRef(fileName: string): string {
  return fileName.substring(fileName.lastIndexOf('/') + 1);
}
