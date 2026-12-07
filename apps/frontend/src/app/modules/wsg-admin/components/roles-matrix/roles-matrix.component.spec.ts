import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { RolesMatrixComponent } from './roles-matrix.component';

describe('RolesMatrixComponent', () => {
  let fixture: ComponentFixture<RolesMatrixComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        RolesMatrixComponent,
        TranslateModule.forRoot()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(RolesMatrixComponent);
    fixture.detectChanges();
  });

  /** Per offered level, left to right (commenter, developer, super): whether the row shows a check mark. */
  function checksOf(functionality: string): boolean[] {
    const rows: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('tr.mat-mdc-row'));
    const row = rows.find(r => r.querySelector('td')?.textContent?.trim() === `access-rights.${functionality}`);
    if (!row) throw new Error(`no row for ${functionality}`);
    return Array.from(row.querySelectorAll('td'))
      .slice(1)
      .map(cell => !cell.querySelector('.false-mark'));
  }

  // The table was three boolean columns before it read the lowest level of each row (#1658)
  it('shows a check mark from a row\'s lowest level upwards', () => {
    expect(checksOf('comment')).toEqual([true, true, true]);
    expect(checksOf('unit-edit')).toEqual([false, true, true]);
    expect(checksOf('unit-delete')).toEqual([false, false, true]);
  });
});
