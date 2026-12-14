// eslint-disable-next-line max-classes-per-file
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  Component, Directive, forwardRef, Input, signal
} from '@angular/core';
import { By } from '@angular/platform-browser';
import { SelectionModel } from '@angular/cdk/collections';
import { MatIconModule } from '@angular/material/icon';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { provideHttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { IqbFilesUploadInputForDirective, IqbFilesUploadQueueComponent } from '@studio-lite-lib/iqb-components';
import { environment } from '../../../../../environments/environment';
import { VeronaModulesComponent } from './verona-modules.component';
import { AppService } from '../../../../services/app.service';
import { AppConfig } from '../../../../classes/app-config.class';
import { ModuleService } from '../../../../services/module.service';
import { BackendService } from '../../services/backend.service';
import { VeronaModulesTableComponent } from '../verona-modules-table/verona-modules-table.component';
import { WrappedIconComponent } from '../../../../components/wrapped-icon/wrapped-icon.component';
import { VeronaModuleClass } from '../../../../models/verona-module.class';

describe('VeronaModulesComponent', () => {
  let component: VeronaModulesComponent;
  let fixture: ComponentFixture<VeronaModulesComponent>;
  let mockBackendService: Partial<BackendService>;
  let mockAppService: Partial<AppService>;
  let mockModuleService: Partial<ModuleService>;
  let mockDialog: Partial<MatDialog>;
  let mockSnackBar: Partial<MatSnackBar>;

  @Component({ selector: 'iqb-files-upload-queue', template: '', standalone: true })
  class MockIqbFilesUploadQueueComponent {
    @Input() uploadQueue!: unknown;
    @Input() httpUrl: unknown;
    @Input() httpRequestHeaders: unknown;
    @Input() httpRequestParams: unknown;
    @Input() fileAlias: unknown;
    @Input() tokenName: unknown;
    @Input() token: unknown;
    @Input() folderName: unknown;
    @Input() folder: unknown;
  }

  // provided as the table, so that the page's query for its tables finds it
  @Component({
    selector: 'studio-lite-verona-modules-table',
    template: '',
    standalone: true,
    providers: [{
      provide: VeronaModulesTableComponent,
      useExisting: forwardRef(() => MockVeronaModulesTableComponent)
    }]
  })
  class MockVeronaModulesTableComponent {
    @Input() uploadQueue!: unknown;
    @Input() modules: unknown;
    @Input() type: unknown;
    tableSelectionCheckboxes = new SelectionModel<unknown>(true, []);
  }

  const moduleMap = (...keys: string[]): { [key: string]: VeronaModuleClass } => Object
    .fromEntries(keys.map(key => [key, { key } as VeronaModuleClass]));
  const listVersion = signal(0);

  const shownTables = (): MockVeronaModulesTableComponent[] => fixture.debugElement
    .queryAll(By.directive(MockVeronaModulesTableComponent))
    .map(table => table.componentInstance);

  const showType = (type: string): void => {
    fixture.nativeElement.querySelector(`[data-cy="modules-type-${type}"] button`).click();
    fixture.detectChanges();
  };

  @Directive({ selector: 'input[iqbFilesUploadInputFor], div[iqbFilesUploadInputFor]', standalone: true })
  class MockIqbFilesUploadInputForDirective {
    @Input() iqbFilesUploadInputFor!: unknown;
  }

  @Component({ selector: 'studio-lite-wrapped-icon', template: '', standalone: true })
  class MockWrappedIconComponent {
    @Input() icon!: string;
  }

  beforeEach(async () => {
    mockBackendService = {
      deleteVeronaModules: jest.fn().mockReturnValue(of(true))
    };
    mockAppService = {
      dataLoading: false,
      appConfig: {
        setPageTitle: jest.fn()
      } as unknown as AppConfig
    };
    mockModuleService = {
      loadList: jest.fn().mockResolvedValue(undefined),
      players: moduleMap('aspect-player@3.1', 'speedtest-player@3.3', 'stars-player@0.6'),
      editors: moduleMap('aspect-editor@3.1', 'speedtest-editor@3.2'),
      schemers: moduleMap('iqb-schemer@2.9'),
      listVersion: listVersion.asReadonly()
    };
    mockDialog = {
      open: jest.fn().mockReturnValue({
        afterClosed: jest.fn().mockReturnValue(of(true))
      })
    };
    mockSnackBar = {
      open: jest.fn()
    };

    await TestBed.configureTestingModule({
      imports: [
        TranslateModule.forRoot(),
        MatTooltipModule,
        MatSnackBarModule,
        MatIconModule,
        MatDialogModule,
        VeronaModulesComponent,
        MockIqbFilesUploadQueueComponent,
        MockVeronaModulesTableComponent,
        MockIqbFilesUploadInputForDirective,
        MockWrappedIconComponent
      ],
      providers: [
        provideHttpClient(),
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        },
        { provide: AppService, useValue: mockAppService },
        { provide: ModuleService, useValue: mockModuleService },
        { provide: BackendService, useValue: mockBackendService },
        { provide: MatDialog, useValue: mockDialog },
        { provide: MatSnackBar, useValue: mockSnackBar }
      ]
    })
      .overrideComponent(VeronaModulesComponent, {
        remove: {
          imports: [
            IqbFilesUploadQueueComponent,
            VeronaModulesTableComponent,
            IqbFilesUploadInputForDirective,
            WrappedIconComponent
          ]
        },
        add: {
          imports: [
            MockIqbFilesUploadQueueComponent,
            MockVeronaModulesTableComponent,
            MockIqbFilesUploadInputForDirective,
            MockWrappedIconComponent
          ]
        }
      })
      .compileComponents();

    // Inject and mock TranslateService
    const translateService = TestBed.inject(TranslateService);
    jest.spyOn(translateService, 'instant').mockImplementation((key: string | string[]) => key as string);

    fixture = TestBed.createComponent(VeronaModulesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('switch by kind of module (#2497)', () => {
    it('shows the three tables at first, one kind after switching to it and all three again', () => {
      expect(shownTables().map(table => table.type)).toEqual(['PLAYER', 'EDITOR', 'SCHEMER']);

      showType('SCHEMER');
      expect(shownTables().map(table => table.type)).toEqual(['SCHEMER']);

      showType('ALL');
      expect(shownTables().map(table => table.type)).toEqual(['PLAYER', 'EDITOR', 'SCHEMER']);
    });

    it('lets go of what was marked, also in the table that stays in sight', () => {
      const schemerTable = shownTables()[2];
      schemerTable.tableSelectionCheckboxes.select('iqb-schemer@2.9');
      component.selectedModules = [
        { key: 'iqb-schemer@2.9', metadata: { type: 'SCHEMER' } },
        { key: 'aspect-player@3.1', metadata: { type: 'PLAYER' } }
      ] as VeronaModuleClass[];

      showType('SCHEMER');

      expect(shownTables()).toHaveLength(1);
      expect(shownTables()[0]).toBe(schemerTable);
      expect(schemerTable.tableSelectionCheckboxes.selected).toEqual([]);
      expect(component.selectedModules).toEqual([]);
    });

    it('counts the modules of each kind, in the singular for a single one', () => {
      expect(component.countTexts()).toEqual({
        players: { key: 'modules.count-players', params: { count: 3 } },
        editors: { key: 'modules.count-editors', params: { count: 2 } },
        schemers: { key: 'modules.count-schemers-one', params: { count: 1 } }
      });
      expect(fixture.nativeElement.querySelector('[data-cy="modules-count-info"]')).not.toBeNull();
    });

    it('counts again when a reload replaces the lists, and shows no count without modules', () => {
      mockModuleService.players = {};
      mockModuleService.editors = moduleMap('aspect-editor@3.1');
      mockModuleService.schemers = {};
      listVersion.update(version => version + 1);
      fixture.detectChanges();

      expect(component.countTexts().editors).toEqual({ key: 'modules.count-editors-one', params: { count: 1 } });
      expect(fixture.nativeElement.querySelector('[data-cy="modules-count-info"]')).not.toBeNull();

      mockModuleService.editors = {};
      listVersion.update(version => version + 1);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('[data-cy="modules-count-info"]')).toBeNull();
    });
  });

  it('should change selected modules correctly', () => {
    const module1 = { metadata: { type: 'editor' }, key: 'm1' } as VeronaModuleClass;
    const module2 = { metadata: { type: 'player' }, key: 'm2' } as VeronaModuleClass;
    const module3 = { metadata: { type: 'editor' }, key: 'm3' } as VeronaModuleClass;

    component.selectedModules = [module1, module2];

    component.changeSelectedModules({ type: 'editor', selectedModules: [module3] });

    expect(component.selectedModules).toHaveLength(2);
    expect(component.selectedModules).toContain(module2);
    expect(component.selectedModules).toContain(module3);
    expect(component.selectedModules).not.toContain(module1);
  });

  it('should replace selection case-insensitively when metadata uses the legacy lower-case type', () => {
    const legacyEditor = { metadata: { type: 'editor' }, key: 'm1' } as VeronaModuleClass;
    const player = { metadata: { type: 'PLAYER' }, key: 'm2' } as VeronaModuleClass;
    const newEditor = { metadata: { type: 'EDITOR' }, key: 'm3' } as VeronaModuleClass;

    component.selectedModules = [legacyEditor, player];

    component.changeSelectedModules({ type: 'EDITOR', selectedModules: [newEditor] });

    expect(component.selectedModules).toHaveLength(2);
    expect(component.selectedModules).toContain(player);
    expect(component.selectedModules).toContain(newEditor);
    expect(component.selectedModules).not.toContain(legacyEditor);
  });

  it('should delete modules successfully', () => {
    component.selectedModules = [{ key: 'm1' }] as VeronaModuleClass[];

    (mockDialog.open as jest.Mock).mockReturnValue({
      afterClosed: jest.fn().mockReturnValue(of(true))
    });

    component.deleteFiles();

    expect(mockBackendService.deleteVeronaModules).toHaveBeenCalledWith(['m1']);
    expect(mockSnackBar.open).toHaveBeenCalledWith(expect.stringMatching(/modules.deleted/), '', { duration: 1000 });
    expect(mockModuleService.loadList).toHaveBeenCalled();
  });

  it('should handle delete modules failure', () => {
    component.selectedModules = [{ key: 'm1' } as VeronaModuleClass];
    (mockBackendService.deleteVeronaModules as jest.Mock).mockReturnValue(of(false));

    component.deleteFiles();

    expect(mockSnackBar.open).toHaveBeenCalledWith('modules.not-deleted', 'error', { duration: 3000 });
  });

  it('should abort delete if confirmation is rejected', () => {
    component.selectedModules = [{ key: 'm1' } as VeronaModuleClass];
    (mockDialog.open as jest.Mock).mockReturnValue({
      afterClosed: jest.fn().mockReturnValue(of(false))
    });

    component.deleteFiles();

    expect(mockBackendService.deleteVeronaModules).not.toHaveBeenCalled();
  });
});
