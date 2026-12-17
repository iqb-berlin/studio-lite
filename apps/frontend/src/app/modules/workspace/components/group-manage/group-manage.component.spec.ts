/* eslint-disable max-classes-per-file */
import {
  ComponentFixture, fakeAsync, flush, TestBed
} from '@angular/core/testing';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { TranslateModule } from '@ngx-translate/core';
import { By } from '@angular/platform-browser';
import { MatIconModule } from '@angular/material/icon';
import { Component, Input, signal } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideHttpClient } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { UnitInListDto } from '@studio-lite-lib/api-dto';
import { ConfirmDialogComponent } from '@studio-lite-lib/iqb-components';
import { GroupManageComponent } from './group-manage.component';
import { environment } from '../../../../../environments/environment';
import { WorkspaceService } from '../../services/workspace.service';
import { AppService } from '../../../../services/app.service';
import { WorkspaceBackendService } from '../../services/workspace-backend.service';
import { SelectUnitListComponent } from '../select-unit-list/select-unit-list.component';
import { GroupMenuComponent } from '../group-menu/group-menu.component';
import { AddGroupButtonComponent } from '../add-group-button/add-group-button.component';
import { SaveChangesComponent } from '../save-changes/save-changes.component';
import { RequestMessageComponent } from '../../../../components/request-message/request-message.component';

class MockWorkspaceService {
  selectedWorkspaceId = 1;
  notifyUnitGroupsChanged = jest.fn();
  readonly units = signal<Record<string, UnitInListDto[]>>({});
  readonly currentUnits = signal<UnitInListDto[] | null>([]);
  readonly unitListFailed = signal(false);
}

class MockAppService {
  dataLoading = false;
}

