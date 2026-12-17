// eslint-disable-next-line max-classes-per-file
import {
  ComponentFixture, fakeAsync, flush, TestBed
} from '@angular/core/testing';
import {
  Component, EventEmitter, input, Input, Output, signal
} from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { By } from '@angular/platform-browser';
import {
  ActivatedRoute, convertToParamMap, ParamMap, Router
} from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { UnitInListDto, UnitMetadataReportDto } from '@studio-lite-lib/api-dto';
import { ShowMetadataComponent } from './show-metadata.component';
import { WorkspaceService } from '../../services/workspace.service';
import { MetadataService } from '../../../metadata/services/metadata.service';
import { MetadataDiagramComponent } from '../metadata-diagram/metadata-diagram.component';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import {
  MetadataReport, TableViewComponent
} from '../../../metadata/components/table-view/table-view.component';

@Component({ selector: 'studio-lite-select-unit-list', template: '' })
class MockSelectUnitListComponent {
  @Input() workspace!: number;
  @Input() selectedUnitId!: number;
  @Input('initially-all') initiallyAll!: boolean;
  @Input('current-units') currentUnits!: UnitInListDto[] | null;
  @Output() selectionChanged = new EventEmitter<number[]>();
}

@Component({ selector: 'studio-lite-table-view', template: '' })
class MockTableViewComponent {
  readonly report = input.required<MetadataReport>();
}

@Component({ selector: 'studio-lite-metadata-diagram', template: '' })
class MockMetadataDiagramComponent {
  readonly unitIds = input.required<number[] | null>();
}

