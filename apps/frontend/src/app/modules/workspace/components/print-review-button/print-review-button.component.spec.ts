import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';
import { PrintReviewButtonComponent } from './print-review-button.component';

describe('PrintReviewButtonComponent', () => {
  let component: PrintReviewButtonComponent;
  let fixture: ComponentFixture<PrintReviewButtonComponent>;

  const mockDialog = {
    open: jest.fn()
  };

  const mockRouter = {
    createUrlTree: jest.fn(),
    serializeUrl: jest.fn().mockReturnValue('/print?params')
  };

  const windowOpenSpy = jest.spyOn(window, 'open').mockImplementation(() => null);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrintReviewButtonComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MatDialog, useValue: mockDialog },
        { provide: Router, useValue: mockRouter }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PrintReviewButtonComponent);
    component = fixture.componentInstance;
    component.selectedReviewId = 3;
    component.units = [1];
    fixture.detectChanges();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should open dialog and print view on close with result', () => {
    const dialogRef = { afterClosed: () => of([{ key: 'opt1', value: true }]) };
    mockDialog.open.mockReturnValue(dialogRef);

    component.showPrintOptions();

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockRouter.createUrlTree).toHaveBeenCalled();
    expect(windowOpenSpy).toHaveBeenCalledWith('#/print?params', '_blank');
  });

  it('should not open print view if dialog cancelled', () => {
    const dialogRef = { afterClosed: () => of(null) };
    mockDialog.open.mockReturnValue(dialogRef);

    component.showPrintOptions();

    expect(mockRouter.createUrlTree).not.toHaveBeenCalled();
    expect(windowOpenSpy).not.toHaveBeenCalled();
  });

  // greyed out, the button keeps its tooltip and still takes clicks (disabledInteractive)
  it('should open nothing for a review without units', () => {
    component.units = [];
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();

    expect(mockDialog.open).not.toHaveBeenCalled();
  });
});
