import { TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import {
  firstValueFrom, isObservable, Observable, of
} from 'rxjs';
import { canLeaveDialogsAndUnit, leaveDialogs } from './leave-dialog.guard';
import { UnitRoutingCanDeactivateGuard } from './unit-routing.guard';

// Closed by the navigation, the dialogs dropped their changes without a word when the browser went back (#2501)
describe('leaving the dialogs of the workspace', () => {
  // plain objects: a createMock would offer canLeave for any component, and every dialog would look leavable
  const dialogRef = (componentInstance: unknown) => ({
    componentInstance,
    close: jest.fn()
  }) as unknown as MatDialogRef<unknown> & { close: jest.Mock };
  const leavable = (mayLeave: boolean) => dialogRef({ canLeave: jest.fn(() => Promise.resolve(mayLeave)) });
  const dialogWith = (...openDialogs: MatDialogRef<unknown>[]) => ({ openDialogs }) as unknown as MatDialog;

  describe('leaveDialogs', () => {
    it('lets the navigation through without a dialog', async () => {
      await expect(leaveDialogs(dialogWith())).resolves.toBe(true);
    });

    it('closes the dialogs that may be left', async () => {
      const groups = leavable(true);

      await expect(leaveDialogs(dialogWith(groups))).resolves.toBe(true);
      expect(groups.close).toHaveBeenCalled();
    });

    it('stops the navigation and keeps the dialog when the user keeps the changes', async () => {
      const groups = leavable(false);

      await expect(leaveDialogs(dialogWith(groups))).resolves.toBe(false);
      expect(groups.close).not.toHaveBeenCalled();
    });

    it('leaves dialogs without changes of their own to Material', async () => {
      const other = dialogRef({});

      await expect(leaveDialogs(dialogWith(other))).resolves.toBe(true);
      expect(other.close).not.toHaveBeenCalled();
    });
  });

  describe('canLeaveDialogsAndUnit', () => {
    const run = (unitAnswer: boolean, ...openDialogs: MatDialogRef<unknown>[]) => {
      const unitGuard = { canDeactivate: jest.fn(() => of(unitAnswer)) };
      TestBed.configureTestingModule({
        providers: [
          { provide: MatDialog, useValue: dialogWith(...openDialogs) },
          { provide: UnitRoutingCanDeactivateGuard, useValue: unitGuard }
        ]
      });
      const answer = TestBed.runInInjectionContext(() => canLeaveDialogsAndUnit(
        {}, {} as ActivatedRouteSnapshot, {} as RouterStateSnapshot, {} as RouterStateSnapshot
      ));
      return {
        unitGuard,
        answer: firstValueFrom(isObservable(answer) ? answer : of(answer) as Observable<unknown>)
      };
    };

    it('asks the unit once the dialogs may be left', async () => {
      const { unitGuard, answer } = run(false, leavable(true));

      await expect(answer).resolves.toBe(false);
      expect(unitGuard.canDeactivate).toHaveBeenCalled();
    });

    // guards of one route run at the same time: as two guards, both asked at once
    it('does not ask the unit while a dialog keeps its changes', async () => {
      const { unitGuard, answer } = run(true, leavable(false));

      await expect(answer).resolves.toBe(false);
      expect(unitGuard.canDeactivate).not.toHaveBeenCalled();
    });
  });
});
