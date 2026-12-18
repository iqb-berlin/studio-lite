// eslint-disable-next-line max-classes-per-file
import {
  ComponentFixture, fakeAsync, flushMicrotasks, TestBed
} from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { NEVER, of } from 'rxjs';
import { saveAs } from 'file-saver-es';
import {
  Component, Input, Output, EventEmitter, signal, WritableSignal
} from '@angular/core';
import { WorkspaceReportDto } from '@studio-lite-lib/api-dto';
import { WorkspacesComponent } from './workspaces.component';
import { BackendService } from '../../services/backend.service';
import { AppService } from '../../../../services/app.service';
import { environment } from '../../../../../environments/environment';
import { SearchFilterComponent } from '../../../../components/search-filter/search-filter.component';
import { WorkspacesMenuComponent } from '../workspaces-menu/workspaces-menu.component';
import { I18nService } from '../../../../services/i18n.service';
import { buildWorkspaceReportFile } from '../../../../utils/workspace-report.utils';
import { ModuleService } from '../../../../services/module.service';

jest.mock('file-saver-es', () => ({ saveAs: jest.fn() }));
jest.mock('../../../../utils/workspace-report.utils', () => ({ buildWorkspaceReportFile: jest.fn() }));

describe('WorkspacesComponent', () => {
  let component: WorkspacesComponent;
  let fixture: ComponentFixture<WorkspacesComponent>;
  let mockBackendService: Partial<BackendService>;
  let mockAppService: Partial<AppService>;
  let mockModuleService: {
    listLoaded: WritableSignal<boolean>;
    listVersion: WritableSignal<number>;
    loadList: jest.Mock;
    editors: object;
    players: object;
    schemers: object;
  };

  @Component({ selector: 'studio-lite-search-filter', template: '', standalone: true })
  class MockSearchFilterComponent {
    @Input() title!: string;
  }

  @Component({ selector: 'studio-lite-workspaces-menu', template: '', standalone: true })
  class MockWorkspacesMenuComponent {
    @Output() downloadWorkspacesReport = new EventEmitter();
  }

  beforeEach(async () => {
    mockBackendService = {
      getAllWorkspaces: jest.fn().mockReturnValue(of([{ id: 1, name: 'ws1', groupId: 1 }])),
      getWorkspaceReport: jest.fn().mockReturnValue(of([]))
    };

    mockAppService = {
      dataLoading: false
    };

    mockModuleService = {
      listLoaded: signal(false),
      listVersion: signal(0),
      editors: {},
      players: {},
      schemers: {},
      loadList: jest.fn(() => {
        mockModuleService.listLoaded.set(true);
        return Promise.resolve();
      })
    };

    await TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        WorkspacesComponent,
        MockSearchFilterComponent,
        MockWorkspacesMenuComponent
      ],
      providers: [
        provideHttpClient(),
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        },
        { provide: BackendService, useValue: mockBackendService },
        { provide: AppService, useValue: mockAppService },
        { provide: ModuleService, useValue: mockModuleService },
        {
          provide: I18nService,
          useValue: { fullLocale: 'en-US', fileDateFormat: 'yyyy-MM-dd', dateFormat: 'dd.MM.yyyy' }
        }
      ]
    })
      .overrideComponent(WorkspacesComponent, {
        remove: { imports: [SearchFilterComponent, WorkspacesMenuComponent] },
        add: { imports: [MockSearchFilterComponent, MockWorkspacesMenuComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(WorkspacesComponent);
    component = fixture.componentInstance;
  });

  it('should count the workspaces on init, for the line above the panel', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(mockBackendService.getAllWorkspaces).toHaveBeenCalled();
    expect(component.workspaceCount()).toBe(1);
  });

  // The API sends the figures, and the file is built here, in the language of the interface (#2181)
  it('should save the report over every workspace as a file built from the figures', fakeAsync(() => {
    jest.mocked(saveAs).mockClear();
    const report = [{ workspaceId: 10 }] as WorkspaceReportDto[];
    const file = new Blob(['xlsx']);
    (mockBackendService.getWorkspaceReport as jest.Mock).mockReturnValue(of(report));
    jest.mocked(buildWorkspaceReportFile).mockResolvedValue(file);

    component.xlsxDownloadWorkspaceReport();
    flushMicrotasks();

    expect(buildWorkspaceReportFile).toHaveBeenCalledWith(report, expect.any(Function), 'dd.MM.yyyy');
    expect(saveAs).toHaveBeenCalledWith(
      file,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2} wsg-admin\.report-workspaces\.xlsx$/)
    );
    expect(mockAppService.dataLoading).toBe(false);
  }));

  // A failed report never reached the component, and the spinner stayed (#2106)
  it('should save no file and take the spinner down when the report could not be loaded', () => {
    jest.mocked(saveAs).mockClear();
    (mockBackendService.getWorkspaceReport as jest.Mock).mockReturnValue(of(null));

    component.xlsxDownloadWorkspaceReport();

    expect(saveAs).not.toHaveBeenCalled();
    expect(mockAppService.dataLoading).toBe(false);
  });

  // takeUntil ends the request without an answer, and the spinner stayed on the next page
  it('should take the spinner down when the page is left before the report arrives', () => {
    jest.mocked(saveAs).mockClear();
    (mockBackendService.getWorkspaceReport as jest.Mock).mockReturnValue(NEVER);

    component.xlsxDownloadWorkspaceReport();
    component.ngOnDestroy();

    expect(saveAs).not.toHaveBeenCalled();
    expect(mockAppService.dataLoading).toBe(false);
  });

  it('should save no file and take the spinner down when the file could not be built', fakeAsync(() => {
    jest.mocked(saveAs).mockClear();
    (mockBackendService.getWorkspaceReport as jest.Mock).mockReturnValue(of([]));
    jest.mocked(buildWorkspaceReportFile).mockRejectedValue(new Error('chunk not loaded'));

    component.xlsxDownloadWorkspaceReport();
    flushMicrotasks();

    expect(saveAs).not.toHaveBeenCalled();
    expect(mockAppService.dataLoading).toBe(false);
  }));

  // The page costs no more than the list of workspaces: the modules are counted only when asked for
  it('should ask for the report and the installed modules only when the module panel is opened', () => {
    fixture.detectChanges();

    expect(mockBackendService.getWorkspaceReport).not.toHaveBeenCalled();
    expect(mockModuleService.loadList).not.toHaveBeenCalled();
    expect(component.modulesState()).toBe('closed');
  });

  it('should count the modules once when the panel is opened, and keep them while the page is open', fakeAsync(() => {
    const report = [{ workspaceId: 10 }] as WorkspaceReportDto[];
    (mockBackendService.getWorkspaceReport as jest.Mock).mockReturnValue(of(report));

    component.loadModules();
    flushMicrotasks();
    component.loadModules();
    flushMicrotasks();

    expect(mockBackendService.getWorkspaceReport).toHaveBeenCalledTimes(1);
    expect(mockModuleService.loadList).toHaveBeenCalledTimes(1);
    expect(component.modulesState()).toBe('loaded');
    expect(component.modulesReport()).toBe(report);
  }));

  it('should not load the installed modules again when they are loaded already', fakeAsync(() => {
    mockModuleService.listLoaded.set(true);

    component.loadModules();
    flushMicrotasks();

    expect(mockModuleService.loadList).not.toHaveBeenCalled();
    expect(component.modulesState()).toBe('loaded');
  }));

  it('should say the modules could not be counted, and ask again when the panel is opened again', fakeAsync(() => {
    (mockBackendService.getWorkspaceReport as jest.Mock).mockReturnValueOnce(of(null));

    component.loadModules();
    flushMicrotasks();
    expect(component.modulesState()).toBe('failed');

    component.loadModules();
    flushMicrotasks();
    expect(mockBackendService.getWorkspaceReport).toHaveBeenCalledTimes(2);
    expect(component.modulesState()).toBe('loaded');
  }));

  // the list of installed modules failed: without it no version could be told older or missing
  it('should say the modules could not be counted when the installed modules could not be loaded', fakeAsync(() => {
    mockModuleService.loadList.mockReturnValue(Promise.resolve());

    component.loadModules();
    flushMicrotasks();

    expect(component.modulesState()).toBe('failed');
  }));

  it('should hand the search filter to the panel, trimmed', () => {
    component.setFilter('  Alpha ');

    expect(component.filter()).toBe('Alpha');
  });
});
