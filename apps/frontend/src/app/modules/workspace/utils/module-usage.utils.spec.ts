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
  id, editor: '', player, schemer: '', codingNeeded: true, definitionSize: null, dependenciesToPlay: []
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
        key: 'iqb-player-aspect@2.4', label: 'Aspect 2.4.0', status: 'older', tone: 'plain'
      },
      // a later pre-release is no reason to update
      {
        key: 'iqb-player-aspect@2.6', label: 'Aspect 2.6.0', status: 'current', tone: 'good'
      },
      {
        key: 'iqb-player-speedtest@3.3', label: 'Speedtest 3.3.0', status: 'current', tone: 'good'
      },
      // without a player a unit is not shown: an error, as in the unit check
      {
        key: '', label: '', status: 'none', tone: 'alert'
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
      ...modules(1, ''), editor: 'iqb-editor-aspect@1.0', schemer: 'iqb-schemer@1.0'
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

  // as the unit check asks no schemer of a unit that surely has nothing to code (#2135); one it is not known of
  // stays a unit without a schemer
  it('should leave out of the schemers a unit without one that needs no coding, and only there', () => {
    const units = [
      { ...modules(1, ''), codingNeeded: false },
      { ...modules(2, ''), schemer: 'iqb-schemer@1.0', codingNeeded: false },
      modules(3, '')
    ];
    const usageOf = (kind: 'player' | 'schemer') => moduleUsage({ '': [unit(1), unit(2), unit(3)] }, units, kind, {});

    expect(usageOf('schemer').rows[0].cells.map(ids)).toEqual([[2], [3]]);
    expect(usageOf('schemer').columns.map(({ status, tone }) => ({ status, tone })))
      .toEqual([{ status: 'missing', tone: 'warning' }, { status: 'none', tone: 'warning' }]);
    expect(usageOf('schemer').units).toBe(2);
    expect(usageOf('player').units).toBe(3);
  });
});
