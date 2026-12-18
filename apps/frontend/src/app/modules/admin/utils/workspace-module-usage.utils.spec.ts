import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { namesModule, workspaceModuleUsage } from './workspace-module-usage.utils';
import { ModuleVersion } from '../../workspace/utils/newer-module.utils';

const version = (nameAndVersion: string, isStable = true): ModuleVersion => ({
  nameAndVersion, metadata: { isStable, version: nameAndVersion.split(' ')[1] }
});
const installed: Record<string, ModuleVersion> = {
  'iqb-player-aspect@2.4': version('Aspect 2.4.0'),
  'iqb-player-aspect@2.6': version('Aspect 2.6.0'),
  'iqb-player-aspect@2.7': version('Aspect 2.7.0-beta', false)
};
const workspace = (
  workspaceId: number,
  workspaceName: string,
  groupId: number,
  groupName: string,
  players: Record<string, number>,
  schemers: Record<string, number> = {}
): WorkspaceReportDto => ({
  groupId,
  groupName,
  workspaceId,
  workspaceName,
  lastChange: null,
  unitCount: Object.values(players).reduce((sum, count) => sum + count, 0),
  hiddenRoutes: [],
  editors: {},
  players,
  schemers
});

describe('workspaceModuleUsage', () => {
  const report = [
    workspace(1, 'Zeta', 10, 'Mathe', { 'iqb-player-aspect@2.4': 2, 'iqb-player-aspect@2.6': 1 }),
    workspace(2, 'Alpha', 10, 'Mathe', { 'iqb-player-aspect@2.4': 3, '': 1 }),
    workspace(3, 'Beta', 20, 'Deutsch', { 'iqb-player-aspect@1.0': 4 }),
    // a workspace without units adds no column, but has its row
    workspace(4, 'Leer', 30, 'Englisch', {})
  ];
  const usage = workspaceModuleUsage(report, 'player', installed);

  it('should name each version in use from the oldest to the newest, and how it stands, no module last', () => {
    expect(usage.columns).toEqual([
      {
        key: 'iqb-player-aspect@1.0', label: 'iqb-player-aspect@1.0', status: 'missing', tone: 'alert'
      },
      {
        key: 'iqb-player-aspect@2.4', label: 'Aspect 2.4.0', status: 'older', tone: 'plain'
      },
      {
        key: 'iqb-player-aspect@2.6', label: 'Aspect 2.6.0', status: 'current', tone: 'good'
      },
      {
        key: '', label: '', status: 'none', tone: 'alert'
      }
    ]);
  });

  it('should count the units of each workspace per version, by group id, then by name, also without units', () => {
    expect(usage.workspaces.map(({
      id, name, groupId, counts
    }) => [id, name, groupId, counts])).toEqual([
      [2, 'Alpha', 10, [0, 3, 0, 1]],
      [1, 'Zeta', 10, [0, 2, 1, 0]],
      [3, 'Beta', 20, [4, 0, 0, 0]],
      [4, 'Leer', 30, [0, 0, 0, 0]]
    ]);
  });

  it('should count the units with an older or a missing version as outdated, of all units', () => {
    expect(usage.units).toBe(11);
    expect(usage.outdated).toBe(9);
  });

  it('should put two keys that open with the same installed version into one column', () => {
    // 2.3 is not installed; the unit check opens it with 2.4, the later minor version
    const merged = workspaceModuleUsage([
      workspace(1, 'Eins', 10, 'Mathe', { 'iqb-player-aspect@2.3': 2, 'iqb-player-aspect@2.4': 1 })
    ], 'player', { 'iqb-player-aspect@2.4': version('Aspect 2.4.0') });
    expect(merged.columns.map(({ key }) => key)).toEqual(['iqb-player-aspect@2.4']);
    expect(merged.workspaces).toEqual([{
      id: 1, name: 'Eins', groupId: 10, hiddenRoutes: [], counts: [3]
    }]);
  });

  it('should show units without a schemer plainly, as the report cannot tell those that need none', () => {
    const schemers = workspaceModuleUsage([
      workspace(1, 'Eins', 10, 'Mathe', {}, { '': 5 })
    ], 'schemer', {});
    expect(schemers.columns).toEqual([{
      key: '', label: '', status: 'none', tone: 'plain'
    }]);
    expect(schemers.outdated).toBe(0);
  });

  it('should list every workspace without columns where the installed modules are not known', () => {
    const unknown = workspaceModuleUsage(report, 'player', null);
    expect(unknown.columns).toEqual([]);
    expect(unknown.workspaces.map(({ id, counts }) => [id, counts])).toEqual([[2, []], [1, []], [3, []], [4, []]]);
    expect(unknown.units).toBe(0);
  });
});

describe('namesModule', () => {
  it('should tell whether any unit names a module of the kind', () => {
    const report = [workspace(1, 'Eins', 10, 'Mathe', { 'iqb-player-aspect@2.4': 1 }, { '': 1 })];
    expect(namesModule(report, 'player')).toBe(true);
    expect(namesModule(report, 'schemer')).toBe(false);
  });
});
