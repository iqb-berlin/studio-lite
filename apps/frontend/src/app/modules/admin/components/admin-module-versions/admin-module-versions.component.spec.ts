import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { createMock } from '@golevelup/ts-jest';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { UnitOverviewDto, WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { AdminModuleVersionsComponent } from './admin-module-versions.component';
import { ModuleService } from '../../../../services/module.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';
import { AppService } from '../../../../services/app.service';
import {
  FAILED_UNIT_LIST, WorkspaceBackendService
} from '../../../workspace/services/workspace-backend.service';
import {
  WorkspaceUnitListComponent
} from '../../../workspace/components/workspace-unit-list/workspace-unit-list.component';

const installedModule = (name: string, version: string) => createMock<VeronaModuleClass>({
  nameAndVersion: `${name} ${version}`, metadata: { isStable: true, version }
});

const workspace = (
  workspaceId: number,
  workspaceName: string,
  players: Record<string, number>,
  editors: Record<string, number> = {},
  schemers: Record<string, number> = {}
): WorkspaceReportDto => ({
  groupId: 1,
  groupName: 'Mathe',
  workspaceId,
  workspaceName,
  lastChange: null,
  unitCount: Object.values(players).reduce((sum, count) => sum + count, 0),
  hiddenRoutes: [],
  editors,
  players,
  schemers
});

describe('AdminModuleVersionsComponent', () => {
  let fixture: ComponentFixture<AdminModuleVersionsComponent>;
  const backend = createMock<WorkspaceBackendService>();
  const dialog = createMock<MatDialog>();
  const snackBar = createMock<MatSnackBar>();
  const listLoaded = signal(true);

  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (selector: string) => Array.from<HTMLElement>(element().querySelectorAll(selector))
    .map(found => found.textContent?.trim());
  /** each row as its id, the link on it, its name, its group's id and its numbers */
  const rows = () => Array.from<HTMLElement>(element().querySelectorAll('[data-cy="admin-workspaces-module-row"]'))
    .map(row => [
      row.querySelector('[data-cy="admin-workspaces-module-id"]')?.textContent?.trim(),
      row.querySelector('[data-cy="admin-workspaces-module-id"] a')?.getAttribute('href'),
      row.querySelector('[data-cy="admin-workspaces-module-name"]')?.textContent?.trim(),
      row.querySelector('[data-cy="admin-workspaces-module-group-id"]')?.textContent?.trim(),
      Array.from(row.querySelectorAll('[data-cy="admin-workspaces-module-cell"]')).map(cell => cell.textContent?.trim())
    ]);

  beforeEach(async () => {
    listLoaded.set(true);
    await TestBed.configureTestingModule({
      imports: [AdminModuleVersionsComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        {
          provide: ModuleService,
          useValue: {
            editors: { 'editor@1.0': installedModule('Editor', '1.0.0') },
            players: {
              'aspect@2.4': installedModule('Aspect', '2.4.0'),
              'aspect@2.6': installedModule('Aspect', '2.6.0')
            },
            schemers: {},
            listLoaded,
            listVersion: signal(0)
          }
        },
        { provide: WorkspaceBackendService, useValue: backend },
        { provide: MatDialog, useValue: dialog },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: AppService, useValue: { dataLoading: false } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(AdminModuleVersionsComponent);
  });

  /** the head of a column, by its name: id, name, groupId */
  const head = (column: string) => element().querySelector<HTMLElement>(`th.mat-column-${column}`);
  const ids = () => rows().map(([id]) => id);

  it('should count the units of each workspace per version, by group id and name, the id a link to it', () => {
    fixture.componentRef.setInput('report', [
      workspace(2, 'Zwei', { 'aspect@2.4': 3 }),
      workspace(1, 'Eins', { 'aspect@2.4': 2, 'aspect@2.6': 1 }),
      { ...workspace(3, 'Drei', { 'aspect@2.6': 4 }), groupId: 2, groupName: 'Deutsch' }
    ]);
    expect(texts('[data-cy="admin-workspaces-module-status"]'))
      .toEqual(['workspace-overview.module-status.older', 'workspace-overview.module-status.current']);

    expect(rows()).toEqual([
      ['1', '/a/1/overview', 'Eins', '1', ['2', '1']],
      ['2', '/a/2/overview', 'Zwei', '1', ['3', '']],
      ['3', '/a/3/overview', 'Drei', '2', ['', '4']]
    ]);
    // the newest version in teal, an older one plain
    expect(Array.from<HTMLElement>(element().querySelectorAll('[data-cy="admin-workspaces-module-count"]'))
      .map(count => count.classList.contains('tone-good'))).toEqual([false, true, false, true]);
  });

  // the column of the former table of the workspaces (#2251)
  it('should name the routes each workspace hides, in the order of the settings', () => {
    fixture.componentRef.setInput('report', [
      { ...workspace(1, 'Eins', {}), hiddenRoutes: ['schemer', 'editor'] },
      workspace(2, 'Zwei', {})
    ]);

    expect(texts('[data-cy="admin-workspaces-module-hidden-routes"]').map(text => text?.replace(/\s+/g, ' ')))
      .toEqual(['workspace.routes.editor, workspace.routes.schemer', '–']);
  });

  it('should list the units behind a number, of its workspace and its column, in the dialog of the overview', () => {
    jest.clearAllMocks();
    backend.getUnitList.mockReturnValue(of([{ id: 7, key: 'U7', name: 'Sieben' }, { id: 8, key: 'U8' }]));
    backend.getUnitOverview.mockReturnValue(of([
      createMock<UnitOverviewDto>({ id: 7, player: 'aspect@2.4' }),
      createMock<UnitOverviewDto>({ id: 8, player: 'aspect@2.6' })
    ]));
    fixture.componentRef.setInput('report', [workspace(3, 'Drei', { 'aspect@2.4': 1, 'aspect@2.6': 1 })]);

    element().querySelector<HTMLButtonElement>('[data-cy="admin-workspaces-module-count"]')?.click();

    expect(backend.getUnitList).toHaveBeenCalledWith(3);
    expect(backend.getUnitOverview).toHaveBeenCalledWith(3);
    expect(dialog.open).toHaveBeenCalledWith(WorkspaceUnitListComponent, {
      data: {
        title: 'workspace-overview.module-units',
        units: [{ id: 7, key: 'U7', name: 'Sieben' }],
        workspaceId: 3
      }
    });
  });

  it('should open no dialog but say so where the units could not be loaded', () => {
    jest.clearAllMocks();
    backend.getUnitList.mockReturnValue(of(FAILED_UNIT_LIST));
    backend.getUnitOverview.mockReturnValue(of([]));
    fixture.componentRef.setInput('report', [workspace(3, 'Drei', { 'aspect@2.4': 1 })]);

    element().querySelector<HTMLButtonElement>('[data-cy="admin-workspaces-module-count"]')?.click();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(snackBar.open).toHaveBeenCalledWith('admin.workspace-units-failed', 'error', { duration: 3000 });
  });

  it('should show the workspaces whose name, id or group id contains the filter, case ignored', () => {
    fixture.componentRef.setInput('report', [
      workspace(1, 'Eins', { 'aspect@2.4': 2 }),
      workspace(2, 'Zwei', { 'aspect@2.4': 3 }),
      { ...workspace(3, 'Drei', { 'aspect@2.6': 4 }), groupId: 2, groupName: 'Deutsch' }
    ]);
    fixture.componentRef.setInput('filter', 'ZW');

    expect(rows()).toEqual([['2', '/a/2/overview', 'Zwei', '1', ['3', '']]]);
    // as the former table: by the id of a workspace or of its group as well
    fixture.componentRef.setInput('filter', '3');
    expect(rows().map(([id]) => id)).toEqual(['3']);
    fixture.componentRef.setInput('filter', '2');
    expect(rows().map(([id]) => id)).toEqual(['2', '3']);
    // the summary still counts every unit
    expect(fixture.componentInstance.usage()?.units).toBe(9);
  });

  it('should sort the workspaces by the head clicked', () => {
    fixture.componentRef.setInput('report', [
      workspace(1, 'Eins', { 'aspect@2.4': 1 }),
      workspace(2, 'Zwei', { 'aspect@2.4': 5 }),
      { ...workspace(3, 'Drei', { 'aspect@2.4': 3 }), groupId: 2, groupName: 'Deutsch' }
    ]);
    expect(ids()).toEqual(['1', '2', '3']);

    head('name')?.click();
    expect(ids()).toEqual(['3', '1', '2']);
    head('name')?.click();
    expect(ids()).toEqual(['2', '1', '3']);

    // a version column by its numbers
    element().querySelectorAll<HTMLElement>('th.module-table-column')[0].click();
    expect(ids()).toEqual(['1', '3', '2']);
  });

  it('should page the workspaces', async () => {
    fixture.componentRef.setInput('report', Array.from({ length: 12 }, (_, index) => workspace(
      index + 1,
      `WS ${String(index + 1).padStart(2, '0')}`,
      { 'aspect@2.4': 1 }
    )));
    expect(rows().length).toBe(10);
    // the data source tells the paginator its length a microtask later
    await fixture.whenStable();

    element().querySelector<HTMLButtonElement>('.mat-mdc-paginator-navigation-next')?.click();

    expect(ids()).toEqual(['11', '12']);
  });

  it('should go back to the first page when the filter, the order or the kind changes', async () => {
    fixture.componentRef.setInput('report', Array.from({ length: 12 }, (_, index) => workspace(
      index + 1,
      `WS ${String(index + 1).padStart(2, '0')}`,
      { 'aspect@2.4': 1 },
      { 'editor@1.0': 1 }
    )));
    const nextPage = async () => {
      element();
      await fixture.whenStable();
      element().querySelector<HTMLButtonElement>('.mat-mdc-paginator-navigation-next')?.click();
      expect(ids()).toEqual(['11', '12']);
    };

    await nextPage();
    fixture.componentRef.setInput('filter', 'ws');
    expect(ids().length).toBe(10);
    expect(ids()[0]).toBe('1');

    await nextPage();
    head('id')?.click();
    expect(ids()[0]).toBe('1');

    await nextPage();
    element().querySelector<HTMLElement>('[data-cy="admin-workspaces-module-kind-editor"] button')?.click();
    expect(ids()[0]).toBe('1');
  });

  // the heads were known to the sort by their place: the column of no module, kept from the kind before, had its
  // place taken by another version, and the sort threw on two heads with one id
  it('should switch to a kind with more versions, and sort by the column of no module there', () => {
    fixture.componentRef.setInput('report', [
      workspace(1, 'Eins', { 'aspect@2.4': 1, '': 1 }, { 'editor@1.0': 1, 'editor@2.0': 1, '': 2 }),
      workspace(2, 'Zwei', { 'aspect@2.4': 1 }, { 'editor@1.0': 1 })
    ]);
    expect(ids()).toEqual(['1', '2']);

    element().querySelector<HTMLElement>('[data-cy="admin-workspaces-module-kind-editor"] button')?.click();
    const heads = element().querySelectorAll<HTMLElement>('th.module-table-column');
    expect(heads.length).toBe(3);

    // by the units without an editor: Zwei has none of them, Eins two
    heads[2].click();
    expect(ids()).toEqual(['2', '1']);
    heads[2].click();
    expect(ids()).toEqual(['1', '2']);
  });

  it('should count the versions of the kind chosen', () => {
    fixture.componentRef.setInput('report', [workspace(1, 'Eins', { 'aspect@2.4': 2 }, { 'editor@1.0': 4 })]);
    expect(texts('[data-cy="admin-workspaces-module-count"]')).toEqual(['2']);

    element().querySelector<HTMLElement>('[data-cy="admin-workspaces-module-kind-editor"] button')?.click();

    expect(texts('[data-cy="admin-workspaces-module-count"]')).toEqual(['4']);
  });

  it('should offer the schemer only where a unit names one', () => {
    fixture.componentRef.setInput('report', [workspace(1, 'Eins', { 'aspect@2.4': 2 }, {}, { '': 2 })]);
    expect(element().querySelector('[data-cy="admin-workspaces-module-kind-schemer"]')).toBeNull();

    fixture.componentRef.setInput('report', [workspace(1, 'Eins', { 'aspect@2.4': 2 }, {}, { 'schemer@2.0': 2 })]);
    expect(element().querySelector('[data-cy="admin-workspaces-module-kind-schemer"]')).not.toBeNull();
  });

  // the installed modules failed to load: the workspaces are listed all the same, their ids found nowhere else
  it('should list each workspace without its versions where the installed modules are not known', () => {
    listLoaded.set(false);
    fixture.componentRef.setInput('report', [workspace(1, 'Eins', { 'aspect@2.4': 2 })]);

    expect(element().querySelector('[data-cy="admin-workspaces-modules-unknown"]')).not.toBeNull();
    expect(element().querySelector('[data-cy="admin-workspaces-module-kind-player"]')).toBeNull();
    expect(rows()).toEqual([['1', '/a/1/overview', 'Eins', '1', []]]);
  });

  // the table stands in for the table of the workspaces: without units, their ids are found nowhere else
  it('should say so where the studio has no units, and still list each workspace with its ids', () => {
    fixture.componentRef.setInput('report', [workspace(1, 'Leer', {})]);

    expect(element().querySelector('[data-cy="admin-workspaces-modules-none"]')).not.toBeNull();
    expect(element().querySelector('[data-cy="admin-workspaces-modules-outdated"]')).toBeNull();
    expect(rows()).toEqual([['1', '/a/1/overview', 'Leer', '1', []]]);
  });
});
