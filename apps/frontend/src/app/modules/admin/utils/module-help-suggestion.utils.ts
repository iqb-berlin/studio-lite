import { VeronaModuleClass } from '../../../models/verona-module.class';

const ASPECT_HELP = 'https://iqb-berlin.github.io/verona-modules-aspect/help/{version}/{lang}/';

/**
 * The addresses of help the studio knows, by the id of the module: those IQB modules publish (#2526). aspect releases
 * its editor and its player under one version number, so the address leads both to the help of their version. The
 * schemer's help follows the version of the schemer (coding-components#309).
 */
const KNOWN_HELP = new Map<string, string>([
  ['iqb-editor-aspect', ASPECT_HELP],
  ['iqb-player-aspect', ASPECT_HELP],
  ['iqb-schemer', 'https://iqb-berlin.github.io/coding-components/help/{version}/{lang}/']
]);

/**
 * What the field for the address of a module's help shows after an upload (#2526): the address the module has, which
 * it may have taken from another version of itself, else the one the studio knows for it, else nothing.
 */
export function suggestedHelpUrl(module: Pick<VeronaModuleClass, 'helpUrl' | 'metadata'>): string {
  return module.helpUrl || KNOWN_HELP.get(module.metadata.id) || '';
}
