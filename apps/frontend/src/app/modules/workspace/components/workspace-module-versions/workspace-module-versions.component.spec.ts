import { ComponentFixture, TestBed } from '@angular/core/testing';
import { createMock } from '@golevelup/ts-jest';
import { signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { WorkspaceModuleVersionsComponent } from './workspace-module-versions.component';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';
import { WorkspaceUnitListComponent } from '../workspace-unit-list/workspace-unit-list.component';

class MockWorkspaceService {
  units = signal<{ [group: string]: UnitInListDto[] }>({});
  hiddenRoutes = signal<string[]>([]);
  codingShown = signal(true);
}

const player = (name: string, version: string) => createMock<VeronaModuleClass>({
  nameAndVersion: `${name} ${version}`, metadata: { isStable: true, version }
});

describe('WorkspaceModuleVersionsComponent', () => {
  let fixture: ComponentFixture<WorkspaceModuleVersionsComponent>;
  let workspaceService: MockWorkspaceService;
  let dialog: { open: jest.Mock };

  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (selector: string) => Array.from<HTMLElement>(element().querySelectorAll(selector))
    .map(found => found.textContent?.trim());

  beforeEach(async () => {
    workspaceService = new MockWorkspaceService();
    dialog = { open: jest.fn() };
    const overview: UnitOverviewDto[] = [
      {
        id: 1,
        editor: '',
        player: 'aspect@2.4',
        schemer: '',
        codingNeeded: true,
        definitionSize: null,
        dependenciesToPlay: []
      },
      {
        id: 2,
        editor: '',
        player: 'aspect@2.6',
        schemer: '',
        codingNeeded: true,
        definitionSize: null,
        dependenciesToPlay: []
      }
    ];
    await TestBed.configureTestingModule({
      imports: [WorkspaceModuleVersionsComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MatDialog, useValue: dialog },
        { provide: WorkspaceService, useValue: workspaceService },
        {
          provide: ModuleService,
          useValue: {
            editors: {},
            players: { 'aspect@2.4': player('Aspect', '2.4.0'), 'aspect@2.6': player('Aspect', '2.6.0') },
            schemers: {},
            listLoaded: signal(true),
            listVersion: signal(0)
          }
        }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(WorkspaceModuleVersionsComponent);
    fixture.componentRef.setInput('overview', overview);
    workspaceService.units.set({ '': [{ id: 1, key: 'U1' }, { id: 2, key: 'U2' }] });
  });

  it('should say how each version stands, and list the units behind a number under its version and group', () => {
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('de', {
      'workspace-overview': {
        'module-units': '{{kind}}|{{module}}|{{group}}|{{count}}',
        'modules-outdated-one': 'one|{{outdated}}|{{units}}'
      }
    });
    translate.use('de');

    expect(texts('[data-cy="workspace-overview-modules-outdated"]')).toEqual(['one|1|2']);
    expect(texts('[data-cy="workspace-overview-module-status"]'))
      .toEqual(['workspace-overview.module-status.older', 'workspace-overview.module-status.current']);
    element().querySelector<HTMLButtonElement>('[data-cy="workspace-overview-unit-count"]')?.click();

    expect(dialog.open).toHaveBeenCalledWith(WorkspaceUnitListComponent, {
      data: {
        title: 'workspace-overview.module-kind.player|Aspect 2.4.0|workspace-overview.no-unit-group|1',
        units: [{ id: 1, key: 'U1' }]
      }
    });
  });

  it('should offer the schemer only where units are coded', () => {
    expect(texts('mat-button-toggle')).toHaveLength(3);

    workspaceService.codingShown.set(false);

    expect(texts('mat-button-toggle')).toEqual([
      'workspace-overview.module-kind.editor', 'workspace-overview.module-kind.player'
    ]);
  });

  // chosen without a unit to show, the card went, and the toggle to choose another kind with it
  it('should offer the schemer only where a unit names or needs one, and keep the card', () => {
    fixture.componentRef.setInput('overview', [1, 2].map((id): UnitOverviewDto => ({
      id,
      editor: '',
      player: 'aspect@2.6',
      schemer: '',
      codingNeeded: false,
      definitionSize: null,
      dependenciesToPlay: []
    })));

    expect(texts('mat-button-toggle')).toEqual([
      'workspace-overview.module-kind.editor', 'workspace-overview.module-kind.player'
    ]);
    expect(element().querySelector('[data-cy="workspace-overview-modules"]')).not.toBeNull();
  });

  it('should offer the editor only where its tab is shown', () => {
    workspaceService.hiddenRoutes.set(['editor']);

    expect(texts('mat-button-toggle')).toEqual([
      'workspace-overview.module-kind.player', 'workspace-overview.module-kind.schemer'
    ]);
  });
});
