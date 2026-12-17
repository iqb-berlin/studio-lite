import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { WorkspaceService } from '../services/workspace.service';
import { unitListChanges } from './unit-list-changes.utils';

describe('unitListChanges', () => {
  const listed = (id: number) => [{ id, key: `U${id}` } as UnitInListDto];

  type Answer = UnitInListDto[] | 'failed' | null;

  const follow = (atStart: Answer, then: Answer[]): number[] => {
    const answer = signal(atStart);
    const workspaceService = {
      currentUnits: computed(() => (answer() === 'failed' ? null : answer())),
      unitListFailed: computed(() => answer() === 'failed')
    } as unknown as WorkspaceService;
    const told: number[] = [];
    TestBed.runInInjectionContext(() => unitListChanges(workspaceService))
      .subscribe(units => told.push(...units.map(unit => unit.id)));
    TestBed.tick();
    then.forEach(units => {
      answer.set(units);
      TestBed.tick();
    });
    return told;
  };

  it.each<[string, Answer, Answer[], number[]]>([
    ['a list loaded anew, not of the one there as the page opens', listed(1), [listed(2), listed(3)], [2, 3]],
    ['the second list where the first is still on its way then', null, [listed(1), listed(2)], [2]],
    ['the next list after one that could not be loaded', listed(1), ['failed', listed(2)], [2]],
    ['the first list where none could be loaded before the page opened', 'failed', [listed(1)], [1]],
    ['the first list where the one on its way could not be loaded', null, ['failed', listed(1)], [1]]
  ])('should tell of %s', (_, atStart, then, told) => {
    expect(follow(atStart, then)).toEqual(told);
  });
});
