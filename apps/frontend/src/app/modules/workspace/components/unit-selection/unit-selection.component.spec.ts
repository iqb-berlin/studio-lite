/* eslint-disable max-classes-per-file */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { Component, Input, signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { Sort, MatSortHeader } from '@angular/material/sort';
import { of, Subject } from 'rxjs';
import { By } from '@angular/platform-browser';
import { UnitSelectionComponent } from './unit-selection.component';
import { environment } from '../../../../../environments/environment';
import { WorkspaceService } from '../../services/workspace.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { UnitLockService } from '../../services/unit-lock.service';
import { UnitTableComponent } from '../unit-table/unit-table.component';
import { UnitGroupsComponent } from '../unit-groups/unit-groups.component';
import { UnitGroupComponent } from '../unit-group/unit-group.component';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';

@Component({ selector: 'studio-lite-unit-table', template: '', standalone: true })
class MockUnitTableComponent {
  @Input() hasSortHeader!: boolean;
  @Input() unitList!: UnitInListDto[];
  @Input() locks!: unknown;
  sortHeader = {} as MatSortHeader;
  sort = jest.fn();
}

@Component({ selector: 'studio-lite-search-filter', template: '', standalone: true })
class MockSearchFilterComponent {
  value: string = '';
}

@Component({ selector: 'studio-lite-unit-groups', template: '<ng-content />', standalone: true })
class MockUnitGroupsComponent {
  @Input() expandedGroups !: number;
  @Input() numberOfGroups !: number;
  @Input() groupsInfo !: string;
  @Input('unitGroupList') unitGroupList!: unknown;
}

@Component({ selector: 'studio-lite-unit-group', template: '', standalone: true })
class MockUnitGroupComponent {
  @Input() count!: number;
  @Input() title!: string;
  @Input() expandAll!: unknown;
}

describe('UnitSelectionComponent', () => {
  let component: UnitSelectionComponent;
  let fixture: ComponentFixture<UnitSelectionComponent>;
  let workspaceServiceMock: WorkspaceService;
  let backendServiceMock: WorkspaceBackendService;

  beforeEach(async () => {
    workspaceServiceMock = {
      onCommentsUpdated: new Subject<void>(),
      unitGroupsChanged$: new Subject<void>(),
      workspaceSettings: { unitGroups: [] },
      selectedWorkspaceId: 1,
      resetUnitList: jest.fn(),
      selectedUnit$: new Subject<number>(),
      states: signal([])
    } as unknown as WorkspaceService;

    backendServiceMock = {
      getUnitGroups: jest.fn().mockReturnValue(of([])),
      getUnitList: jest.fn().mockReturnValue(of([]))
    } as unknown as WorkspaceBackendService;

    const routerMock: Router = {
      navigate: jest.fn().mockResolvedValue(true),
      routerState: { snapshot: { url: '/a/1' } }
    } as unknown as Router;

    await TestBed.configureTestingModule({
      imports: [
        UnitSelectionComponent,
        TranslateModule.forRoot(),
        MockUnitTableComponent,
        MockSearchFilterComponent,
        MockUnitGroupsComponent,
        MockUnitGroupComponent
      ],
      providers: [
        provideHttpClient(),
        { provide: Router, useValue: routerMock },
        { provide: ActivatedRoute, useValue: { parent: {}, root: {} } },
        { provide: WorkspaceService, useValue: workspaceServiceMock },
        { provide: WorkspaceBackendService, useValue: backendServiceMock },
        { provide: UnitLockService, useValue: { locks: signal([]) } },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }]
    })
      .overrideComponent(UnitSelectionComponent, {
        remove: {
          imports: [
            UnitGroupsComponent,
            SearchFilterComponent,
            UnitTableComponent,
            UnitGroupComponent
          ]
        },
        add: {
          imports: [
            MockUnitGroupsComponent,
            MockSearchFilterComponent,
            MockUnitTableComponent,
            MockUnitGroupComponent
          ]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(UnitSelectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // the unit groups are edited on a page of the workspace beside the list
  it('should load the units anew when the unit groups change', () => {
    jest.mocked(backendServiceMock.getUnitList).mockClear();

    (workspaceServiceMock.unitGroupsChanged$ as Subject<void>).next();

    expect(jest.mocked(backendServiceMock.getUnitList).mock.calls).toHaveLength(1);
  });

  it('should calculate stats when setting unitList', () => {
    component.setU = {
      'Group 1': [{ id: 1 }, { id: 2 }] as UnitInListDto[],
      'Group 2': [{ id: 3 }] as UnitInListDto[]
    };
    expect(component.numberOfGroups).toBe(2);
    expect(component.numberOfUnits).toBe(3);
    expect(component.expandedGroups).toBe(2);
    expect(component.groupsInfo).toContain('2 workspace.groups');
    expect(component.groupsInfo).toContain('3 workspace.units');
  });

  it('should list the groups in dictionary order (#1872)', () => {
    component.setU = {
      Zusatz: [], lesen: [], 'Gruppe 10': [], Ökologie: [], 'Gruppe 2': [], '': []
    };
    fixture.detectChanges();

    const titles = fixture.debugElement
      .queryAll(By.directive(MockUnitGroupComponent))
      .map(group => (group.componentInstance as MockUnitGroupComponent).title);
    expect(titles).toEqual(['', 'Gruppe 2', 'Gruppe 10', 'lesen', 'Ökologie', 'Zusatz']);
  });

  it('should name a single group and a single unit in the singular', () => {
    component.setU = { 'Group 1': [{ id: 1 }] as UnitInListDto[] };

    expect(component.groupsInfo).toBe('1 workspace.group | 1 workspace.unit');
  });

  it('should count no units in the plural, beside an empty group and in an empty workspace (#2481)', () => {
    component.setU = { 'Group 1': [] };
    expect(component.groupsInfo).toBe('1 workspace.group | 0 workspace.units');

    component.setU = {};
    expect(component.groupsInfo).toBe('0 workspace.groups | 0 workspace.units');
  });

  it('should update expandedGroups count on change', () => {
    component.expandedGroups = 5;
    component.onExpandedChange(true);
    expect(component.expandedGroups).toBe(6);

    component.onExpandedChange(false);
    expect(component.expandedGroups).toBe(5);
  });

  it('should propagate sort event to other tables', () => {
    const table1 = new MockUnitTableComponent() as unknown as UnitTableComponent;
    const table2 = new MockUnitTableComponent() as unknown as UnitTableComponent;
    const table3 = new MockUnitTableComponent() as unknown as UnitTableComponent;

    // The component types unitTables as UnitTableComponent[], so we provide an array
    component.unitTables = [table1, table2, table3];

    const sortEvent = { sortState: {} as Sort, table: table1 };
    component.sortUnitTables(sortEvent);

    expect(table1.sortHeader).toBeDefined();
    expect(table1.sort).not.toHaveBeenCalled();
    expect(table2.sort).toHaveBeenCalled();
    expect(table3.sort).toHaveBeenCalled();
  });
});