describe('GroupManageComponent', () => {
  let component: GroupManageComponent;
  let fixture: ComponentFixture<GroupManageComponent>;
  let backendService: DeepMocked<WorkspaceBackendService>;
  let snackBar: DeepMocked<MatSnackBar>;

  @Component({ selector: 'studio-lite-select-unit-list', template: '', standalone: true })
  class MockSelectUnitListComponent {
    @Input() disabled!: number[];
    @Input() filter!: number[];
    @Input() initialSelection!: number[];
    @Input() workspace!: unknown;
    @Input('current-units') currentUnits!: UnitInListDto[] | null;
    @Input('show-groups') showGroups!: boolean;
    @Input() selectionCount!: number;
    @Input() selectedUnitId!: number;
  }

  @Component({ selector: 'studio-lite-save-changes', template: '', standalone: true })
  class MockSaveChangesComponent {
    @Input() changed!: boolean;
  }

  @Component({ selector: 'studio-lite-group-menu', template: '', standalone: true })
  class MockGroupMenuComponent {
    @Input() selectedGroup!: string;
    @Input() changed!: boolean;
  }

  beforeEach(async () => {
    snackBar = createMock<MatSnackBar>();
    backendService = createMock<WorkspaceBackendService>({
      getUnitList: jest.fn().mockReturnValue(of([])),
      getUnitGroups: jest.fn().mockReturnValue(of([]))
    });

    await TestBed.configureTestingModule({
      imports: [
        MatSnackBarModule,
        MatDialogModule,
        MatIconModule,
        MatTooltipModule,
        TranslateModule.forRoot(),
        MockGroupMenuComponent,
        MockSelectUnitListComponent,
        MockSaveChangesComponent
      ],
      providers: [
        provideHttpClient(),
        {
          provide: 'SERVER_URL',
          useValue: environment.backendUrl
        },
        { provide: WorkspaceService, useClass: MockWorkspaceService },
        { provide: AppService, useClass: MockAppService },
        { provide: WorkspaceBackendService, useValue: backendService },
        { provide: MatSnackBar, useValue: snackBar }
      ]
    })
      .overrideComponent(GroupManageComponent, {
        remove: {
          imports: [
            GroupMenuComponent,
            SelectUnitListComponent,
            SaveChangesComponent
          ]
        },
        add: {
          imports: [
            MockGroupMenuComponent,
            MockSelectUnitListComponent,
            MockSaveChangesComponent
          ]
        }
      })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(GroupManageComponent);
    component = fixture.componentInstance;
  });

  const unit = (id: number, groupName: string): UnitInListDto => createMock<UnitInListDto>({ id, groupName });

  it.each([
    [[2, 3], true],
    [[1], true],
    [[4, 1], false]
  ])('should take a selection of units %j instead of [1, 4] as changed: %s (#1963)', (selectedUnitIds, changed) => {
    component.groupUnitsOriginal = [1, 4];

    component.unitSelectionChanged(selectedUnitIds);

    expect(component.changed).toBe(changed);
  });

  it('should list the groups of the units and the empty groups of the workspace when opened (#1973)', fakeAsync(() => {
    backendService.getUnitList.mockReturnValue(of([unit(1, 'Alpha'), unit(2, 'Alpha'), unit(3, 'Beta'), unit(4, '')]));
    backendService.getUnitGroups.mockReturnValue(of(['Gamma', 'Alpha']));

    fixture.detectChanges();
    flush();
    fixture.detectChanges();

    const items: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('[data-cy="unit-set-item"]'));
    expect(items.map(item => ['name', 'count']
      .map(part => item.querySelector(`[data-cy="unit-set-item-${part}"]`)?.textContent?.trim())))
      .toEqual([['Alpha', '2'], ['Beta', '1'], ['Gamma', '0']]);
  }));

  // The dialog chose no group, and the tab would open on an empty page
  it('should choose the first group of the list once opened, an empty one as well', fakeAsync(() => {
    backendService.getUnitList.mockReturnValue(of([unit(1, 'Klasse 10'), unit(2, 'Klasse 9')]));
    backendService.getUnitGroups.mockReturnValue(of(['klasse 2']));

    fixture.detectChanges();
    flush();
    fixture.detectChanges();

    expect(component.selectedGroup).toBe('klasse 2');
    expect(fixture.nativeElement.querySelector('.unit-set-item-selected [data-cy="unit-set-item-name"]')
      .textContent.trim()).toBe('klasse 2');
  }));

  // A group needs a name; an empty one is refused before the backend (#1973).
  it.each<[string, (manage: GroupManageComponent) => void, string]>([
    ["add ''", manage => manage.addGroup(''), 'workspace.new-group-not-saved'],
    ["rename to ''", manage => manage.renameGroup('A', ''), 'workspace.group-not-renamed']
  ])('should refuse to %s', (_, act, message) => {
    act(component);

    expect(backendService.addUnitGroup).not.toHaveBeenCalled();
    expect(backendService.renameUnitGroup).not.toHaveBeenCalled();
    expect(snackBar.open).toHaveBeenCalledWith(message, 'error', { duration: 3000 });
  });

  // Another group clicked dropped the units ticked for this one without a word (#2501)
  describe('another group chosen while units are ticked and not saved', () => {
    let confirm: jest.SpyInstance;

    const answerDiscard = (answer: boolean | undefined): void => {
      confirm = jest.spyOn(TestBed.inject(MatDialog), 'open')
        .mockReturnValue(createMock<MatDialogRef<unknown>>({ afterClosed: () => of(answer) }));
    };

    beforeEach(() => {
      component.units = [unit(1, 'A'), unit(2, 'B')];
      component.selectGroup('A');
      component.changed = true;
    });

    it('should keep the group and what is ticked when the changes are kept', async () => {
      answerDiscard(undefined);

      await component.chooseGroup('B');

      expect(confirm).toHaveBeenCalledWith(ConfirmDialogComponent, expect.objectContaining({
        data: expect.objectContaining({ content: 'workspace.reject-group-continue' })
      }));
      expect(component.selectedGroup).toBe('A');
      expect(component.changed).toBe(true);
    });

    it('should show the other group when the changes are discarded', async () => {
      answerDiscard(true);

      await component.chooseGroup('B');

      expect(component.selectedGroup).toBe('B');
      expect(component.changed).toBe(false);
    });

    // the menu and the button for a new group ask before a renamed or a new group drops them, which they learn
    // of only through the template
    it('should tell the group menu and the button for a new group that units are ticked and not saved', () => {
      fixture.detectChanges();

      const menu = fixture.debugElement.query(By.directive(MockGroupMenuComponent)).componentInstance;
      const add = fixture.debugElement.query(By.directive(AddGroupButtonComponent)).componentInstance;
      expect(menu.changed).toBe(true);
      expect(add.changed).toBe(true);
    });

    it('should keep what is ticked when the group shown is clicked again', async () => {
      answerDiscard(true);

      await component.chooseGroup('A');

      expect(confirm).not.toHaveBeenCalled();
      expect(component.changed).toBe(true);
    });
  });

  // A name of one character was refused with "could not save", although the backend takes it (#2534).
  it('should pass a name of one character to the backend', () => {
    backendService.addUnitGroup.mockReturnValue(of(true));
    backendService.renameUnitGroup.mockReturnValue(of(true));

    component.addGroup('A');
    component.selectedGroup = 'A';
    component.renameGroup('A', 'B');

    expect(backendService.addUnitGroup).toHaveBeenCalledWith(1, 'A');
    expect(backendService.renameUnitGroup).toHaveBeenCalledWith(1, 'A', 'B');
  });

  it('should select a renamed group with its units in the unit list', () => {
    backendService.getUnitList.mockReturnValue(of([unit(1, 'A2'), unit(2, 'A2'), unit(3, 'B')]));
    backendService.renameUnitGroup.mockReturnValue(of(true));
    const unitList = createMock<SelectUnitListComponent>({ selectedUnitIds: [] });
    component.unitSelectionTable = unitList;
    component.selectedGroup = 'A';

    component.renameGroup('A', 'A2');

    expect(backendService.renameUnitGroup).toHaveBeenCalledWith(1, 'A', 'A2');
    expect(component.selectedGroup).toBe('A2');
    expect(unitList.selectedUnitIds).toEqual([1, 2]);
  });

  type GroupCall = 'addUnitGroup' | 'renameUnitGroup' | 'deleteUnitGroup';
  it.each<[string, GroupCall, (manage: GroupManageComponent) => void, string]>([
    ['add', 'addUnitGroup', manage => manage.addGroup('Neu'), 'workspace.new-group-not-saved'],
    ['rename', 'renameUnitGroup', manage => manage.renameGroup('A', 'Neu'), 'workspace.group-not-renamed'],
    ['delete', 'deleteUnitGroup', manage => manage.deleteGroup('A'), 'workspace.group-not-deleted']
  ])('should say when the backend refuses to %s a group', (_, method, act, message) => {
    backendService[method].mockReturnValue(of(false));

    act(component);

    expect(backendService[method]).toHaveBeenCalled();
    expect(snackBar.open).toHaveBeenCalledWith(message, 'error', { duration: 3000 });
  });

  it('should keep the group selected with its units after saving them', () => {
    backendService.getUnitList.mockReturnValue(of([unit(1, 'A'), unit(2, 'A'), unit(3, 'B')]));
    backendService.setGroupUnits.mockReturnValue(of({ source: 'unit-group', messages: [] }));
    const unitList = createMock<SelectUnitListComponent>({ selectedUnitIds: [1, 2] });
    component.unitSelectionTable = unitList;
    component.selectedGroup = 'A';
    component.groupUnitsToChange = [1, 2];

    component.saveChanged();

    expect(backendService.setGroupUnits).toHaveBeenCalledWith(1, 'A', [1, 2]);
    expect(backendService.getUnitList).toHaveBeenCalledWith(1);
    expect(component.selectedGroup).toBe('A');
    expect(unitList.selectedUnitIds).toEqual([1, 2]);
    expect(snackBar.open).toHaveBeenCalledWith('workspace.group-saved', '', { duration: 1000 });
    // the unit list beside the page shows the groups as saved
    expect(jest.mocked(TestBed.inject(WorkspaceService).notifyUnitGroupsChanged).mock.calls).toEqual([[]]);
  });

  // #2384: a unit another session is editing keeps its group, and "saved" alone hid that
  it('should name the units that keep their group instead of saying the group is saved', () => {
    const report = { source: 'unit-group', messages: [{ objectKey: 'U2', messageKey: 'unit-patch.locked' }] };
    backendService.setGroupUnits.mockReturnValue(of(report));
    const dialog = TestBed.inject(MatDialog);
    const open = jest.spyOn(dialog, 'open').mockReturnValue(createMock());
    component.selectedGroup = 'A';
    component.groupUnitsToChange = [1, 2];

    component.saveChanged();

    expect(open).toHaveBeenCalledWith(RequestMessageComponent, { width: '500px', data: report });
    expect(snackBar.open).not.toHaveBeenCalled();
  });

  it('should say when the backend refuses to save the units of a group', () => {
    backendService.setGroupUnits.mockReturnValue(of(false));
    component.selectedGroup = 'A';
    component.groupUnitsToChange = [1, 2];

    component.saveChanged();

    expect(backendService.getUnitList).not.toHaveBeenCalled();
    expect(snackBar.open).toHaveBeenCalledWith('workspace.group-not-saved', 'error', { duration: 3000 });
    expect(TestBed.inject(WorkspaceService).notifyUnitGroupsChanged).not.toHaveBeenCalled();
  });

  it('should reload the groups with the first one selected after deleting one', () => {
    backendService.deleteUnitGroup.mockReturnValue(of(true));
    backendService.getUnitList.mockReturnValue(of([unit(1, 'C'), unit(2, 'B')]));
    const unitList = createMock<SelectUnitListComponent>({ selectedUnitIds: [1] });
    component.unitSelectionTable = unitList;
    component.selectedGroup = 'A';

    component.deleteGroup('A');

    expect(backendService.deleteUnitGroup).toHaveBeenCalledWith(1, 'A');
    expect(backendService.getUnitGroups).toHaveBeenCalledWith(1);
    expect(component.selectedGroup).toBe('B');
    expect(unitList.selectedUnitIds).toEqual([2]);
    expect(snackBar.open).toHaveBeenCalledWith('workspace.group-deleted', '', { duration: 1000 });
  });

  it('should let the page go without asking while nothing is changed', async () => {
    const open = jest.spyOn(TestBed.inject(MatDialog), 'open');

    await expect(component.canLeave()).resolves.toBe(true);
    expect(open).not.toHaveBeenCalled();
  });

  describe('when the units of the workspace change while a group is shown', () => {
    const changeUnits = (units: UnitInListDto[], emptyGroups: string[] = []) => {
      const workspaceService = TestBed.inject(WorkspaceService) as unknown as MockWorkspaceService;
      workspaceService.units.set({
        ...Object.fromEntries(emptyGroups.map(group => [group, []])),
        ...Object.fromEntries(units.map(({ groupName }) => [
          groupName ?? '', units.filter(other => other.groupName === groupName)
        ]))
      });
      workspaceService.currentUnits.set(units);
      fixture.detectChanges();
    };

    beforeEach(fakeAsync(() => {
      backendService.getUnitList.mockReturnValue(of([unit(1, 'A'), unit(2, 'A'), unit(3, 'B')]));
      fixture.detectChanges();
      flush();
      component.unitSelectionTable = createMock<SelectUnitListComponent>();
    }));

    // saved without it, the group was taken from the unit imported
    it('should choose a unit imported into the group as well, beside what is ticked and not saved', () => {
      component.unitSelectionChanged([1]);

      changeUnits([unit(1, 'A'), unit(2, 'A'), unit(3, 'B'), unit(4, 'A')]);

      expect(component.groupUnitsToChange).toEqual([1, 4]);
      expect(component.unitSelectionTable?.tick).toHaveBeenCalledWith([1, 4]);
      expect(component.changed).toBe(true);
    });

    it('should count the units anew, without taking a unit deleted for a change of the user', () => {
      changeUnits([unit(1, 'A'), unit(3, 'B')], ['C']);

      expect(component.groupItems().map(({ name, count }) => [name, count])).toEqual([['A', 1], ['B', 1], ['C', 0]]);
      // the list of the units reports what is left chosen in it
      component.unitSelectionChanged([1]);
      expect(component.changed).toBe(false);
    });

    // answered from before an import, the groups on their way would lack the unit imported
    it('should ask for the groups again where they are still on their way', () => {
      const before = new Subject<UnitInListDto[]>();
      backendService.renameUnitGroup.mockReturnValue(of(true));
      backendService.getUnitList.mockReturnValueOnce(before);
      component.renameGroup('A', 'A2');
      backendService.getUnitList.mockReturnValue(of([unit(1, 'A2'), unit(4, 'A2')]));

      changeUnits([unit(1, 'A2'), unit(4, 'A2')]);
      before.next([unit(1, 'A2')]);

      expect(component.selectedGroup).toBe('A2');
      expect(component.groupUnitsToChange).toEqual([1, 4]);
    });

    it('should show the first group where the one shown is gone', () => {
      changeUnits([unit(3, 'B'), unit(4, '')]);

      expect(component.selectedGroup).toBe('B');
      expect(component.groupUnitsToChange).toEqual([3]);
    });

    // the page stayed on the old name, and saving brought the old group back
    it('should leave a group renamed elsewhere, and say so, where nothing ticked for it is left', () => {
      component.unitSelectionChanged([1]);

      changeUnits([unit(1, 'C'), unit(2, 'C'), unit(3, 'B')]);

      expect(component.selectedGroup).toBe('B');
      expect(component.groupUnitsToChange).toEqual([3]);
      expect(component.changed).toBe(false);
      expect(snackBar.open).toHaveBeenCalledTimes(1);
    });

    it('should keep a unit ticked for a group that is gone until it is discarded, and say so once', () => {
      component.unitSelectionChanged([1, 2, 3]);
      const renamed = [unit(1, 'C'), unit(2, 'C'), unit(3, 'B')];

      changeUnits(renamed);
      changeUnits([...renamed]);

      expect(component.selectedGroup).toBe('A');
      expect(component.groupUnitsToChange).toEqual([3]);
      expect(component.changed).toBe(true);
      expect(snackBar.open).toHaveBeenCalledTimes(1);

      component.discardChanges();

      expect(component.selectedGroup).toBe('B');
      expect(component.changed).toBe(false);
    });
  });
});
