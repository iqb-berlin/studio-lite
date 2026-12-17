import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, of, Subject } from 'rxjs';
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
    component.selectedGroup = 'Gruppe 1';
    fixture.detectChanges();
  });

  // greyed out, the button keeps its tooltip and still takes clicks (disabledInteractive)
  it.each(['workspace-group-rename', 'workspace-group-delete'])(
    'should open nothing with %s while no group is chosen',
    dataCy => {
      component.selectedGroup = '';
      fixture.detectChanges();

      (fixture.nativeElement.querySelector(`[data-cy="${dataCy}"]`) as HTMLButtonElement).click();

      expect(dialog.open).not.toHaveBeenCalled();
    }
  );

  it('should rename the group to the name the dialog returns', async () => {
    const renamed = jest.fn();
    component.groupRenamed.subscribe(renamed);
    closeWith('Gruppe 2');

    await component.renameGroup();

    expect(renamed).toHaveBeenCalledWith({ group: 'Gruppe 1', name: 'Gruppe 2' });
  });

  // #2131: the units' column holds 50 characters, and a longer group failed when saved
  it('should limit the name typed to 50 characters', async () => {
    closeWith(false);

    await component.renameGroup();

    expect(dialog.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: expect.objectContaining({ maxLength: 50 })
    }));
  });

  // A renamed group dropped the units ticked for the selected one without a word (#2501)
  describe('renaming while units are ticked and not saved', () => {
    beforeEach(() => {
      component.changed = true;
    });

    it('should ask first, in the words of the groups', async () => {
      closeWith(undefined);

      await component.renameGroup();

      expect(dialog.open).toHaveBeenCalledTimes(1);
      expect(dialog.open).toHaveBeenCalledWith(ConfirmDialogComponent, expect.objectContaining({
        data: expect.objectContaining({ content: 'workspace.reject-group-continue' })
      }));
    });

    it('should ask for the name once the changes may be discarded', async () => {
      closeWith(true);
      closeWith(false);

      await component.renameGroup();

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

  // gone meanwhile, the group named in the dialog gave way to the first one, which was then renamed or deleted
  it.each<[string, (menu: GroupMenuComponent) => unknown, 'groupRenamed' | 'groupDeleted', string | boolean, unknown]>([
    ['rename', menu => menu.renameGroup(), 'groupRenamed', 'Neu', { group: 'Gruppe 1', name: 'Neu' }],
    ['delete', menu => menu.deleteGroup(), 'groupDeleted', true, 'Gruppe 1']
  ])('should %s the group its dialog names, whichever is shown by then', async (_, act, output, result, told) => {
    const closed = new Subject<string | boolean>();
    dialog.open.mockReturnValueOnce({ afterClosed: () => closed });
    const emitted = jest.fn();
    component[output].subscribe(emitted);

    await act(component);
    component.selectedGroup = 'Gruppe 0';
    closed.next(result);

    expect(emitted).toHaveBeenCalledWith(told);
  });

  // Cancel closes a dialog with false; Esc, a click beside it and navigation with undefined (#1844)
  describe.each([false, undefined])('a dialog closed with %s', result => {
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
