import { AccessLevel } from '@studio-lite/shared-code';
import { workspaceTabsFor } from './workspace-tabs.utils';

describe('workspaceTabsFor', () => {
  it.each([
    [AccessLevel.Guest, ['overview', 'users', 'reports']],
    [AccessLevel.Developer, ['overview', 'users', 'reports']],
    [AccessLevel.Maintainer, ['overview', 'reviews', 'groups', 'users', 'reports']],
    [AccessLevel.Super, ['overview', 'reviews', 'groups', 'users', 'reports']]
  ])('should give level %s the tabs %j', (level, tabs) => {
    expect(workspaceTabsFor(level).map(tab => tab.name)).toEqual(tabs);
  });
});
