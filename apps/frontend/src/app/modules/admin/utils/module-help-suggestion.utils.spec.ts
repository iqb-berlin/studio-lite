import { VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { suggestedHelpUrl } from './module-help-suggestion.utils';

describe('suggestedHelpUrl (#2526)', () => {
  const ASPECT_HELP = 'https://iqb-berlin.github.io/verona-modules-aspect/help/{version}/{lang}/';
  const SCHEMER_HELP = 'https://iqb-berlin.github.io/coding-components/help/{version}/{lang}/';

  it.each([
    ['the address the module has', 'iqb-editor-aspect', 'https://example.org/{lang}/', 'https://example.org/{lang}/'],
    ['the address known for the aspect editor', 'iqb-editor-aspect', null, ASPECT_HELP],
    ['the address known for the aspect player, released with the editor', 'iqb-player-aspect', null, ASPECT_HELP],
    ['the address known for the schemer', 'iqb-schemer', null, SCHEMER_HELP],
    ['none for a module the studio does not know', 'constructor', null, '']
  ])('should suggest %s', (_, id, helpUrl, suggested) => {
    expect(suggestedHelpUrl({ helpUrl, metadata: { id } as VeronaModuleMetadataDto })).toBe(suggested);
  });
});
