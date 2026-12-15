import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  TranslateFakeLoader,
  TranslateLoader,
  TranslateModule,
  TranslateService
} from '@ngx-translate/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { Observable, of } from 'rxjs';
import { DeleteReviewButtonComponent } from './delete-review-button.component';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { AppService } from '../../../../services/app.service';

describe('DeleteReviewButtonComponent', () => {
  let component: DeleteReviewButtonComponent;
  let fixture: ComponentFixture<DeleteReviewButtonComponent>;

  let dialog: { open: jest.Mock<{ afterClosed: () => Observable<boolean | undefined> }> };
  let backendService: {
    deleteReview: jest.Mock<Observable<boolean>, [number, number]>;
  };
  let snackBar: { open: jest.Mock<void, [string, string, { duration: number }]> };
  let translateService: TranslateService;
  let appService: { dataLoading: boolean };

  beforeEach(async () => {
    dialog = { open: jest.fn(() => ({ afterClosed: () => of(true) })) };
    backendService = {
      deleteReview: jest.fn<Observable<boolean>, [number, number]>(() => of(true))
    };
    snackBar = { open: jest.fn() };
    appService = { dataLoading: false };

    await TestBed.configureTestingModule({
      imports: [
        DeleteReviewButtonComponent,
        TranslateModule.forRoot({
          loader: { provide: TranslateLoader, useClass: TranslateFakeLoader }
        })
      ],
      providers: [
        { provide: MatDialog, useValue: dialog },
        { provide: WorkspaceBackendService, useValue: backendService },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: AppService, useValue: appService }
      ]
    }).compileComponents();

    translateService = TestBed.inject(TranslateService);
    jest.spyOn(translateService, 'instant').mockImplementation((key: string | string[]) => (
      Array.isArray(key) ? key.join(',') : key
    ));

    fixture = TestBed.createComponent(DeleteReviewButtonComponent);
    component = fixture.componentInstance;
    component.workspaceId = 7;
    component.selectedReviewId = 3;
    fixture.detectChanges();
  });

  // greyed out, the button keeps its tooltip and still takes clicks (disabledInteractive)
  it('asks nothing while no review is selected', () => {
    component.selectedReviewId = 0;
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();

    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('deletes a review after confirmation', () => {
    const deletedSpy = jest.fn();
    component.deleted.subscribe(deletedSpy);

    component.deleteReview();

    expect(dialog.open).toHaveBeenCalled();
    expect(backendService.deleteReview).toHaveBeenCalledWith(7, 3);
    expect(deletedSpy).toHaveBeenCalled();
    expect(appService.dataLoading).toBe(false);
  });

  // Esc, a click beside the dialog and navigation close it with undefined (#1844)
  it.each([false, undefined])('keeps the review when the dialog closes with %s', result => {
    dialog.open.mockReturnValueOnce({ afterClosed: () => of(result) });

    component.deleteReview();

    expect(backendService.deleteReview).not.toHaveBeenCalled();
  });

  it('shows an error snackbar when deletion fails', () => {
    backendService.deleteReview.mockReturnValueOnce(of(false));

    component.deleteReview();

    expect(snackBar.open).toHaveBeenCalledWith(
      'workspace.review-not-deleted',
      'workspace.error',
      { duration: 3000 }
    );
    // the review stays selected in the list, so the button stays usable: it was disabled until another was chosen
    expect(component.selectedReviewId).toBe(3);
  });
});
