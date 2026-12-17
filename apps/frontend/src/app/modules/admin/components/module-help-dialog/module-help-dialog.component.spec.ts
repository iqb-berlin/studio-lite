import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { ModuleHelpDialogComponent, ModuleHelpDialogData } from './module-help-dialog.component';

// put together, so that ESLint does not take it for a script URL of the test itself
const SCRIPT_ADDRESS = ['javascript', 'alert(1)'].join(':');

describe('ModuleHelpDialogComponent', () => {
  let fixture: ComponentFixture<ModuleHelpDialogComponent>;
  const dialogRef = { close: jest.fn() };

  const create = async (helpUrl: string | null) => {
    const data: ModuleHelpDialogData = { name: 'Editor', version: '1.0.0', helpUrl };
    await TestBed.configureTestingModule({
      imports: [ModuleHelpDialogComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: dialogRef }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ModuleHelpDialogComponent);
    fixture.detectChanges();
  };

  const enter = (address: string) => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('[data-cy="module-help-address"]');
    input.value = address;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const submit = () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
  };

  afterEach(() => jest.clearAllMocks());

  // Enter in the field saves, as the button does (#2536 is about the dialogs that do not)
  it('should close with the address, trimmed, when the form is sent', async () => {
    await create(null);
    enter('  https://example.org/help/{lang}/ ');

    submit();

    expect(dialogRef.close).toHaveBeenCalledWith('https://example.org/help/{lang}/');
  });

  it('should close with an empty text when the field was emptied, which removes the address', async () => {
    await create('https://example.org/help/');
    enter('   ');

    submit();

    expect(dialogRef.close).toHaveBeenCalledWith('');
  });

  it.each(['http://example.org/help/', SCRIPT_ADDRESS])('should not close with %s', async address => {
    await create(null);
    enter(address);

    submit();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[data-cy="module-help-save"]').disabled).toBe(true);
  });
});
