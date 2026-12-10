import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatSelectModule } from '@angular/material/select';
import { TranslateModule } from '@ngx-translate/core';
import { Component, Input, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { provideHttpClient } from '@angular/common/http';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { MoveUnitComponent } from './move-unit.component';
import { environment } from '../../../../../environments/environment';
import { AppService } from '../../../../services/app.service';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';

describe('MoveUnitComponent', () => {
  let component: MoveUnitComponent;
  let fixture: ComponentFixture<MoveUnitComponent>;

  @Component({ selector: 'studio-lite-select-unit-list', template: '', standalone: true })
  class MockSelectUnitListComponent {
    @Input() disabled!: number[];
    @Input() filter!: number[];
    @Input() initialSelection!: number[];
    @Input() workspace!: unknown;
    @Input() showGroups!: boolean;
    @Input() selectionCount!: number;
    @Input() selectedUnitId!: number;
    @Input() locks!: UnitLockDto[];

    selectedUnitIds: number[] = [100, 200];
  }

  const mockAppService = {
    authData: {
      userId: 1,
      workspaces: [
        {
          id: 10,
          name: 'Group 1',
          workspaces: [
            { id: 1, name: 'Workspace 1', userAccessLevel: 3 },
            { id: 2, name: 'Workspace 2', userAccessLevel: 3 }, // valid target
            { id: 3, name: 'Workspace 3', userAccessLevel: 2 } // insufficient access
          ]
        }
      ]
    }
  };

  const mockWorkspaceService = {
    selectedUnit$: { value: 0 }
  };

  const heldLock: UnitLockDto = {
    unitId: 5, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
  };
  let unitLockMock: { locks: () => UnitLockDto[]; refreshLocks: jest.Mock };

  const setup = async (data: { currentWorkspaceId: number; excludeLocked?: boolean }) => {
    unitLockMock = { locks: signal([heldLock]), refreshLocks: jest.fn() };
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [
        MatSelectModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatTableModule,
        MatCheckboxModule,
        TranslateModule.forRoot(),
        MoveUnitComponent
      ],
      providers: [
        provideHttpClient(),
        {
          provide: MAT_DIALOG_DATA,
          useValue: data
        },
        UntypedFormBuilder,
        {
          provide: AppService,
          useValue: mockAppService
        },
        {
          provide: WorkspaceService,
          useValue: mockWorkspaceService
        },
        {
          provide: UnitLockService,
          useValue: unitLockMock
        },
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        }
      ]
    })
      .overrideComponent(MoveUnitComponent, {
        remove: { imports: [SelectUnitListComponent] },
        add: { imports: [MockSelectUnitListComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(MoveUnitComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await setup({ currentWorkspaceId: 1 });
  });

  it('should initialize workspaceList correctly excluding current workspace and low access level', () => {
    // Total workspaces in mock: 3
    // WS #1: excluded (current)
    // WS #2: included (access level 3)
    // WS #3: excluded (access level 2 <= 2)
    expect(component.workspaceList.length).toBe(1);
    expect(component.workspaceList[0].id).toBe(2);
  });

  it('should get selectedUnits from child component', () => {
    // Start with undefined child to check robustness
    Object.defineProperty(component, 'unitSelectionTable', { value: undefined });
    expect(component.selectedUnits).toEqual([]);

    // Inject mock child
    const mockChild = new MockSelectUnitListComponent();
    Object.defineProperty(component, 'unitSelectionTable', { value: mockChild });
    expect(component.selectedUnits).toEqual([100, 200]);
  });

  // #2387: a unit another session edits cannot be moved; copying it goes
  it.each([true, false])(
    'with excludeLocked %s asks for the locks anew and hands them to the list',
    async excludeLocked => {
      await setup({ currentWorkspaceId: 1, excludeLocked });

      expect(unitLockMock.refreshLocks).toHaveBeenCalledTimes(excludeLocked ? 1 : 0);
      expect(component.locks()).toEqual(excludeLocked ? [heldLock] : []);
    }
  );
});
