/** A tab of the workspace's own, shown while no unit is open; none of them can be pinned beside another. */
export interface WorkspaceTab {
  name: string;
  duplicable: boolean;
}

/** The workspace's own tabs a user has. */
export function workspaceTabsFor(): WorkspaceTab[] {
  return [{ name: 'overview', duplicable: false }];
}
