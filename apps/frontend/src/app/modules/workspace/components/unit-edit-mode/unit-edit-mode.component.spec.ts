import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { BehaviorSubject, of } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitEditModeComponent } from './unit-edit-mode.component';
import { UnitLockService } from '../../services/unit-lock.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitRoutingCanDeactivateGuard } from '../../guards/unit-routing.guard';
import { UnitLockDialogComponent } from '../unit-lock-dialog/unit-lock-dialog.component';

describe('UnitEditModeComponent', () => {
  let fixture: ComponentFixture<UnitEditModeComponent>;
  let component: UnitEditModeComponent;
  const holder: UnitLockDto = {
    unitId: 7, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
  };
  let unitLock: { editing: WritableSignal<boolean>; acquire: jest.Mock; release: jest.Mock };
  let workspaceService: { selectedUnit$: BehaviorSubject<number>; resetUnitData: jest.Mock };
  let guard: { canDeactivate: jest.Mock };
  let dialog: { open: jest.Mock };
  let shown: number[];

  beforeEach(async () => {
    unitLock = { editing: signal(false), acquire: jest.fn(), release: jest.fn(() => of(true)) };
    workspaceService = { selectedUnit$: new BehaviorSubject(7), resetUnitData: jest.fn() };
    guard = { canDeactivate: jest.fn(() => of(true)) };
    dialog = { open: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [UnitEditModeComponent, TranslateModule.forRoot()],
      providers: [
        { provide: UnitLockService, useValue: unitLock },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: UnitRoutingCanDeactivateGuard, useValue: guard },
        { provide: MatDialog, useValue: dialog }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(UnitEditModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    shown = [];
    workspaceService.selectedUnit$.subscribe(unitId => shown.push(unitId));
  });

  // Someone may have saved the unit while it was only read: it is shown as the server holds it now.
  it('should show the unit anew once its lock is granted', () => {
    unitLock.acquire.mockReturnValue(of({ granted: true, lock: { ...holder, ownSession: true } }));

    component.startEditing();

    expect(unitLock.acquire).toHaveBeenCalledWith(7);
    expect(workspaceService.resetUnitData).toHaveBeenCalled();
    expect(shown).toEqual([7, 7]);
    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('should name the session that holds the unit, and leave the unit as it is', () => {
    unitLock.acquire.mockReturnValue(of({ granted: false, lock: holder }));

    component.startEditing();

    expect(dialog.open).toHaveBeenCalledWith(UnitLockDialogComponent, expect.objectContaining({ data: holder }));
    expect(workspaceService.resetUnitData).not.toHaveBeenCalled();
  });

  it('should leave the unit as it is when asking for the lock fails otherwise', () => {
    unitLock.acquire.mockReturnValue(of(null));

    component.startEditing();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(workspaceService.resetUnitData).not.toHaveBeenCalled();
  });

  it('should give the lock back and show the unit anew once unsaved changes are answered', () => {
    component.endEditing();

    expect(unitLock.release).toHaveBeenCalledWith(7);
    expect(workspaceService.resetUnitData).toHaveBeenCalled();
    expect(shown).toEqual([7, 7]);
  });

  it('should keep the lock when the question about unsaved changes is cancelled', () => {
    guard.canDeactivate.mockReturnValue(of(false));

    component.endEditing();

    expect(unitLock.release).not.toHaveBeenCalled();
    expect(workspaceService.resetUnitData).not.toHaveBeenCalled();
  });
});
