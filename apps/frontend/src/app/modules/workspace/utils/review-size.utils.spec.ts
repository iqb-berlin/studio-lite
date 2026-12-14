import { ResourcePackageSizeDto, UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { UnitDependency } from '@studio-lite/shared-code';
import { VeronaModuleClass } from '../../../models/verona-module.class';
import { reviewSize, ReviewSizeSources } from './review-size.utils';

const veronaModule = (
  key: string,
  name: string,
  fileSize: number,
  model = ''
): VeronaModuleClass => new VeronaModuleClass({
  key,
  sortKey: key,
  fileSize,
  metadata: {
    id: key.split('@')[0], name, version: key.split('@')[1], model
  } as VeronaModuleClass['metadata']
});

const unit = (id: number, key: string): UnitInListDto => ({ id, key, name: `Unit ${key}` } as UnitInListDto);

const overview = (
  id: number,
  player: string,
  definitionSize: number | null,
  dependenciesToPlay: UnitDependency[] = []
): UnitOverviewDto => ({
  id, editor: '', player, schemer: '', codingNeeded: false, definitionSize, dependenciesToPlay
});

const aspect = veronaModule('iqb-player-aspect@2.10', 'Aspect-Player', 1900);
const speedtest = veronaModule('iqb-player-speedtest@1.0', 'Speedtest-Player', 300);
const calculator = veronaModule('iqb-widget-calculator@1.2', 'Rechner', 420, 'CALCULATOR');
const geoGebra: ResourcePackageSizeDto[] = [
  { packageName: 'GeoGebra', name: 'GeoGebra-5.3', size: 9800 },
  { packageName: 'GeoGebra-5.3', name: 'GeoGebra-5.3', size: 9800 }
];

const sources = (overviews: UnitOverviewDto[], more: Partial<ReviewSizeSources> = {}): ReviewSizeSources => ({
  unitIds: overviews.map(entry => entry.id),
  units: overviews.map(entry => unit(entry.id, `M-${entry.id}`)),
  overview: overviews,
  players: { [aspect.key]: aspect, [speedtest.key]: speedtest },
  widgets: [calculator],
  packages: geoGebra,
  ...more
});

describe('reviewSize', () => {
  it('should count each definition in the order of the review, one without content as nothing', () => {
    const size = reviewSize(sources([overview(1, '', 120), overview(2, '', null), overview(3, '', 4100)], {
      unitIds: [3, 1, 2]
    }));

    expect(size.units.map(entry => [entry.key, entry.size])).toEqual([['M-3', 4100], ['M-1', 120], ['M-2', null]]);
    expect(size.unitsSize).toBe(4220);
    expect(size.largest).toBe(4100);
  });

  // there may be several players in one review
  it('should count a player once for all units it plays, and every other player apart', () => {
    const size = reviewSize(sources([
      overview(1, 'iqb-player-aspect@2.10', 100),
      // opens with the later minor version installed, as the unit check finds it
      overview(2, 'iqb-player-aspect@2.9', 100),
      overview(3, 'iqb-player-speedtest@1.0', 100)
    ]));

    expect(size.parts).toEqual([
      {
        kind: 'player', label: 'Aspect-Player 2.10', state: 'installed', size: 1900, units: 2
      },
      {
        kind: 'player', label: 'Speedtest-Player 1.0', state: 'installed', size: 300, units: 1
      }
    ]);
    expect(size.partsSize).toBe(2200);
    expect(size.total).toBe(2500);
  });

  it('should count a package once, however the units spell it, and a widget by the one opened for its type', () => {
    const size = reviewSize(sources([
      overview(1, '', 100, [
        { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' },
        { id: 'geogebra-5.3.itcr.zip', type: 'FILE' },
        { id: 'CALCULATOR', type: 'WIDGET' },
        // nothing the studio provides
        { id: 'sound.mp3', type: 'FILE' },
        { id: 'speech', type: 'SERVICE' }
      ]),
      overview(2, '', 100, [{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }])
    ]));

    expect(size.parts).toEqual([
      {
        kind: 'package', label: 'GeoGebra-5.3', state: 'installed', size: 9800, units: 2
      },
      {
        kind: 'widget', label: 'Rechner 1.2', state: 'installed', size: 420, units: 1
      }
    ]);
    expect(size.total).toBe(200 + 9800 + 420);
    expect(size.largest).toBe(9800);
  });

  it('should name what is not installed without counting it, and what could not be looked up as unknown', () => {
    const needs: UnitDependency[] = [
      { id: 'avatar.itcr.zip', type: 'FILE_TO_UNPACK' }, { id: 'PERIODIC_TABLE', type: 'WIDGET' }
    ];
    const missing = reviewSize(sources([overview(1, 'iqb-player-aspect@3.0', 100, needs)]));
    const unknown = reviewSize(sources([overview(1, 'iqb-player-aspect@3.0', 100, needs)], {
      players: null, widgets: null, packages: null
    }));

    expect(missing.parts.map(part => [part.kind, part.label, part.state, part.size])).toEqual([
      ['player', 'iqb-player-aspect@3.0', 'missing', 0],
      ['package', 'avatar.itcr.zip', 'missing', 0],
      ['widget', 'PERIODIC_TABLE', 'missing', 0]
    ]);
    expect(missing.total).toBe(100);
    expect(unknown.parts.map(part => part.state)).toEqual(['unknown', 'unknown', 'unknown']);
  });

  // an empty list may mean the unit needs nothing, or that it was not saved since the studio keeps one
  it('should count the units with content that name nothing they need beside their player', () => {
    const size = reviewSize(sources([
      overview(1, 'iqb-player-aspect@2.10', 100),
      overview(2, 'iqb-player-aspect@2.10', 100, [{ id: 'CALCULATOR', type: 'WIDGET' }]),
      overview(3, '', null)
    ]));

    expect(size.namingNothing).toBe(1);
  });
});
