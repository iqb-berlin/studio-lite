import { AccessLevel } from '@studio-lite/shared-code';

/** A tab of the workspace's own, shown while no unit is open; none of them can be pinned beside another. */
export interface WorkspaceTab {
  name: string;
  duplicable: boolean;
}

/**
 * The workspace's own tabs a user has, by the rules the workspace menu shows its entries by: the reviews and the
 * unit groups from "maintain" up, the settings from there for an admin of the workspace group, the rest for
 * everyone. The tabs everyone has come first, so that they stand in the same place whatever a user's role.
 */
export function workspaceTabsFor(level: AccessLevel, groupAdmin: boolean): WorkspaceTab[] {
  const maintainer = level >= AccessLevel.Maintainer;
  return [
    { name: 'overview', shown: true },
    { name: 'users', shown: true },
    { name: 'reports', shown: true },
    { name: 'diagram', shown: true },
    { name: 'reviews', shown: maintainer },
    { name: 'groups', shown: maintainer },
    { name: 'settings', shown: maintainer && groupAdmin }
  ]
    .filter(tab => tab.shown)
    .map(({ name }) => ({ name, duplicable: false }));
}
