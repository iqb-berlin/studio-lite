import { AccessLevel } from '@studio-lite/shared-code';
import { workspaceTabsFor } from './workspace-tabs.utils';

describe('workspaceTabsFor', () => {
  it.each<[AccessLevel, string[]]>([
    [AccessLevel.Guest, ['overview', 'users', 'reports']],
    [AccessLevel.Developer, ['overview', 'users', 'reports']],
    [AccessLevel.Maintainer, ['overview', 'users', 'reports', 'reviews', 'groups']],
    [AccessLevel.Super, ['overview', 'users', 'reports', 'reviews', 'groups']]
  ])('should give level %s the tabs %j', (level, tabs) => {
    expect(workspaceTabsFor(level).map(tab => tab.name)).toEqual(tabs);
  });
});
