import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { ModuleHelpDialogComponent, ModuleHelpEntry } from './module-help-dialog.component';
import { LanguageService } from '../../../../services/language.service';

// put together, so that ESLint does not take it for a script URL of the test itself
const SCRIPT_ADDRESS = ['javascript', 'alert(1)'].join(':');

describe('ModuleHelpDialogComponent', () => {
  let fixture: ComponentFixture<ModuleHelpDialogComponent>;
  const dialogRef = { close: jest.fn() };

  const create = async (modules: ModuleHelpEntry[]) => {
    await TestBed.configureTestingModule({
      imports: [ModuleHelpDialogComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { modules } },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: LanguageService, useValue: { active: { code: 'en' } } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ModuleHelpDialogComponent);
    fixture.detectChanges();
  };

  const fields = (): HTMLInputElement[] => Array.from(
    fixture.nativeElement.querySelectorAll('[data-cy="module-help-address"]')
  );

  const enter = (address: string, index = 0) => {
    const input = fields()[index];
    input.value = address;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const submit = () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
  };

  const checkLinks = (): (string | null)[] => Array.from(fixture.nativeElement.querySelectorAll('.address-row'))
    .map(row => (row as HTMLElement).querySelector('[data-cy="module-help-check"]')?.getAttribute('href') ?? null);

  afterEach(() => jest.clearAllMocks());

  // Enter in a field saves, as the button does (#2536 is about the dialogs that do not); an emptied field removes the
  // address, and one that stayed is not sent again (#2526)
  it('should close with the addresses changed, trimmed, a suggested one among them, when sent', async () => {
    await create([
      {
        key: 'editor@1.0', name: 'Editor', version: '1.0.0', helpUrl: null, suggested: 'https://example.org/{lang}/'
      },
      {
        key: 'player@1.0', name: 'Player', version: '1.0.0', helpUrl: 'https://example.org/player/'
      },
      {
        key: 'schemer@1.0', name: 'Schemer', version: '1.0.0', helpUrl: 'https://example.org/schemer/'
      },
      {
        key: 'widget@1.0', name: 'Widget', version: '1.0.0', helpUrl: null
      }
    ]);
    expect(fields().map(field => field.value))
      .toEqual(['https://example.org/{lang}/', 'https://example.org/player/', 'https://example.org/schemer/', '']);
    enter('   ', 2);
    enter('  https://example.org/widget/ ', 3);

    submit();

    expect(dialogRef.close).toHaveBeenCalledWith([
      { key: 'editor@1.0', helpUrl: 'https://example.org/{lang}/' },
      { key: 'schemer@1.0', helpUrl: null },
      { key: 'widget@1.0', helpUrl: 'https://example.org/widget/' }
    ]);
  });

  it.each(['http://example.org/help/', SCRIPT_ADDRESS])('should not close with %s', async address => {
    await create([{
      key: 'editor@1.0', name: 'Editor', version: '1.0.0', helpUrl: null
    }]);
    enter(address);

    submit();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[data-cy="module-help-save"]').disabled).toBe(true);
  });

  it('should link each valid address for the version and the language of the interface, to check it', async () => {
    await create([
      {
        key: 'editor@3.1',
        name: 'Editor',
        version: '3.1.2',
        helpUrl: null,
        suggested: 'https://example.org/{version}/{lang}/'
      },
      {
        key: 'player@1.0', name: 'Player', version: '1.0.0', helpUrl: null
      }
    ]);
    expect(checkLinks()).toEqual(['https://example.org/3.1.2/en/', null]);

    enter('http://example.org/', 0);

    expect(checkLinks()).toEqual([null, null]);
  });
});
