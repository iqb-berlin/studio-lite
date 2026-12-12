import { AccessLevel } from '@studio-lite/shared-code';
import { workspaceTabsFor } from './workspace-tabs.utils';

describe('workspaceTabsFor', () => {
  const all = ['overview', 'users', 'reports', 'reviews', 'groups', 'settings'];

  it.each<[AccessLevel, boolean, string[]]>([
    [AccessLevel.Guest, false, ['overview', 'users', 'reports']],
    [AccessLevel.Developer, true, ['overview', 'users', 'reports']],
    [AccessLevel.Maintainer, false, ['overview', 'users', 'reports', 'reviews', 'groups']],
    [AccessLevel.Maintainer, true, all],
    [AccessLevel.Super, false, ['overview', 'users', 'reports', 'reviews', 'groups']],
    [AccessLevel.Super, true, all]
  ])('should give level %s, a group admin: %s, the tabs %j', (level, groupAdmin, tabs) => {
    expect(workspaceTabsFor(level, groupAdmin).map(tab => tab.name)).toEqual(tabs);
  });
});
