import { PRIMARY_OUTLET, UrlSegmentGroup, UrlTree } from '@angular/router';
import { VeronaModuleFactory } from '@studio-lite/shared-code';

/** The keys of the installed modules, by kind. */
export interface InstalledModuleKeys {
  editors: string[];
  players: string[];
  schemers: string[];
  widgets: string[];
}

/** The modules a workspace's settings name for its units. */
export interface WorkspaceModules {
  defaultEditor?: string;
  defaultPlayer?: string;
  defaultSchemer?: string;
}

/**
 * The tab of a unit that an address shows, or the last part of any other address: `editor` for `/a/5/12/editor`, also
 * with a second tab open beside it (`/a/5/12/(editor//secondary:preview)`).
 */
export function shownTab(url: UrlTree): string {
  const innermost = (group?: UrlSegmentGroup): UrlSegmentGroup | undefined => (
    group?.children[PRIMARY_OUTLET] ? innermost(group.children[PRIMARY_OUTLET]) : group
  );
  const group = innermost(url.root.children[PRIMARY_OUTLET]);
  return group?.segments[group.segments.length - 1]?.path ?? '';
}

/**
 * What follows the workspace's number in an address, with or without the language's prefix before it:
 * `reports/metadata` for `/a/5/reports/metadata`, the number of the unit first where one is open.
 */
export function addressInWorkspace(url: UrlTree): string {
  const parts = url.root.children[PRIMARY_OUTLET]?.segments.map(segment => segment.path) ?? [];
  const workspace = parts.indexOf('a');
  return workspace < 0 ? '' : parts.slice(workspace + 2).join('/');
}

/**
 * The module whose help the help window offers first when it is switched to the help of a module (#2526).
 *
 * In a workspace, it is the module its settings name for the tab shown: the schemer on the tab Kodierung (`schemer`),
 * the player on the tab Vorschau (`preview`), the editor on any other. A setting is mapped on an installed module as a
 * unit's is, a later minor version standing in for an earlier one. Elsewhere, and where the setting names no installed
 * module, it is the module chosen last, while it is installed, else the first editor, else the first of any kind; an
 * empty text with no module installed.
 */
export function helpModuleFor(
  installed: InstalledModuleKeys,
  workspace: WorkspaceModules | null,
  tab: string,
  last: string | null
): string {
  if (workspace) {
    const [setting, keys] = ({
      schemer: [workspace.defaultSchemer, installed.schemers],
      preview: [workspace.defaultPlayer, installed.players]
    } as Record<string, [string | undefined, string[]]>)[tab] ?? [workspace.defaultEditor, installed.editors];
    const match = setting ? VeronaModuleFactory.getBestMatch(setting, keys) : '';
    if (match) return match;
  }
  const all = [...installed.editors, ...installed.players, ...installed.schemers, ...installed.widgets];
  return last && all.includes(last) ? last : all[0] ?? '';
}
