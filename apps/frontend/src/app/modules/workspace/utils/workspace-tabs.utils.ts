/** A tab of the workspace's own, shown while no unit is open; none of them can be pinned beside another. */
export interface WorkspaceTab {
  name: string;
  duplicable: boolean;
}

/** The workspace's own tabs a user has: every user has them all so far, as the menu shows its entries to all. */
export function workspaceTabsFor(): WorkspaceTab[] {
  return ['overview', 'users', 'reports'].map(name => ({ name, duplicable: false }));
}
