import { By } from '@angular/platform-browser';
import { CodebookExportComponent } from '@iqb/ngx-coding-components/codebook-export';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import {
  BehaviorSubject, of, Subject, throwError
} from 'rxjs';
import { saveAs } from 'file-saver-es';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { ExportCodingBookComponent } from './export-coding-book.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitStoresService } from '../../services/unit-stores.service';
import { AppService } from '../../../../services/app.service';
import { I18nService } from '../../../../services/i18n.service';

jest.mock('file-saver-es', () => ({ saveAs: jest.fn() }));

describe('Studio shared codebook wrapper', () => {
  const backend = { getUnitList: jest.fn(), getMissingsProfiles: jest.fn(), getCodingBook: jest.fn() };
  const currentUnits = signal<UnitInListDto[] | null>(null);
  const workspace = {
    selectedWorkspaceId: 1,
    selectedWorkspaceName: 'Studio',
    selectedUnit$: new BehaviorSubject(7),
    currentUnits,
    unitListFailed: signal(false)
  };
  const stores = { changed: signal(false) };
  const app = { dataLoading: false };
  const dialog = { close: jest.fn() };
  beforeEach(async () => {
    jest.clearAllMocks(); currentUnits.set(null); stores.changed.set(false); app.dataLoading = false;
    backend.getUnitList.mockReturnValue(of([{ id: 7, key: 'U', name: 'Aufgabe' }]));
    backend.getMissingsProfiles.mockReturnValue(of([{ id: 8, label: 'Profil' }]));
    await TestBed.configureTestingModule({
      imports: [ExportCodingBookComponent, TranslateModule.forRoot()],
      providers: [provideNoopAnimations(), { provide: WorkspaceBackendService, useValue: backend },
        { provide: WorkspaceService, useValue: workspace }, { provide: UnitStoresService, useValue: stores },
        { provide: AppService, useValue: app },
        { provide: I18nService, useValue: { fullLocale: 'en-US', fileDateFormat: 'yyyy-MM-dd' } },
        { provide: MatDialogRef, useValue: dialog }]
    }).compileComponents();
  });

  it('renders the shared Studio form and preselects the active unit', () => {
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();
    expect(fixture.componentInstance.unitList).toEqual([7]);
    expect(fixture.nativeElement.querySelector('ngx-codebook-export')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Aufgabe');
    fixture.destroy();
  });

  it('numbers the missings profiles without an id by their position', () => {
    backend.getMissingsProfiles.mockReturnValue(of([{ label: 'Ohne' }, { id: 8, label: 'Profil' }]));
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();
    expect(fixture.componentInstance.missingsProfiles).toEqual([{ id: 1, label: 'Ohne' }, { id: 8, label: 'Profil' }]);
    fixture.destroy();
  });

  it('uses only the direct endpoint, downloads once and resets loading', () => {
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();
    const c = fixture.componentInstance;
    backend.getCodingBook.mockReturnValue(of(new Blob(['document'])));
    c.exportCodingBook({
      selectedUnits: [7], missingsProfileId: 8, contentOptions: { ...c.contentOptions, missingsProfile: 'Profil' }
    });
    expect(backend.getCodingBook).toHaveBeenCalledWith(
      1,
      'Profil',
      expect.objectContaining({ missingsProfile: 'Profil' }),
      [7]
    );
    expect(saveAs).toHaveBeenCalledTimes(1); expect(app.dataLoading).toBe(false);
    expect(dialog.close).toHaveBeenCalledWith({ selectedUnits: [7] }); fixture.destroy();
  });

  it('forwards the shared training selection through the rendered Studio form', () => {
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();
    const shared = fixture.debugElement.query(By.directive(CodebookExportComponent))
      .componentInstance as CodebookExportComponent;
    shared.contentOptions.trainingRequirement = 'required';
    backend.getCodingBook.mockReturnValue(of(new Blob(['document'])));
    shared.exportCodingBook();
    expect(backend.getCodingBook).toHaveBeenCalledWith(
      1,
      '',
      expect.objectContaining({ trainingRequirement: 'required' }),
      [7]
    );
    expect(shared.columns).toContain('group');
    fixture.destroy();
  });

  it('retains the dialog and clears loading after failure or a null result', () => {
    const fixture = TestBed.createComponent(ExportCodingBookComponent); const c = fixture.componentInstance;
    [throwError(() => new Error('HTTP')), of(null)].forEach(response => {
      backend.getCodingBook.mockReturnValue(response);
      c.exportCodingBook({ selectedUnits: [7], missingsProfileId: 0, contentOptions: c.contentOptions });
      expect(c.error).toBe(true); expect(c.exporting).toBe(false); expect(app.dataLoading).toBe(false);
    });
    expect(dialog.close).not.toHaveBeenCalled(); fixture.destroy();
  });

  it('blocks unsaved changes and repeated exports', () => {
    const fixture = TestBed.createComponent(ExportCodingBookComponent); const c = fixture.componentInstance;
    const config = { selectedUnits: [7], missingsProfileId: 0, contentOptions: c.contentOptions };
    stores.changed.set(true); c.exportCodingBook(config);
    expect(backend.getCodingBook).not.toHaveBeenCalled(); stores.changed.set(false);
    backend.getCodingBook.mockReturnValue(new Subject()); c.exportCodingBook(config); c.exportCodingBook(config);
    expect(backend.getCodingBook).toHaveBeenCalledTimes(1); fixture.destroy(); expect(app.dataLoading).toBe(false);
  });

  it('updates the shared form when unsaved store changes appear and are saved while the dialog is open', () => {
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();
    const shared = fixture.debugElement.query(By.directive(CodebookExportComponent))
      .componentInstance as CodebookExportComponent;
    expect(shared.workspaceChanges).toBe(false);
    stores.changed.set(true); fixture.detectChanges();
    expect(shared.workspaceChanges).toBe(true);
    shared.exportCodingBook();
    expect(backend.getCodingBook).not.toHaveBeenCalled();
    stores.changed.set(false); fixture.detectChanges();
    expect(shared.workspaceChanges).toBe(false);
    backend.getCodingBook.mockReturnValue(of(new Blob(['document'])));
    shared.exportCodingBook();
    expect(backend.getCodingBook).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('takes over units imported and deleted while it is open, and keeps the others chosen', () => {
    const listed = (id: number) => ({ id, key: `U${id}`, name: '' } as UnitInListDto);
    currentUnits.set([listed(7), listed(8)]);
    backend.getUnitList.mockReturnValue(of([listed(7), listed(8)]));
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();
    const shared = fixture.debugElement.query(By.directive(CodebookExportComponent))
      .componentInstance as CodebookExportComponent;
    shared.toggleAll(); fixture.detectChanges();

    currentUnits.set([listed(8), listed(9)]); fixture.detectChanges();

    expect(shared.availableUnits.map(unit => unit.key)).toEqual(['U8', 'U9']);
    expect(shared.selection).toEqual([8]);
    expect(fixture.componentInstance.unitList).toEqual([8]);
    fixture.destroy();
  });

  it('shows the units that came anew while those asked for were on their way', () => {
    const answer = new Subject<UnitInListDto[]>();
    const listed = [{ id: 7, key: 'U7' } as UnitInListDto];
    currentUnits.set(listed);
    backend.getUnitList.mockReturnValue(answer);
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();

    currentUnits.set([...listed, { id: 9, key: 'U9' } as UnitInListDto]); fixture.detectChanges();
    answer.next(listed); answer.complete();

    expect(fixture.componentInstance.units.map(unit => unit.key)).toEqual(['U7', 'U9']);
    fixture.destroy();
  });

  // a page of the reports has no dialog to close
  it('leads to the overview of the workspace when cancelled on the page', () => {
    TestBed.overrideProvider(MatDialogRef, { useValue: null });
    const navigate = jest.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ExportCodingBookComponent); fixture.detectChanges();

    fixture.componentInstance.close();

    expect(navigate).toHaveBeenCalledWith(['/a/1/overview']);
    fixture.destroy();
  });
});
