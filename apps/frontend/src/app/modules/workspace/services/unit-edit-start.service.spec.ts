import { TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { BehaviorSubject, of } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitEditStartService } from './unit-edit-start.service';
import { UnitLockService } from './unit-lock.service';
import { WorkspaceService } from './workspace.service';
import { UnitLockDialogComponent } from '../components/unit-lock-dialog/unit-lock-dialog.component';

describe('UnitEditStartService', () => {
  let service: UnitEditStartService;
  const holder: UnitLockDto = {
    unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
  };
  let unitLock: { acquire: jest.Mock; locksLoaded: WritableSignal<boolean> };
  let workspaceService: { selectedUnit$: BehaviorSubject<number>; showUnitAnew: jest.Mock };
  let dialog: { open: jest.Mock };

  beforeEach(() => {
    unitLock = { acquire: jest.fn(), locksLoaded: signal(true) };
    workspaceService = { selectedUnit$: new BehaviorSubject(7), showUnitAnew: jest.fn() };
    dialog = { open: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: UnitLockService, useValue: unitLock },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: MatDialog, useValue: dialog }
      ]
    });
    service = TestBed.inject(UnitEditStartService);
  });

  // Someone may have saved the unit while it was only read: it is shown as the server holds it now.
  it('should show the unit anew once its lock is granted', () => {
    unitLock.acquire.mockReturnValue(of({ granted: true, lock: { ...holder, ownSession: true } }));

    service.start();

    expect(unitLock.acquire).toHaveBeenCalledWith(7);
    expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('should name the session that holds the unit, and leave the unit as it is', () => {
    unitLock.acquire.mockReturnValue(of({ granted: false, lock: holder }));

    service.start();

    expect(dialog.open).toHaveBeenCalledWith(
      UnitLockDialogComponent,
      expect.objectContaining({ data: { reason: 'held', lock: holder } })
    );
    expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
  });

  it('should say that another tab edits the unit, and leave the unit as it is (#2408)', () => {
    unitLock.acquire.mockReturnValue(of('other-tab'));

    service.start();

    expect(dialog.open).toHaveBeenCalledWith(
      UnitLockDialogComponent,
      expect.objectContaining({ data: { reason: 'other-tab' } })
    );
    expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
  });

  it('should name the unit another tab edits, and leave this one as it is (#2475)', () => {
    unitLock.acquire.mockReturnValue(of({ otherTabUnitKey: 'EDIT1' }));

    service.start();

    expect(dialog.open).toHaveBeenCalledWith(
      UnitLockDialogComponent,
      expect.objectContaining({ data: { reason: 'other-unit', unitKey: 'EDIT1' } })
    );
    expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
  });

  // the band still names the unit before then (#2467)
  it('should ask for no lock while the locks of the next unit are asked for', () => {
    unitLock.locksLoaded.set(false);

    service.start();

    expect(unitLock.acquire).not.toHaveBeenCalled();
  });

  // also when the unit was left before the answer came: the lock is given back then
  it('should leave the unit as it is when asking for the lock fails otherwise', () => {
    unitLock.acquire.mockReturnValue(of(null));

    service.start();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
  });
});
