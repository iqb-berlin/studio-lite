import { workspaceModulePage, WorkspaceModulePageQuery } from './workspace-module-page.utils';
import { WorkspaceModuleGroup } from './workspace-module-usage.utils';

const groups: WorkspaceModuleGroup[] = [
  {
    groupId: 7,
    groupName: 'Deutsch',
    workspaces: [
      { id: 3, name: 'Beta', counts: [1, 0] },
      { id: 9, name: 'alpha', counts: [5, 2] },
      { id: 4, name: 'Gamma', counts: [5, 0] }
    ]
  },
  {
    groupId: 2,
    groupName: 'Mathe',
    workspaces: [
      { id: 1, name: 'Eins', counts: [0, 3] },
      { id: 2, name: 'Zwei', counts: [0, 0] }
    ]
  }
];
const query = (change: Partial<WorkspaceModulePageQuery> = {}): WorkspaceModulePageQuery => ({
  filter: '', sort: { active: '', direction: '' }, pageIndex: 0, pageSize: 10, ...change
});
/** each group on the page as its name and the ids of its workspaces */
const page = (change: Partial<WorkspaceModulePageQuery> = {}) => workspaceModulePage(groups, query(change)).groups
  .map(group => [group.groupName, group.workspaces.map(({ id }) => id)]);

describe('workspaceModulePage', () => {
  it('should keep the groups and order their workspaces by name, unsorted', () => {
    expect(page()).toEqual([['Deutsch', [9, 3, 4]], ['Mathe', [1, 2]]]);
  });

  it('should sort the workspaces within their group by id, either way', () => {
    expect(page({ sort: { active: 'id', direction: 'asc' } })).toEqual([['Deutsch', [3, 4, 9]], ['Mathe', [1, 2]]]);
    expect(page({ sort: { active: 'id', direction: 'desc' } })).toEqual([['Deutsch', [9, 4, 3]], ['Mathe', [2, 1]]]);
  });

  it('should sort by the units of a version, equal ones by name', () => {
    expect(page({ sort: { active: 'v:0', direction: 'desc' } }))
      .toEqual([['Deutsch', [9, 4, 3]], ['Mathe', [1, 2]]]);
  });

  it('should order the groups by their id where it is sorted by, their workspaces by name', () => {
    expect(page({ sort: { active: 'groupId', direction: 'asc' } }))
      .toEqual([['Mathe', [1, 2]], ['Deutsch', [9, 3, 4]]]);
    expect(page({ sort: { active: 'groupId', direction: 'desc' } }))
      .toEqual([['Deutsch', [9, 3, 4]], ['Mathe', [1, 2]]]);
  });

  it('should head a group again on the page it runs over into', () => {
    expect(page({ pageSize: 2 })).toEqual([['Deutsch', [9, 3]]]);
    expect(page({ pageSize: 2, pageIndex: 1 })).toEqual([['Deutsch', [4]], ['Mathe', [1]]]);
    expect(workspaceModulePage(groups, query({ pageSize: 2 })).length).toBe(5);
  });

  it('should filter by name, case ignored, before paging, and leave out the groups without a match', () => {
    const filtered = workspaceModulePage(groups, query({ filter: ' A ', pageSize: 2 }));
    expect(filtered.length).toBe(3);
    expect(filtered.groups.map(group => [group.groupName, group.workspaces.map(({ id }) => id)]))
      .toEqual([['Deutsch', [9, 3]]]);
    expect(page({ filter: 'zwei' })).toEqual([['Mathe', [2]]]);
  });
});
