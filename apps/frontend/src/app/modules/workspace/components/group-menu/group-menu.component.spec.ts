import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { ConfirmDialogComponent } from '@studio-lite-lib/iqb-components';
import { GroupMenuComponent } from './group-menu.component';
import { InputTextComponent } from '../../../../components/input-text/input-text.component';

describe('GroupMenuComponent', () => {
  let component: GroupMenuComponent;
  let fixture: ComponentFixture<GroupMenuComponent>;
  let dialog: { open: jest.Mock<{ afterClosed: () => Observable<string | boolean | undefined> }> };

  const closeWith = (result: string | boolean | undefined): void => {
    dialog.open.mockReturnValueOnce({ afterClosed: () => of(result) });
  };

  beforeEach(async () => {
    dialog = { open: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [
        MatIconModule,
        MatTooltipModule,
        TranslateModule.forRoot()
      ],
      providers: [
        { provide: MatDialog, useValue: dialog }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(GroupMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should add a group with the name the dialog returns', async () => {
    const added = jest.fn();
    component.groupAdded.subscribe(added);
    closeWith('Gruppe 1');

    await component.addGroup();

    expect(added).toHaveBeenCalledWith('Gruppe 1');
  });

  it('should rename the group to the name the dialog returns', async () => {
    const renamed = jest.fn();
    component.groupRenamed.subscribe(renamed);
    closeWith('Gruppe 2');

    await component.renameGroup();

    expect(renamed).toHaveBeenCalledWith('Gruppe 2');
  });

  // #2131: the units' column holds 50 characters, and a longer group failed when saved
  it.each(['addGroup', 'renameGroup'] as const)('should limit the name typed for %s to 50 characters', async method => {
    closeWith(false);

    await component[method]();

    expect(dialog.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: expect.objectContaining({ maxLength: 50 })
    }));
  });

  // A new or renamed group dropped the units ticked for the selected one without a word (#2501)
  describe.each(['addGroup', 'renameGroup'] as const)('%s while units are ticked and not saved', method => {
    beforeEach(() => {
      component.changed = true;
    });

    it('should ask first, in the words of the groups', async () => {
      closeWith(undefined);

      await component[method]();

      expect(dialog.open).toHaveBeenCalledTimes(1);
      expect(dialog.open).toHaveBeenCalledWith(ConfirmDialogComponent, expect.objectContaining({
        data: expect.objectContaining({ content: 'workspace.reject-group-continue' })
      }));
    });

    it('should ask for the name once the changes may be discarded', async () => {
      closeWith(true);
      closeWith(false);

      await component[method]();

      expect(dialog.open).toHaveBeenLastCalledWith(InputTextComponent, expect.anything());
    });
  });

  it('should delete the group after confirmation', () => {
    const deleted = jest.fn();
    component.groupDeleted.subscribe(deleted);
    closeWith(true);

    component.deleteGroup();

    expect(deleted).toHaveBeenCalled();
  });

  // Cancel closes a dialog with false; Esc, a click beside it and navigation with undefined (#1844)
  describe.each([false, undefined])('a dialog closed with %s', result => {
    it('should add no group', async () => {
      const added = jest.fn();
      component.groupAdded.subscribe(added);
      closeWith(result);

      await component.addGroup();

      expect(added).not.toHaveBeenCalled();
    });

    it('should keep the name of the group', async () => {
      const renamed = jest.fn();
      component.groupRenamed.subscribe(renamed);
      closeWith(result);

      await component.renameGroup();

      expect(renamed).not.toHaveBeenCalled();
    });

    it('should keep the group', () => {
      const deleted = jest.fn();
      component.groupDeleted.subscribe(deleted);
      closeWith(result);

      component.deleteGroup();

      expect(deleted).not.toHaveBeenCalled();
    });
  });
});
