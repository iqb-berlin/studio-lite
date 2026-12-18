import { createMock } from '@golevelup/ts-jest';
import { UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { columnUnits } from './workspace-column-units.utils';
import { VeronaModuleClass } from '../../../models/verona-module.class';

const version = (nameAndVersion: string) => createMock<VeronaModuleClass>({
  nameAndVersion, metadata: { isStable: true, version: nameAndVersion.split(' ')[1] }
});
const installed = { 'aspect@2.4': version('Aspect 2.4.0'), 'aspect@2.6': version('Aspect 2.6.0') };
const overview = (id: number, player: string) => createMock<UnitOverviewDto>({ id, player });

describe('columnUnits', () => {
  const units = [
    { id: 1, key: 'U10', name: 'Zehn' },
    { id: 2, key: 'U2', name: 'Zwei' },
    { id: 3, key: 'u3', name: 'Drei' },
    { id: 4, key: 'U4', name: 'Vier' },
    // not in the overview: it was added after the overview was read
    { id: 5, key: 'U5', name: 'Fünf' }
  ];
  const overviews = [
    overview(1, 'aspect@2.4'),
    // 2.3 is not installed: it opens with the latest minor version, 2.6, and stands in its column
    overview(2, 'aspect@2.3'),
    overview(3, 'aspect@2.6'),
    overview(4, '')
  ];

  it('should list the units of the column by key, also those whose key opens with its version', () => {
    expect(columnUnits(units, overviews, 'player', installed, 'aspect@2.6')).toEqual([
      { id: 2, key: 'U2', name: 'Zwei' },
      { id: 3, key: 'u3', name: 'Drei' }
    ]);
    expect(columnUnits(units, overviews, 'player', installed, 'aspect@2.4').map(({ key }) => key)).toEqual(['U10']);
  });

  it('should list the units without a module in the column of no module', () => {
    expect(columnUnits(units, overviews, 'player', installed, '').map(({ key }) => key)).toEqual(['U4']);
  });

  it('should list the units of a version not installed under their own key', () => {
    expect(columnUnits(units, [overview(1, 'aspect@1.0')], 'player', installed, 'aspect@1.0')
      .map(({ key }) => key)).toEqual(['U10']);
  });
});
