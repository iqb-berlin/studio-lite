// eslint-disable-next-line max-classes-per-file
import {
  ComponentFixture, fakeAsync, flush, TestBed
} from '@angular/core/testing';
import {
  Component, EventEmitter, input, Input, Output
} from '@angular/core';
import { By } from '@angular/platform-browser';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of } from 'rxjs';
import { UnitMetadataReportDto } from '@studio-lite-lib/api-dto';
import { ShowMetadataComponent } from './show-metadata.component';
import { WorkspaceService } from '../../services/workspace.service';
import { MetadataService } from '../../../metadata/services/metadata.service';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import {
  MetadataReport, TableViewComponent
} from '../../../metadata/components/table-view/table-view.component';

@Component({ selector: 'studio-lite-select-unit-list', template: '' })
class MockSelectUnitListComponent {
  @Input() workspace!: number;
  @Input() selectedUnitId!: number;
  @Output() selectionChanged = new EventEmitter<number[]>();
}

@Component({ selector: 'studio-lite-table-view', template: '' })
class MockTableViewComponent {
  readonly report = input.required<MetadataReport>();
}

describe('ShowMetadataComponent', () => {
  let fixture: ComponentFixture<ShowMetadataComponent>;
  let component: ShowMetadataComponent;
  let metadataService: {
    loadProfileColumns: jest.Mock;
    createMetadataReport: jest.Mock;
  };

  beforeEach(() => {
    metadataService = {
      loadProfileColumns: jest.fn().mockResolvedValue([]),
      createMetadataReport: jest.fn()
    };
    TestBed.configureTestingModule({
      imports: [ShowMetadataComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MetadataService, useValue: metadataService },
        {
          provide: WorkspaceService,
          useValue: { selectedWorkspaceId: 1, workspaceSettings: {}, selectedUnit$: new BehaviorSubject(0) }
        }
      ]
    })
      .overrideComponent(ShowMetadataComponent, {
        remove: { imports: [SelectUnitListComponent, TableViewComponent] },
        add: { imports: [MockSelectUnitListComponent, MockTableViewComponent] }
      });
    fixture = TestBed.createComponent(ShowMetadataComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // The report asks for the selected units only, rather than for all and filtering them (#2288).
  it('should report the metadata of the selected units below the choice, folded away', fakeAsync(() => {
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
    metadataService.loadProfileColumns.mockResolvedValue(['unit-url', 'item-url']);
    metadataService.createMetadataReport.mockReturnValue(of([]));
    jest.spyOn(TestBed.inject(TranslateService), 'instant').mockImplementation(
      (key, params) => `${key}: ${(params as { profileUrl: string }).profileUrl}`
    );

    component.show();
    flush();

    expect(component.report()?.warning)
      .toBe('workspace.profile-not-loaded: unit-url\nworkspace.profile-not-loaded: item-url');
  }));

  // A failed report comes as false, and filtering it threw (#1994).
  it('should show no report when the report cannot be loaded', fakeAsync(() => {
    metadataService.createMetadataReport.mockReturnValue(of(false));

    component.show();
    flush();

    expect(component.report()).toBeNull();
    expect(component.loading()).toBe(false);
    expect(component.choiceOpen()).toBe(true);
  }));

  it('should ask for no report once the page is left while the profiles load', fakeAsync(() => {
    component.selectedUnits.set([2]);

    component.show();
    fixture.destroy();
    flush();

    expect(metadataService.createMetadataReport).not.toHaveBeenCalled();
  }));
});
