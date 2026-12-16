import { AccessLevel } from '@studio-lite/shared-code';
import { workspaceTabsFor } from './workspace-tabs.utils';

describe('workspaceTabsFor', () => {
  it.each<[AccessLevel, boolean, string[]]>([
    [AccessLevel.Guest, false, ['overview', 'users', 'reports', 'diagram']],
    [AccessLevel.Developer, true, ['overview', 'users', 'reports', 'diagram']],
    [AccessLevel.Maintainer, false, ['overview', 'users', 'reports', 'diagram', 'reviews', 'groups']],
    [AccessLevel.Maintainer, true, ['overview', 'users', 'reports', 'diagram', 'reviews', 'groups', 'settings']],
    [AccessLevel.Super, false, ['overview', 'users', 'reports', 'diagram', 'reviews', 'groups']],
    [AccessLevel.Super, true, ['overview', 'users', 'reports', 'diagram', 'reviews', 'groups', 'settings']]
  ])('should give level %s, as an admin of the group: %s, the tabs %j', (level, groupAdmin, tabs) => {
    expect(workspaceTabsFor(level, groupAdmin).map(tab => tab.name)).toEqual(tabs);
  });
});
