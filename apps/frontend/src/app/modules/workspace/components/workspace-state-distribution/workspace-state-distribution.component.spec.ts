import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { State, UnitInListDto } from '@studio-lite-lib/api-dto';
import { WorkspaceStateDistributionComponent } from './workspace-state-distribution.component';
import { WorkspaceService } from '../../services/workspace.service';

class MockWorkspaceService {
  units = signal<{ [group: string]: UnitInListDto[] }>({});
  states = signal<State[]>([]);
}

describe('WorkspaceStateDistributionComponent', () => {
  let fixture: ComponentFixture<WorkspaceStateDistributionComponent>;
  let workspaceService: MockWorkspaceService;

  const texts = (selector: string): string[] => {
    fixture.detectChanges();
    return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll(selector))
      .map(element => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  };

  beforeEach(async () => {
    workspaceService = new MockWorkspaceService();
    await TestBed.configureTestingModule({
      imports: [WorkspaceStateDistributionComponent, TranslateModule.forRoot()],
      providers: [{ provide: WorkspaceService, useValue: workspaceService }]
    }).compileComponents();
    fixture = TestBed.createComponent(WorkspaceStateDistributionComponent);
  });

  it('should show no card while the workspace group has no states', () => {
    workspaceService.units.set({ '': [{ id: 1, key: 'U1', state: '1' }] });

    expect(texts('[data-cy="workspace-overview-states"]')).toEqual([]);
  });

  it('should name each state once, as the head of a column, and each row with its count per state', () => {
    workspaceService.states.set([{ id: 1, label: 'Entwurf', color: '#ff0000' }]);
    workspaceService.units.set({
      '': [{ id: 1, key: 'U1', state: '1' }],
      A: [{ id: 2, key: 'U2' }]
    });

    expect(texts('[data-cy="workspace-overview-state"]')).toEqual(['Entwurf', 'workspace-overview.no-state']);
    expect(texts('[data-cy="workspace-overview-state-row"] .state-group')).toEqual([
      'workspace-overview.all-units (2)', 'workspace-overview.no-unit-group (1)', 'A (1)'
    ]);
    // a state no unit of the group is in leaves its cell empty
    expect(texts('[data-cy="workspace-overview-state-row"] .state-count')).toEqual(['1', '1', '1', '', '', '1']);
  });
});
