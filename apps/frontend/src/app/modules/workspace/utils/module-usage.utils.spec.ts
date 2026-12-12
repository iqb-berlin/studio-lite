import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { moduleUsage } from './module-usage.utils';
import { ModuleVersion } from './newer-module.utils';

const version = (nameAndVersion: string, isStable = true): ModuleVersion => ({
  nameAndVersion, metadata: { isStable, version: nameAndVersion.split(' ')[1] }
});
const installed: Record<string, ModuleVersion> = {
  'iqb-player-aspect@2.4': version('Aspect 2.4.0'),
  'iqb-player-aspect@2.6': version('Aspect 2.6.0'),
  'iqb-player-aspect@2.7': version('Aspect 2.7.0-beta', false),
  'iqb-player-speedtest@3.3': version('Speedtest 3.3.0')
};
const unit = (id: number): UnitInListDto => ({ id, key: `U${id}` });
const modules = (id: number, player: string): UnitOverviewDto => ({
  id, editor: '', player, schemer: '', definitionSize: null
});

describe('moduleUsage', () => {
  const unitList = { Block: [unit(1), unit(2), unit(3)], '': [unit(4), unit(5), unit(6)] };
  const usage = moduleUsage(unitList, [
    modules(1, 'iqb-player-aspect@2.4'),
    modules(2, 'iqb-player-aspect@2.6'),
    modules(3, 'iqb-player-aspect@1.0'),
    modules(4, 'iqb-player-speedtest@3.3'),
    modules(5, ''),
    modules(6, 'iqb-player-aspect@2.4')
  ], 'player', installed);
  const ids = (units: UnitInListDto[]) => units.map(({ id }) => id);

  it('should name each version in use from the oldest to the newest, and how it stands, no module last', () => {
    expect(usage.columns).toEqual([
      {
        key: 'iqb-player-aspect@1.0', label: 'iqb-player-aspect@1.0', status: 'missing', tone: 'alert'
      },
      {
        key: 'iqb-player-aspect@2.4', label: 'Aspect 2.4.0', status: 'older', tone: 'notice'
      },
      // a later pre-release is no reason to update
      {
        key: 'iqb-player-aspect@2.6', label: 'Aspect 2.6.0', status: 'current', tone: 'plain'
      },
      {
        key: 'iqb-player-speedtest@3.3', label: 'Speedtest 3.3.0', status: 'current', tone: 'plain'
      },
      {
        key: '', label: '', status: 'none', tone: 'plain'
      }
    ]);
    expect(usage.units).toBe(6);
    expect(usage.outdated).toBe(3);
  });

  it('should put the units of each group into the column of their version, the groups as the unit list does', () => {
    expect(usage.rows.map(row => [row.group, row.cells.map(ids)])).toEqual([
      ['', [[], [6], [], [4], [5]]],
      ['Block', [[3], [1], [2], [], []]]
    ]);
  });

  // the unit check opens a unit with a later minor version, if it has to, and so does the studio
  it('should count a unit in the later minor version it opens with', () => {
    const later = moduleUsage({ '': [unit(1)] }, [modules(1, 'iqb-player-speedtest@3.1')], 'player', installed);

    expect(later.columns.map(column => column.key)).toEqual(['iqb-player-speedtest@3.3']);
  });

  // as the unit check weighs it (#2265): without its player a unit is not shown, without its editor or schemer it
  // only cannot be edited
  it('should mark an editor or a schemer not installed as a warning, not as an error like a player', () => {
    const unitModules: UnitOverviewDto = {
      id: 1, editor: 'iqb-editor-aspect@1.0', player: '', schemer: 'iqb-schemer@1.0', definitionSize: null
    };
    const toneFor = (kind: 'editor' | 'schemer') => moduleUsage({ '': [unit(1)] }, [unitModules], kind, installed)
      .columns.map(({ status, tone }) => ({ status, tone }));

    expect(toneFor('editor')).toEqual([{ status: 'missing', tone: 'warning' }]);
    expect(toneFor('schemer')).toEqual([{ status: 'missing', tone: 'warning' }]);
  });

  it('should leave out a unit the modules are not yet known of', () => {
    const known = moduleUsage({ '': [unit(1), unit(9)] }, [modules(1, '')], 'player', installed);

    expect(known.rows[0].cells.map(ids)).toEqual([[1]]);
    expect(known.units).toBe(1);
  });
});
