import { State, UnitInListDto } from '@studio-lite-lib/api-dto';
import { distributeStates } from './state-distribution.utils';

const draft: State = { id: 1, label: 'Entwurf', color: '#ff0000' };
const done: State = { id: 2, label: 'Fertig', color: '#00ff00' };
const unit = (id: number, state?: string): UnitInListDto => ({ id, key: `U${id}`, state });
const counts = (bar: { segments: { state: State | null; count: number }[] }) => bar.segments
  .map(segment => [segment.state?.label ?? null, segment.count]);

describe('distributeStates', () => {
  it('should count the units per state in the order the group defines the states, without state last', () => {
    const [workspace] = distributeStates({ '': [unit(1, '2'), unit(2), unit(3, '1'), unit(4, '2')] }, [draft, done]);

    expect(workspace.group).toBeNull();
    expect(workspace.total).toBe(4);
    expect(counts(workspace)).toEqual([['Entwurf', 1], ['Fertig', 2], [null, 1]]);
    expect(workspace.segments.map(segment => segment.share)).toEqual([25, 50, 25]);
  });

  // #2009: a deleted state stays on its units
  it('should count a unit in a state the group no longer has, or in "0", as without state', () => {
    const [workspace] = distributeStates({ '': [unit(1, '7'), unit(2, '0'), unit(3, '1')] }, [draft, done]);

    expect(counts(workspace)).toEqual([['Entwurf', 1], [null, 2]]);
  });

  it('should leave out the states no unit is in', () => {
    const [workspace] = distributeStates({ '': [unit(1, '2')] }, [draft, done]);

    expect(counts(workspace)).toEqual([['Fertig', 1]]);
  });

  it('should add a bar per unit group, in the order of the unit list, once there are two with units', () => {
    const bars = distributeStates({
      Zahlen: [unit(1, '1')],
      '': [unit(2)],
      Ägypten: [unit(3, '2'), unit(4, '2')],
      Leer: []
    }, [draft, done]);

    expect(bars.map(bar => bar.group)).toEqual([null, '', 'Ägypten', 'Zahlen']);
    expect(counts(bars[0])).toEqual([['Entwurf', 1], ['Fertig', 2], [null, 1]]);
    expect(counts(bars[2])).toEqual([['Fertig', 2]]);
  });

  it('should show one bar while only one unit group has units', () => {
    expect(distributeStates({ A: [unit(1, '1')], B: [] }, [draft]).map(bar => bar.group)).toEqual([null]);
  });

  it('should show nothing without states or without units', () => {
    expect(distributeStates({ '': [unit(1, '1')] }, [])).toEqual([]);
    expect(distributeStates({ A: [] }, [draft])).toEqual([]);
  });
});
