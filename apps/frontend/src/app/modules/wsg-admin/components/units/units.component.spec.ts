import {
  ComponentFixture, TestBed, fakeAsync, tick
} from '@angular/core/testing';
import {
  Component, Input, Output, EventEmitter
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { UnitInViewDto } from '@studio-lite-lib/api-dto';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { AppService } from '../../../../services/app.service';
import { I18nService } from '../../../../services/i18n.service';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { BackendService } from '../../services/backend.service';
import { WsgAdminService } from '../../services/wsg-admin.service';
import { UnitsComponent } from './units.component';

@Component({ selector: 'studio-lite-search-filter', template: '', standalone: true })
class MockSearchFilterComponent {
  @Input() title!: string;
  @Output() query = new EventEmitter<string>();
}

describe('UnitsComponent', () => {
  let component: UnitsComponent;
  let fixture: ComponentFixture<UnitsComponent>;
  let mockBackendService: {
    getAllUnitsForGroup: jest.Mock;
    deleteWorkspaceUnit: jest.Mock;
  };
  let mockWsgAdminService: {
    selectedWorkspaceGroupId: BehaviorSubject<number>;
  };
  let mockI18nService: unknown;
  let mockSnackBar: {
    open: jest.Mock;
  };
  let mockDialog: {
    open: jest.Mock;
  };
  let mockAppService: {
    dataLoading: boolean;
  };

  beforeEach(async () => {
    mockBackendService = {
      getAllUnitsForGroup: jest.fn().mockReturnValue(of([])),
      deleteWorkspaceUnit: jest.fn().mockReturnValue(of(true))
    };
    mockWsgAdminService = {
      selectedWorkspaceGroupId: new BehaviorSubject<number>(1)
    };
    mockI18nService = {};
    mockSnackBar = {
      open: jest.fn()
    };
    mockDialog = {
      open: jest.fn().mockReturnValue({
        afterClosed: () => of(false)
      })
    };
    mockAppService = {
      dataLoading: false
    };

    await TestBed.configureTestingModule({
      imports: [
        UnitsComponent,
        TranslateModule.forRoot()
      ],
      providers: [
        provideRouter([]),
        { provide: BackendService, useValue: mockBackendService },
        { provide: WsgAdminService, useValue: mockWsgAdminService },
        { provide: I18nService, useValue: mockI18nService },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: MatDialog, useValue: mockDialog },
        { provide: AppService, useValue: mockAppService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { params: {} } }
        }
      ]
    })
      .overrideComponent(UnitsComponent, {
        remove: { imports: [SearchFilterComponent] },
        add: { imports: [MockSearchFilterComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(UnitsComponent);
    component = fixture.componentInstance;
  });

  it('should update units', () => {
    const units = [{ id: 1, key: 'u1', name: 'unit1' }] as UnitInViewDto[];
    mockBackendService.getAllUnitsForGroup.mockReturnValue(of(units));

    const updateUnits = (component as unknown as { updateUnits: () => void }).updateUnits;
    updateUnits.call(component);

    expect(mockBackendService.getAllUnitsForGroup).toHaveBeenCalledWith(1);
    expect(component.dataSource.data).toEqual(units);
  });

  // as in the admin's list, and a dash for a unit without a definition (#2309)
  it('should show the size of each definition', () => {
    component.dataSource.data = [
      {
        id: 1, key: 'M1', workspaceId: 2, definitionSize: 1258291
      },
      {
        id: 2, key: 'M2', workspaceId: 2, definitionSize: null
      }
    ];
    fixture.detectChanges();

    const cells: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('td.cdk-column-definitionSize'));
    expect(cells.map(cell => cell.textContent?.trim())).toEqual(['1.2 MB', '-']);
  });

  // Switching to another tab cancelled the list, whose answer alone took the spinner down (#2105)
  it('should take the spinner down when the page is left while the list loads', fakeAsync(() => {
    mockBackendService.getAllUnitsForGroup.mockReturnValue(new Subject<UnitInViewDto[]>());
    component.ngOnInit();
    tick();
    expect(mockAppService.dataLoading).toBe(true);

    fixture.destroy();

    expect(mockAppService.dataLoading).toBe(false);
  }));

  it('should delete unit', () => {
    fixture.detectChanges();
    const unit = { id: 1, key: 'u1', workspaceId: 10 } as UnitInViewDto;

    mockDialog.open.mockReturnValue({
      afterClosed: () => of(true)
    });

    component.openDeleteDialog(unit);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockBackendService.deleteWorkspaceUnit).toHaveBeenCalledWith(10, 1);
    expect(mockSnackBar.open).toHaveBeenCalledWith('wsg-admin.unit-deleted', '', expect.anything());
  });

  // Esc, a click beside the dialog and navigation close it with undefined (#1844)
  it.each([false, undefined])('should not delete a unit when its confirmation closes with %s', result => {
    mockDialog.open.mockReturnValue({ afterClosed: () => of(result) });

    component.openDeleteDialog({ id: 1, key: 'u1', workspaceId: 10 });

    expect(mockBackendService.deleteWorkspaceUnit).not.toHaveBeenCalled();
  });

  it('should say when a unit could not be deleted and keep the list', () => {
    mockDialog.open.mockReturnValue({ afterClosed: () => of(true) });
    mockBackendService.deleteWorkspaceUnit.mockReturnValue(of(false));

    component.openDeleteDialog({ id: 1, key: 'u1', workspaceId: 10 });

    expect(mockSnackBar.open).toHaveBeenCalledWith('wsg-admin.unit-not-deleted', 'error', { duration: 3000 });
    expect(mockBackendService.getAllUnitsForGroup).not.toHaveBeenCalled();
  });
});
