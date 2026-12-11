import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { BehaviorSubject, of } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { UnitEditModeComponent } from './unit-edit-mode.component';
import { UnitLockService } from '../../services/unit-lock.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitRoutingCanDeactivateGuard } from '../../guards/unit-routing.guard';
import { UnitEditStartService } from '../../services/unit-edit-start.service';

describe('UnitEditModeComponent', () => {
  let fixture: ComponentFixture<UnitEditModeComponent>;
  let component: UnitEditModeComponent;
  let unitLock: { editing: WritableSignal<boolean>; release: jest.Mock };
  let workspaceService: { selectedUnit$: BehaviorSubject<number>; showUnitAnew: jest.Mock };
  let guard: { canDeactivate: jest.Mock };
  let unitEditStart: { start: jest.Mock };

  beforeEach(async () => {
    unitLock = { editing: signal(false), release: jest.fn(() => of(true)) };
    workspaceService = { selectedUnit$: new BehaviorSubject(7), showUnitAnew: jest.fn() };
    guard = { canDeactivate: jest.fn(() => of(true)) };
    unitEditStart = { start: jest.fn() };
    await TestBed.configureTestingModule({
      imports: [UnitEditModeComponent, TranslateModule.forRoot()],
      providers: [
        { provide: UnitLockService, useValue: unitLock },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: UnitRoutingCanDeactivateGuard, useValue: guard },
        { provide: UnitEditStartService, useValue: unitEditStart }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(UnitEditModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // the same as from the band below the header (#2467)
  it('should start the editing as the band does', () => {
    (fixture.nativeElement.querySelector('[data-cy="workspace-unit-edit-button"]') as HTMLElement).click();

    expect(unitEditStart.start).toHaveBeenCalledTimes(1);
  });

  it('should give the lock back and show the unit anew once unsaved changes are answered', () => {
    component.endEditing();

    expect(unitLock.release).toHaveBeenCalledWith(7);
    expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
  });

  it('should keep the lock when the question about unsaved changes is cancelled', () => {
    guard.canDeactivate.mockReturnValue(of(false));

    component.endEditing();

    expect(unitLock.release).not.toHaveBeenCalled();
    expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
  });
});
