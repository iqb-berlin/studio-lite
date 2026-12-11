import { AccessLevel } from '@studio-lite/shared-code';
import { workspaceTabsFor } from './workspace-tabs.utils';

describe('workspaceTabsFor', () => {
  const all = ['overview', 'reviews', 'groups', 'users', 'reports', 'settings'];

  it.each<[AccessLevel, boolean, string[]]>([
    [AccessLevel.Guest, false, ['overview', 'users', 'reports']],
    [AccessLevel.Developer, true, ['overview', 'users', 'reports']],
    [AccessLevel.Maintainer, false, ['overview', 'reviews', 'groups', 'users', 'reports']],
    [AccessLevel.Maintainer, true, all],
    [AccessLevel.Super, false, ['overview', 'reviews', 'groups', 'users', 'reports']],
    [AccessLevel.Super, true, all]
  ])('should give level %s, a group admin: %s, the tabs %j', (level, groupAdmin, tabs) => {
    expect(workspaceTabsFor(level, groupAdmin).map(tab => tab.name)).toEqual(tabs);
  });
});
