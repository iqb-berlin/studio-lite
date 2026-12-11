import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { UnitInListDto, UnitModulesDto } from '@studio-lite-lib/api-dto';
import { WorkspaceModuleVersionsComponent } from './workspace-module-versions.component';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { ModuleService } from '../../../../services/module.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';

class MockWorkspaceService {
  units = signal<{ [group: string]: UnitInListDto[] }>({});
  codingShown = signal(true);
  selectedWorkspaceId = 3;
}

const player = (name: string, version: string) => ({
  nameAndVersion: `${name} ${version}`, metadata: { isStable: true, version }
}) as unknown as VeronaModuleClass;

describe('WorkspaceModuleVersionsComponent', () => {
  let fixture: ComponentFixture<WorkspaceModuleVersionsComponent>;
  let workspaceService: MockWorkspaceService;
  let getUnitModules: jest.Mock;

  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (selector: string) => Array.from<HTMLElement>(element().querySelectorAll(selector))
    .map(found => found.textContent?.trim());

  beforeEach(async () => {
    workspaceService = new MockWorkspaceService();
    const modules: UnitModulesDto[] = [
      {
        id: 1, editor: '', player: 'aspect@2.4', schemer: ''
      },
      {
        id: 2, editor: '', player: 'aspect@2.6', schemer: ''
      }
    ];
    getUnitModules = jest.fn(() => of(modules));
    await TestBed.configureTestingModule({
      imports: [WorkspaceModuleVersionsComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: WorkspaceBackendService, useValue: { getUnitModules } },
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
    workspaceService.units.set({ '': [{ id: 1, key: 'U1' }, { id: 2, key: 'U2' }] });
  });

  it('should list the units behind a number clicked, each a link to its properties, until it is clicked again', () => {
    expect(texts('[data-cy="workspace-overview-module-status"]'))
      .toEqual(['workspace-overview.module-status.older', 'workspace-overview.module-status.current']);
    const older = element().querySelector<HTMLButtonElement>('[data-cy="workspace-overview-module-count"]');

    older?.click();

    expect(texts('[data-cy="workspace-overview-module-units"] a')).toEqual(['U1']);
    expect(element().querySelector('[data-cy="workspace-overview-module-units"] a')?.getAttribute('href'))
      .toBe('/1/properties');

    older?.click();

    expect(element().querySelector('[data-cy="workspace-overview-module-units"]')).toBeNull();
  });

  it('should ask for the modules again when the unit list changes', () => {
    element();
    workspaceService.units.set({ '': [{ id: 1, key: 'U1' }] });
    element();

    expect(getUnitModules).toHaveBeenCalledTimes(2);
    expect(getUnitModules).toHaveBeenCalledWith(3);
  });

  it('should offer the schemer only where units are coded', () => {
    expect(texts('mat-button-toggle')).toHaveLength(3);

    workspaceService.codingShown.set(false);

    expect(texts('mat-button-toggle')).toEqual([
      'workspace-overview.module-kind.editor', 'workspace-overview.module-kind.player'
    ]);
  });
});
