import { byText } from '@studio-lite/shared-code';
import { VeronaModuleClass } from '../../../models/verona-module.class';

/** When each module of a page was stored, by its key: what the list after an upload is compared with. */
export type ModuleDates = ReadonlyMap<string, VeronaModuleClass['fileDateTime']>;

export function moduleDates(modules: VeronaModuleClass[]): ModuleDates {
  return new Map(modules.map(module => [module.key, module.fileDateTime]));
}

/**
 * The modules an upload brought (#2526), by name and version: those new on the page, and those stored again, whose
 * date changed. A file the API held back or turned away changed nothing, and its module is not among them.
 */
export function uploadedModules(before: ModuleDates, after: VeronaModuleClass[]): VeronaModuleClass[] {
  return after
    .filter(module => before.get(module.key) !== module.fileDateTime)
    .sort(byText(module => module.nameAndVersion));
}
