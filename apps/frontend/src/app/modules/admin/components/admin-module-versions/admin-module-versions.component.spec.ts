import { ComponentFixture, TestBed } from '@angular/core/testing';
import { createMock } from '@golevelup/ts-jest';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { AdminModuleVersionsComponent } from './admin-module-versions.component';
import { ModuleService } from '../../../../services/module.service';
import { VeronaModuleClass } from '../../../../models/verona-module.class';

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
  editors,
  players,
  schemers
});

describe('AdminModuleVersionsComponent', () => {
  let fixture: ComponentFixture<AdminModuleVersionsComponent>;

  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement;
  };
  const texts = (selector: string) => Array.from<HTMLElement>(element().querySelectorAll(selector))
    .map(found => found.textContent?.trim());
  /** each row as its id, its link and name, its group's id and its numbers */
  const rows = () => Array.from<HTMLElement>(element().querySelectorAll('[data-cy="admin-workspaces-module-row"]'))
    .map(row => [
      row.querySelector('[data-cy="admin-workspaces-module-id"]')?.textContent?.trim(),
      row.querySelector('a')?.getAttribute('href'),
      row.querySelector('a')?.textContent?.trim(),
      row.querySelector('[data-cy="admin-workspaces-module-group-id"]')?.textContent?.trim(),
      Array.from(row.querySelectorAll('[data-cy="admin-workspaces-module-cell"]')).map(cell => cell.textContent?.trim())
    ]);

  beforeEach(async () => {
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
            listLoaded: signal(true),
            listVersion: signal(0)
          }
        }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(AdminModuleVersionsComponent);
  });

  it('should count the units of each workspace per version, under its group, each a link to its overview', () => {
    fixture.componentRef.setInput('report', [
      workspace(2, 'Zwei', { 'aspect@2.4': 3 }),
      workspace(1, 'Eins', { 'aspect@2.4': 2, 'aspect@2.6': 1 }),
      { ...workspace(3, 'Drei', { 'aspect@2.6': 4 }), groupId: 2, groupName: 'Deutsch' }
    ]);
    expect(texts('[data-cy="admin-workspaces-module-status"]'))
      .toEqual(['workspace-overview.module-status.older', 'workspace-overview.module-status.current']);
    expect(texts('[data-cy="admin-workspaces-module-group"]')).toEqual(['Deutsch', 'Mathe']);

    expect(rows()).toEqual([
      ['3', '/a/3/overview', 'Drei', '2', ['', '4']],
      ['1', '/a/1/overview', 'Eins', '1', ['2', '1']],
      ['2', '/a/2/overview', 'Zwei', '1', ['3', '']]
    ]);
    // the newest version in teal, an older one plain
    expect(Array.from<HTMLElement>(element().querySelectorAll('[data-cy="admin-workspaces-module-count"]'))
      .map(count => count.classList.contains('tone-good'))).toEqual([true, false, true, false]);
  });

  it('should show the workspaces whose name contains the filter, case ignored, and only their groups', () => {
    fixture.componentRef.setInput('report', [
      workspace(1, 'Eins', { 'aspect@2.4': 2 }),
      workspace(2, 'Zwei', { 'aspect@2.4': 3 }),
      { ...workspace(3, 'Drei', { 'aspect@2.6': 4 }), groupId: 2, groupName: 'Deutsch' }
    ]);
    fixture.componentRef.setInput('filter', 'ZW');

    expect(texts('[data-cy="admin-workspaces-module-group"]')).toEqual(['Mathe']);
    expect(rows()).toEqual([['2', '/a/2/overview', 'Zwei', '1', ['3', '']]]);
    // the summary still counts every unit
    expect(fixture.componentInstance.usage()?.units).toBe(9);
  });

  it('should sort the workspaces within their group by the head clicked', () => {
    fixture.componentRef.setInput('report', [
      workspace(1, 'Eins', { 'aspect@2.4': 1 }),
      workspace(2, 'Zwei', { 'aspect@2.4': 5 }),
      { ...workspace(3, 'Drei', { 'aspect@2.4': 3 }), groupId: 2, groupName: 'Deutsch' }
    ]);
    const ids = () => rows().map(([id]) => id);
    const head = (id: string) => element().querySelector<HTMLElement>(`[mat-sort-header="${id}"]`);
    expect(ids()).toEqual(['3', '1', '2']);

    head('id')?.click();
    head('id')?.click();
    expect(ids()).toEqual(['3', '2', '1']);

    // the version column by its numbers; the groups stay where they are
    element().querySelectorAll<HTMLElement>('th.module-table-column')[0].click();
    expect(ids()).toEqual(['3', '1', '2']);
  });

  it('should page the workspaces, heading their group again on the next page', () => {
    fixture.componentRef.setInput('report', Array.from({ length: 12 }, (_, index) => workspace(
      index + 1,
      `WS ${String(index + 1).padStart(2, '0')}`,
      { 'aspect@2.4': 1 }
    )));
    expect(rows().length).toBe(10);

    element().querySelector<HTMLButtonElement>('.mat-mdc-paginator-navigation-next')?.click();

    expect(rows().map(([id]) => id)).toEqual(['11', '12']);
    expect(texts('[data-cy="admin-workspaces-module-group"]')).toEqual(['Mathe']);
  });

  // the heads were known to the sort by their place: the column of no module, kept from the kind before, had its
  // place taken by another version, and the sort threw on two heads with one id
  it('should switch to a kind with more versions, and sort by the column of no module there', () => {
    fixture.componentRef.setInput('report', [
      workspace(1, 'Eins', { 'aspect@2.4': 1, '': 1 }, { 'editor@1.0': 1, 'editor@2.0': 1, '': 2 }),
      workspace(2, 'Zwei', { 'aspect@2.4': 1 }, { 'editor@1.0': 1 })
    ]);
    expect(rows().map(([id]) => id)).toEqual(['1', '2']);

    element().querySelector<HTMLElement>('[data-cy="admin-workspaces-module-kind-editor"] button')?.click();
    const heads = element().querySelectorAll<HTMLElement>('th.module-table-column');
    expect(heads.length).toBe(3);

    // by the units without an editor: Zwei has none of them, Eins two
    heads[2].click();
    expect(rows().map(([id]) => id)).toEqual(['2', '1']);
    heads[2].click();
    expect(rows().map(([id]) => id)).toEqual(['1', '2']);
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

  // the panel stands in for the table of the workspaces: without units, their ids are found nowhere else
  it('should say so where the studio has no units, and still list each workspace with its ids', () => {
    fixture.componentRef.setInput('report', [workspace(1, 'Leer', {})]);

    expect(element().querySelector('[data-cy="admin-workspaces-modules-none"]')).not.toBeNull();
    expect(element().querySelector('[data-cy="admin-workspaces-modules-outdated"]')).toBeNull();
    expect(rows()).toEqual([['1', '/a/1/overview', 'Leer', '1', []]]);
  });
});
