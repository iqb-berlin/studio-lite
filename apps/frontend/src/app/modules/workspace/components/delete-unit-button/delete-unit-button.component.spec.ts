import {
  ComponentFixture, TestBed, fakeAsync, flushMicrotasks
} from '@angular/core/testing';
import {
  TranslateFakeLoader,
  TranslateLoader,
  TranslateModule,
  TranslateService
} from '@ngx-translate/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { RequestReportDto } from '@studio-lite-lib/api-dto';
import { DeleteUnitButtonComponent } from './delete-unit-button.component';
import { RequestMessageComponent } from '../../../../components/request-message/request-message.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { AppService } from '../../../../services/app.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UNIT_ROUTE_PATH } from '../../services/routing-helper.service';

describe('DeleteUnitButtonComponent', () => {
  let component: DeleteUnitButtonComponent;
  let fixture: ComponentFixture<DeleteUnitButtonComponent>;

  let backendService: {
    deleteUnits: jest.Mock<Observable<boolean | RequestReportDto>, [number, number[]]>;
  };
  let snackBar: { open: jest.Mock<void, [string, string, { duration: number }]> };
  let translateService: TranslateService;
  let appService: { dataLoading: boolean };
  let workspaceService: { selectedWorkspaceId: number };
  let router: Router;
  let route: ActivatedRoute;
  let dialog: {
    open: jest.Mock<{
      afterClosed: () => Observable<boolean | undefined>;
      componentInstance?: { selectedUnitIds: number[] };
    }>;
  };

  beforeEach(async () => {
    dialog = { open: jest.fn(() => ({ afterClosed: () => of(true) })) };
    backendService = {
      deleteUnits: jest.fn<Observable<boolean | RequestReportDto>, [number, number[]]>(
        () => of({ source: 'unit-delete', messages: [] })
      )
    };
    snackBar = { open: jest.fn() };
    appService = { dataLoading: false };
    workspaceService = { selectedWorkspaceId: 3 };
    router = { navigate: jest.fn(), routerState: { snapshot: { url: '' } } } as unknown as Router;
    // a unit open, which the dialogs leave first
    route = {
      parent: {}, root: {}, snapshot: { firstChild: { routeConfig: { path: UNIT_ROUTE_PATH }, params: { u: '7' } } }
    } as unknown as ActivatedRoute;

    await TestBed.configureTestingModule({
      imports: [
        DeleteUnitButtonComponent,
        TranslateModule.forRoot({
          loader: { provide: TranslateLoader, useClass: TranslateFakeLoader }
        })
      ],
      providers: [
        { provide: MatDialog, useValue: dialog },
        { provide: WorkspaceBackendService, useValue: backendService },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: AppService, useValue: appService },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: route }
      ]
    }).compileComponents();

    translateService = TestBed.inject(TranslateService);
    jest.spyOn(translateService, 'instant').mockImplementation((key: string | string[]) => (
      Array.isArray(key) ? key.join(',') : key
    ));

    fixture = TestBed.createComponent(DeleteUnitButtonComponent);
    component = fixture.componentInstance;
    component.selectedUnitId = 1;
    component.disabled = false;
    fixture.detectChanges();
  });

  it('deletes selected units when confirmed', fakeAsync(() => {
    const deleteUnitDialogSpy = jest.spyOn(
      component as unknown as { deleteUnitDialog: () => Promise<number[] | boolean> },
      'deleteUnitDialog'
    );
    deleteUnitDialogSpy.mockResolvedValue([4, 5]);
    const updateUnitListSpy = jest.spyOn(component, 'updateUnitList').mockImplementation(() => {});

    component.deleteUnit();
    flushMicrotasks();

    expect(backendService.deleteUnits).toHaveBeenCalledWith(3, [4, 5]);
    expect(snackBar.open).toHaveBeenCalledWith('workspace.unit-deleted', '', { duration: 1000 });
    expect(updateUnitListSpy).toHaveBeenCalled();
  }));

  // #2384: a unit another session is editing stays, and the report says which
  it('names the units left in a report, and shows the list as it is', fakeAsync(() => {
    const report: RequestReportDto = {
      source: 'unit-delete', messages: [{ objectKey: 'K5', messageKey: 'unit-patch.locked' }]
    };
    backendService.deleteUnits.mockReturnValueOnce(of(report));
    jest.spyOn(
      component as unknown as { deleteUnitDialog: () => Promise<number[] | boolean> },
      'deleteUnitDialog'
    ).mockResolvedValue([4, 5]);
    const updateUnitListSpy = jest.spyOn(component, 'updateUnitList').mockImplementation(() => {});

    component.deleteUnit();
    flushMicrotasks();

    expect(dialog.open).toHaveBeenLastCalledWith(RequestMessageComponent, { width: '500px', data: report });
    expect(snackBar.open).not.toHaveBeenCalled();
    expect(updateUnitListSpy).toHaveBeenCalled();
  }));

  it('shows an error snackbar when deletion fails', fakeAsync(() => {
    backendService.deleteUnits.mockReturnValueOnce(of(false));
    const deleteUnitDialogSpy = jest.spyOn(
      component as unknown as { deleteUnitDialog: () => Promise<number[] | boolean> },
      'deleteUnitDialog'
    );
    deleteUnitDialogSpy.mockResolvedValue([6]);

    component.deleteUnit();
    flushMicrotasks();

    expect(snackBar.open).toHaveBeenCalledWith(
      'workspace.unit-not-deleted',
      'workspace.error',
      { duration: 3000 }
    );
    expect(appService.dataLoading).toBe(false);
  }));

  describe('through the dialogs', () => {
    // The dialog results reach the backend call through native async/await, which fakeAsync cannot
    // flush (the specs compile to es2020); a macrotask runs only after every pending promise callback.
    const settle = (): Promise<void> => new Promise(resolve => { setTimeout(resolve); });

    const closeDialogsWith = (
      selection: boolean | undefined, selectedUnitIds: number[], confirmed: boolean | undefined
    ): void => {
      dialog.open
        .mockReturnValueOnce({ afterClosed: () => of(selection), componentInstance: { selectedUnitIds } })
        .mockReturnValueOnce({ afterClosed: () => of(confirmed) });
    };

    beforeEach(() => {
      jest.mocked(router.navigate).mockResolvedValue(true);
      jest.spyOn(component, 'updateUnitList').mockImplementation(() => {});
    });

    it('should delete the units chosen and confirmed after leaving the open unit', async () => {
      closeDialogsWith(true, [4], true);

      component.deleteUnit();
      await settle();

      expect(router.navigate).toHaveBeenCalledWith(['a/3'], { relativeTo: route.root });
      expect(backendService.deleteUnits).toHaveBeenCalledWith(3, [4]);
    });

    it('should offer no units to delete when the open unit cannot be left', async () => {
      jest.mocked(router.navigate).mockResolvedValue(false);

      component.deleteUnit();
      await settle();

      expect(dialog.open).not.toHaveBeenCalled();
    });

    it.each<[string, boolean | undefined, number[], boolean | undefined]>([
      ['the selection is dismissed', undefined, [4], true],
      ['the selection is cancelled', false, [4], true],
      ['no unit is selected', true, [], true],
      ['the deletion is not confirmed', true, [4], undefined]
    ])('should delete nothing when %s', async (_, selection, selectedUnitIds, confirmed) => {
      closeDialogsWith(selection, selectedUnitIds, confirmed);

      component.deleteUnit();
      await settle();

      expect(backendService.deleteUnits).not.toHaveBeenCalled();
    });
  });
});
