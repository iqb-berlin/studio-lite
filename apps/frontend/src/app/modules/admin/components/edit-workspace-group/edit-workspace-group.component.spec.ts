import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { By } from '@angular/platform-browser';
import { ReactiveFormsModule } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { EditWorkspaceGroupComponent } from './edit-workspace-group.component';
import { EditWorkspaceGroupComponentData } from '../../models/edit-workspace-group-component-data.type';

describe('EditWorkspaceGroupComponent', () => {
  let component: EditWorkspaceGroupComponent;
  let fixture: ComponentFixture<EditWorkspaceGroupComponent>;
  const mockDialogRef = { close: jest.fn() };

  const mockDialogData: EditWorkspaceGroupComponentData = {
    wsg: {
      id: 1,
      name: 'Test Group'
    },
    title: 'Edit Workspace Group',
    saveButtonLabel: 'Save'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        EditWorkspaceGroupComponent,
        MatInputModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatSelectModule,
        TranslateModule.forRoot()
      ],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: mockDialogData
        },
        {
          provide: MatDialogRef,
          useValue: mockDialogRef
        }
      ]
    })
      .compileComponents();

    mockDialogRef.close.mockClear();
    fixture = TestBed.createComponent(EditWorkspaceGroupComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize form with dialog data', () => {
    expect(component.editWorkspaceGroupForm.get('name')?.value).toBe('Test Group');
    expect(component.name).toBe('Test Group');
  });

  it('should validate name field as required', () => {
    const nameControl = component.editWorkspaceGroupForm.get('name');

    nameControl?.setValue('');
    expect(nameControl?.hasError('required')).toBe(true);
    expect(nameControl?.valid).toBe(false);

    nameControl?.setValue('Valid Name');
    expect(nameControl?.hasError('required')).toBe(false);
  });

  it('should validate name field minimum length', () => {
    const nameControl = component.editWorkspaceGroupForm.get('name');

    nameControl?.setValue('ab');
    expect(nameControl?.hasError('minlength')).toBe(true);
    expect(nameControl?.valid).toBe(false);

    nameControl?.setValue('abc');
    expect(nameControl?.hasError('minlength')).toBe(false);
    expect(nameControl?.valid).toBe(true);
  });

  it('should say at the field why a short name cannot be saved (#2147)', () => {
    component.editWorkspaceGroupForm.get('name')?.setValue('ab');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-error')?.textContent).toContain('admin.invalid-group-name');
  });

  // #2536: Enter in the single field submits the form, whose button stands outside it.
  it('should close the dialog with the form when the form is submitted', () => {
    component.editWorkspaceGroupForm.get('name')?.setValue('New Group');
    fixture.debugElement.query(By.css('form')).triggerEventHandler('submit', new Event('submit'));

    expect(mockDialogRef.close).toHaveBeenCalledWith(component.editWorkspaceGroupForm);
  });

  it('should stay open when the form is submitted with a name too short to save', () => {
    component.editWorkspaceGroupForm.get('name')?.setValue('ab');
    fixture.debugElement.query(By.css('form')).triggerEventHandler('submit', new Event('submit'));

    expect(mockDialogRef.close).not.toHaveBeenCalled();
  });
});
