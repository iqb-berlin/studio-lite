import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { ConfirmDialogComponent } from '@studio-lite-lib/iqb-components';
import { AddGroupButtonComponent } from './add-group-button.component';
import { InputTextComponent } from '../../../../components/input-text/input-text.component';

describe('AddGroupButtonComponent', () => {
  let component: AddGroupButtonComponent;
  let fixture: ComponentFixture<AddGroupButtonComponent>;
  let dialog: { open: jest.Mock<{ afterClosed: () => Observable<string | boolean | undefined> }> };

  const closeWith = (result: string | boolean | undefined): void => {
    dialog.open.mockReturnValueOnce({ afterClosed: () => of(result) });
  };

  beforeEach(async () => {
    dialog = { open: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [AddGroupButtonComponent, TranslateModule.forRoot()],
      providers: [{ provide: MatDialog, useValue: dialog }]
    }).compileComponents();

    fixture = TestBed.createComponent(AddGroupButtonComponent);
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

  // #2131: the units' column holds 50 characters, and a longer group failed when saved
  it('should limit the name typed to 50 characters', async () => {
    closeWith(false);

    await component.addGroup();

    expect(dialog.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: expect.objectContaining({ maxLength: 50 })
    }));
  });

  // Cancel closes a dialog with false; Esc, a click beside it and navigation with undefined (#1844)
  it.each([false, undefined])('should add no group for a dialog closed with %s', async result => {
    const added = jest.fn();
    component.groupAdded.subscribe(added);
    closeWith(result);

    await component.addGroup();

    expect(added).not.toHaveBeenCalled();
  });

  // A new group dropped the units ticked for the selected one without a word (#2501)
  describe('while units are ticked and not saved', () => {
    beforeEach(() => {
      component.changed = true;
    });

    it('should ask first, in the words of the groups', async () => {
      closeWith(undefined);

      await component.addGroup();

      expect(dialog.open).toHaveBeenCalledTimes(1);
      expect(dialog.open).toHaveBeenCalledWith(ConfirmDialogComponent, expect.objectContaining({
        data: expect.objectContaining({ content: 'workspace.reject-group-continue' })
      }));
    });

    it('should ask for the name once the changes may be discarded', async () => {
      closeWith(true);
      closeWith(false);

      await component.addGroup();

      expect(dialog.open).toHaveBeenLastCalledWith(InputTextComponent, expect.anything());
    });
  });
});
