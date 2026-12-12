import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { UnitInListDto, UnitOverviewDto } from '@studio-lite-lib/api-dto';
import { WorkspaceModuleVersionsComponent } from './workspace-module-versions.component';
import { WorkspaceService } from '../../services/workspace.service';
import { ModuleService } from '../../../../services/module.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';

class MockWorkspaceService {
  units = signal<{ [group: string]: UnitInListDto[] }>({});
  codingShown = signal(true);
}

const player = (name: string, version: string) => ({
  nameAndVersion: `${name} ${version}`, metadata: { isStable: true, version }
}) as unknown as VeronaModuleClass;

describe('WorkspaceModuleVersionsComponent', () => {
  let fixture: ComponentFixture<WorkspaceModuleVersionsComponent>;
  let workspaceService: MockWorkspaceService;

  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (selector: string) => Array.from<HTMLElement>(element().querySelectorAll(selector))
    .map(found => found.textContent?.trim());

  beforeEach(async () => {
    workspaceService = new MockWorkspaceService();
    const overview: UnitOverviewDto[] = [
      {
        id: 1, editor: '', player: 'aspect@2.4', schemer: '', definitionSize: null
      },
      {
        id: 2, editor: '', player: 'aspect@2.6', schemer: '', definitionSize: null
      }
    ];
    await TestBed.configureTestingModule({
      imports: [WorkspaceModuleVersionsComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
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

  it('should say how each version stands, and hide the units listed when another kind is chosen', () => {
    expect(texts('[data-cy="workspace-overview-module-status"]'))
      .toEqual(['workspace-overview.module-status.older', 'workspace-overview.module-status.current']);
    element().querySelector<HTMLButtonElement>('[data-cy="workspace-overview-unit-count"]')?.click();
    expect(texts('[data-cy="workspace-overview-unit-list"] a')).toEqual(['U1']);

    fixture.componentInstance.selectKind('editor');

    expect(element().querySelector('[data-cy="workspace-overview-unit-list"]')).toBeNull();
  });

  it('should offer the schemer only where units are coded', () => {
    expect(texts('mat-button-toggle')).toHaveLength(3);

    workspaceService.codingShown.set(false);

    expect(texts('mat-button-toggle')).toEqual([
      'workspace-overview.module-kind.editor', 'workspace-overview.module-kind.player'
    ]);
  });
});
