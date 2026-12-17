import { VeronaModuleClass } from '../../../models/verona-module.class';

/**
 * The addresses of help the studio knows, by the id of the module: those IQB modules publish (#2526). aspect's help is
 * for authors and follows the version of the editor; the player has versions of its own, and no help.
 */
const KNOWN_HELP = new Map<string, string>([
  ['iqb-editor-aspect', 'https://iqb-berlin.github.io/verona-modules-aspect/help/{version}/{lang}/']
]);

/**
 * What the field for the address of a module's help shows after an upload (#2526): the address the module has, which
 * it may have taken from another version of itself, else the one the studio knows for it, else nothing.
 */
export function suggestedHelpUrl(module: Pick<VeronaModuleClass, 'helpUrl' | 'metadata'>): string {
  return module.helpUrl || KNOWN_HELP.get(module.metadata.id) || '';
}
