import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { GroupMenuComponent } from './group-menu.component';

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

  it('should rename the group to the name the dialog returns', () => {
    const renamed = jest.fn();
    component.groupRenamed.subscribe(renamed);
    closeWith('Gruppe 2');

    component.renameGroup();

    expect(renamed).toHaveBeenCalledWith('Gruppe 2');
  });

  // #2131: the units' column holds 50 characters, and a longer group failed when saved
  it('should limit the name typed to 50 characters', () => {
    closeWith(false);

    component.renameGroup();

    expect(dialog.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: expect.objectContaining({ maxLength: 50 })
    }));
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
    it('should keep the name of the group', () => {
      const renamed = jest.fn();
      component.groupRenamed.subscribe(renamed);
      closeWith(result);

      component.renameGroup();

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
