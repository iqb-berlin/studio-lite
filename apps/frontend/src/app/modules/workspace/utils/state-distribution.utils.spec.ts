import { State, UnitInListDto } from '@studio-lite-lib/api-dto';
import { distributeStates, StateDistribution } from './state-distribution.utils';

const draft: State = { id: 1, label: 'Entwurf', color: '#ff0000' };
const done: State = { id: 2, label: 'Fertig', color: '#00ff00' };
const unit = (id: number, state?: string): UnitInListDto => ({ id, key: `U${id}`, state });
const columns = (distribution: StateDistribution | null) => distribution?.columns.map(state => state?.label ?? null);
const segments = (row: { segments: { state: State | null; count: number }[] }) => row.segments
  .map(segment => [segment.state?.label ?? null, segment.count]);

describe('distributeStates', () => {
  it('should count the units per state in the order the group defines the states, without state last', () => {
    const distribution = distributeStates(
      { '': [unit(1, '2'), unit(2), unit(3, '1'), unit(4, '2')] }, [draft, done]
    );
    const [workspace] = distribution?.rows ?? [];

    expect(columns(distribution)).toEqual(['Entwurf', 'Fertig', null]);
    expect(workspace.group).toBeNull();
    expect(workspace.total).toBe(4);
    expect(workspace.counts).toEqual([1, 2, 1]);
    expect(workspace.segments.map(segment => segment.share)).toEqual([25, 50, 25]);
  });

  // #2009: a deleted state stays on its units
  it('should count a unit in a state the group no longer has, or in "0", as without state', () => {
    const distribution = distributeStates({ '': [unit(1, '7'), unit(2, '0'), unit(3, '1')] }, [draft, done]);

    expect(columns(distribution)).toEqual(['Entwurf', null]);
    expect(distribution?.rows[0].counts).toEqual([1, 2]);
  });

  it('should leave out the states no unit is in', () => {
    expect(columns(distributeStates({ '': [unit(1, '2')] }, [draft, done]))).toEqual(['Fertig']);
  });

  it('should add a row per unit group, in the order of the unit list, once there are two with units', () => {
    const distribution = distributeStates({
      Zahlen: [unit(1, '1')],
      '': [unit(2)],
      Ägypten: [unit(3, '2'), unit(4, '2')],
      Leer: []
    }, [draft, done]);
    const rows = distribution?.rows ?? [];

    expect(rows.map(row => row.group)).toEqual([null, '', 'Ägypten', 'Zahlen']);
    // every row has a count for every column; its bar only the states its units are in
    expect(rows.map(row => row.counts)).toEqual([[1, 2, 1], [0, 0, 1], [0, 2, 0], [1, 0, 0]]);
    expect(segments(rows[2])).toEqual([['Fertig', 2]]);
  });

  it('should show one row while only one unit group has units', () => {
    expect(distributeStates({ A: [unit(1, '1')], B: [] }, [draft])?.rows.map(row => row.group)).toEqual([null]);
  });

  it('should show nothing without states or without units', () => {
    expect(distributeStates({ '': [unit(1, '1')] }, [])).toBeNull();
    expect(distributeStates({ A: [] }, [draft])).toBeNull();
  });
});
