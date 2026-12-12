import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { AddGroupButtonComponent } from './add-group-button.component';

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

  it('should add a group with the name the dialog returns', () => {
    const added = jest.fn();
    component.groupAdded.subscribe(added);
    closeWith('Gruppe 1');

    component.addGroup();

    expect(added).toHaveBeenCalledWith('Gruppe 1');
  });

  // #2131: the units' column holds 50 characters, and a longer group failed when saved
  it('should limit the name typed to 50 characters', () => {
    closeWith(false);

    component.addGroup();

    expect(dialog.open).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      data: expect.objectContaining({ maxLength: 50 })
    }));
  });

  // Cancel closes a dialog with false; Esc, a click beside it and navigation with undefined (#1844)
  it.each([false, undefined])('should add no group for a dialog closed with %s', result => {
    const added = jest.fn();
    component.groupAdded.subscribe(added);
    closeWith(result);

    component.addGroup();

    expect(added).not.toHaveBeenCalled();
  });
});
