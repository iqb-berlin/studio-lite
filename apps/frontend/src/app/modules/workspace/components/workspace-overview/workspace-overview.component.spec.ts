import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { createMock } from '@golevelup/ts-jest';
import { UnitInListDto, VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { WorkspaceOverviewComponent } from './workspace-overview.component';
import { DefaultModules, DropBox, WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';

// A class rather than createMock: the signals change between the readings.
class MockWorkspaceService {
  workspaceGroupName = signal('Mathematik');
  units = signal<{ [group: string]: UnitInListDto[] }>({});
  userAccessLevel = signal(AccessLevel.Developer);
  dropBox = signal<DropBox | null>(null);
  defaultModules = signal<DefaultModules>({ editor: '', player: '', schemer: '' });
  states = signal([]);
  codingShown = signal(true);
  selectedWorkspaceId = 1;
}

describe('WorkspaceOverviewComponent', () => {
  let fixture: ComponentFixture<WorkspaceOverviewComponent>;
  let workspaceService: MockWorkspaceService;
  let moduleService: Pick<ModuleService, 'editors' | 'players' | 'schemers' | 'listLoaded' | 'listVersion'>;
  let getUnitOverview: jest.Mock;

  const fact = (name: string): string | undefined => {
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(`[data-cy="workspace-overview-${name}"]`)?.textContent?.trim();
  };
  const unit = (id: number) => createMock<UnitInListDto>({ id });

  beforeEach(async () => {
    workspaceService = new MockWorkspaceService();
    moduleService = {
      editors: {}, players: {}, schemers: {}, listLoaded: signal(false), listVersion: signal(0)
    };
    getUnitOverview = jest.fn(() => of(null));

    await TestBed.configureTestingModule({
      imports: [WorkspaceOverviewComponent, TranslateModule.forRoot()],
      providers: [
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: ModuleService, useValue: moduleService },
        { provide: WorkspaceBackendService, useValue: { getUnitOverview } },
        { provide: AppBackendService, useValue: { getUnitValidation: () => of(null) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(WorkspaceOverviewComponent);
  });

  it('should name the workspace group and the user\'s role', () => {
    expect(fact('workspace-group')).toBe('Mathematik');
    expect(fact('role')).toBe('access-rights.access-level-2');
  });

  // as the line above the unit list counts them: the units without a group are a group of their own
  it('should count the units and their groups', () => {
    workspaceService.units.set({ '': [unit(1)], A: [unit(2), unit(3)], B: [] });

    expect(fact('units')).toBe('3');
    expect(fact('groups')).toBe('3');
  });

  it.each([
    [{ id: 4, name: 'Abgabe' }, 'Abgabe'],
    [null, 'workspace.no-dropbox-defined']
  ])('should name the drop box %j as %j', (dropBox, text) => {
    workspaceService.dropBox.set(dropBox);

    expect(fact('drop-box')).toBe(text);
  });

  it('should name the default modules, and say where none is set', () => {
    moduleService.editors = {
      'iqb-editor-aspect@3.1': new VeronaModuleClass({
        key: 'iqb-editor-aspect@3.1',
        sortKey: 'iqb-editor-aspect@3.1',
        metadata: createMock<VeronaModuleMetadataDto>({ name: 'Aspect-Editor', version: '3.1.0' })
      })
    };
    workspaceService.defaultModules.set({ editor: 'iqb-editor-aspect@3.1', player: '', schemer: '' });

    expect(fact('editor')).toBe('Aspect-Editor 3.1.0');
    expect(fact('player')).toBe('workspace-overview.no-default-module');
  });

  // once for all the cards, and again whenever the unit list changes
  it('should ask for what the list does not hold of each unit, again when the list changes', () => {
    workspaceService.units.set({ '': [unit(1), unit(2)] });
    fact('units');
    workspaceService.units.set({ '': [unit(1)] });
    fact('units');

    expect(getUnitOverview).toHaveBeenCalledTimes(2);
    expect(getUnitOverview).toHaveBeenCalledWith(1);
  });
});