describe('ShowMetadataComponent', () => {
  let fixture: ComponentFixture<ShowMetadataComponent>;
  let component: ShowMetadataComponent;
  let metadataService: {
    loadProfileColumns: jest.Mock;
    createMetadataReport: jest.Mock;
  };
  let params: BehaviorSubject<ParamMap>;
  const currentUnits = signal<UnitInListDto[] | null>(null);

  const child = <T>(type: new () => T): T | undefined => fixture.debugElement.query(By.directive(type))
    ?.componentInstance;
  const create = (query: Record<string, string> = {}) => {
    params.next(convertToParamMap(query));
    fixture = TestBed.createComponent(ShowMetadataComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };
  const openInDialog = (query: Record<string, string> = {}) => {
    TestBed.overrideProvider(MatDialogRef, { useValue: { close: jest.fn() } });
    create(query);
  };

  beforeEach(() => {
    params = new BehaviorSubject(convertToParamMap({}));
    metadataService = {
      loadProfileColumns: jest.fn().mockResolvedValue([]),
      createMetadataReport: jest.fn()
    };
    TestBed.configureTestingModule({
      imports: [ShowMetadataComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MetadataService, useValue: metadataService },
        { provide: MatDialogRef, useValue: null },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: params,
            get snapshot() {
              return { queryParamMap: params.value };
            }
          }
        },
        {
          provide: Router,
          useValue: {
            navigate: (_: string[], { queryParams }: { queryParams: Record<string, string> }) => params
              .next(convertToParamMap(queryParams))
          }
        },
        {
          provide: WorkspaceService,
          useValue: {
            selectedWorkspaceId: 1,
            workspaceSettings: {},
            selectedUnit$: new BehaviorSubject(0),
            currentUnits,
            unitListFailed: signal(false)
          }
        }
      ]
    })
      .overrideComponent(ShowMetadataComponent, {
        remove: { imports: [SelectUnitListComponent, TableViewComponent, MetadataDiagramComponent] },
        add: { imports: [MockSelectUnitListComponent, MockTableViewComponent, MockMetadataDiagramComponent] }
      });
  });

  // The report asks for the selected units only, rather than for all and filtering them (#2288).
  it('should report the metadata of the selected units below the choice, folded away', fakeAsync(() => {
    create();
    const units: UnitMetadataReportDto[] = [{ id: 2, key: 'U2', metadata: {} }];
    metadataService.createMetadataReport.mockReturnValue(of(units));
    component.selectedUnits.set([2]);

    component.show();
    flush();
    fixture.detectChanges();

    expect(metadataService.createMetadataReport.mock.calls).toEqual([[[2]]]);
    expect(component.report()).toEqual({ units, warning: '' });
    expect(component.choiceOpen()).toBe(false);
    expect(fixture.debugElement.query(By.directive(MockTableViewComponent))).not.toBeNull();
  }));

  // The columns of a profile that could not be loaded are missing from the report (#2002).
  it('should name each profile that could not be loaded in the report', fakeAsync(() => {
    create();
    metadataService.loadProfileColumns.mockResolvedValue(['unit-url', 'item-url']);
    metadataService.createMetadataReport.mockReturnValue(of([]));
    jest.spyOn(TestBed.inject(TranslateService), 'instant').mockImplementation(
      (key, values) => `${key}: ${(values as { profileUrl: string }).profileUrl}`
    );

    component.show();
    flush();

    expect(component.report()?.warning)
      .toBe('workspace.profile-not-loaded: unit-url\nworkspace.profile-not-loaded: item-url');
  }));

  // A failed report comes as false, and filtering it threw (#1994).
  it('should show no report when the report cannot be loaded', fakeAsync(() => {
    create();
    metadataService.createMetadataReport.mockReturnValue(of(false));

    component.show();
    flush();

    expect(component.report()).toBeNull();
    expect(component.loading()).toBe(false);
    expect(component.choiceOpen()).toBe(true);
  }));

  it('should ask for no report once the page is left while the profiles load', fakeAsync(() => {
    create();
    component.selectedUnits.set([2]);

    component.show();
    fixture.destroy();
    flush();

    expect(metadataService.createMetadataReport).not.toHaveBeenCalled();
  }));

  // a view of the report page since #2530
  it('should draw the units chosen in the list as a diagram where the address asks for it', () => {
    create({ view: 'diagram' });
    expect(component.choiceOpen()).toBe(false);
    expect(child(MockMetadataDiagramComponent)?.unitIds()).toBeNull();
    expect(child(MockSelectUnitListComponent)?.initiallyAll).toBe(true);

    child(MockSelectUnitListComponent)?.selectionChanged.emit([1, 3]);
    fixture.detectChanges();

    expect(child(MockMetadataDiagramComponent)?.unitIds()).toEqual([1, 3]);
    expect(metadataService.createMetadataReport).not.toHaveBeenCalled();
  });

  it('should show the table again as it was, but not one of other units than those chosen', fakeAsync(() => {
    create();
    metadataService.createMetadataReport.mockReturnValue(of([{ id: 2, key: 'U2', metadata: {} }]));
    component.selectedUnits.set([2]);
    component.show();
    flush();
    fixture.detectChanges();
    const table = child(MockTableViewComponent);

    component.showView('diagram');
    fixture.detectChanges();
    expect(child(MockMetadataDiagramComponent)).toBeDefined();
    component.showView('table');
    fixture.detectChanges();
    expect(child(MockTableViewComponent)).toBe(table);
    expect(component.choiceOpen()).toBe(false);

    component.showView('diagram');
    fixture.detectChanges();
    component.selectedUnits.set([2, 3]);
    component.showView('table');
    fixture.detectChanges();
    expect(child(MockTableViewComponent)).toBeUndefined();
    expect(component.choiceOpen()).toBe(true);
  }));

  it('should show the table anew without a unit deleted, and keep it when one is imported', fakeAsync(() => {
    const listed = (...ids: number[]) => ids.map(id => ({ id, key: `U${id}` } as UnitInListDto));
    currentUnits.set(listed(1, 2));
    create();
    metadataService.createMetadataReport.mockReturnValue(of([{ id: 1, key: 'U1' }, { id: 2, key: 'U2' }]));
    component.selectedUnits.set([1, 2]);
    component.show();
    flush();
    fixture.detectChanges();
    const table = child(MockTableViewComponent);

    currentUnits.set(listed(1, 2, 3));
    fixture.detectChanges();
    expect(child(MockTableViewComponent)).toBe(table);

    currentUnits.set(listed(1, 3));
    fixture.detectChanges();
    expect(child(MockTableViewComponent)).not.toBe(table);
    expect(component.report()?.units.map(unit => unit.id)).toEqual([1]);
  }));

  // Folded, the choice left the page empty
  it('should open the choice when the address leads back to a table that is not there', () => {
    create({ view: 'diagram' });

    params.next(convertToParamMap({}));
    fixture.detectChanges();

    expect(component.choiceOpen()).toBe(true);
  });

  it('should show no table that comes after its units were left for the diagram', fakeAsync(() => {
    const late = new Subject<UnitMetadataReportDto[]>();
    metadataService.createMetadataReport.mockReturnValue(late);
    create();
    component.selectedUnits.set([1, 2]);
    component.show();
    flush();

    component.showView('diagram');
    fixture.detectChanges();
    component.selectedUnits.set([1]);
    component.showView('table');
    fixture.detectChanges();
    late.next([{ id: 1, key: 'U1', metadata: {} }, { id: 2, key: 'U2', metadata: {} }]);

    expect(component.report()).toBeNull();
    expect(component.loading()).toBe(false);
    expect(component.choiceOpen()).toBe(true);
  }));

  it('should hand the units of the workspace to the list once they are loaded', () => {
    const listed = { id: 1, key: 'U1' } as UnitInListDto;
    currentUnits.set(null);
    create();
    expect(child(MockSelectUnitListComponent)?.currentUnits).toBeNull();

    currentUnits.set([listed]);
    fixture.detectChanges();

    expect(child(MockSelectUnitListComponent)?.currentUnits).toEqual([listed]);
  });

  // the address is that of the page under the dialog
  it('should offer no diagram in the dialog, and leave the choice to the user there', () => {
    openInDialog({ view: 'diagram' });

    expect(child(MockMetadataDiagramComponent)).toBeUndefined();
    expect(fixture.nativeElement.querySelector('[data-cy="metadata-report-view"]')).toBeNull();
    expect(child(MockSelectUnitListComponent)?.initiallyAll).toBe(false);
    expect(component.selectedUnits()).toEqual([]);
    expect(component.choiceOpen()).toBe(true);
  });
});
