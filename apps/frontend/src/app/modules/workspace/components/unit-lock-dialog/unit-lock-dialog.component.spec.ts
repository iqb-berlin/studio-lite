import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitLockDialogComponent, UnitLockDialogData } from './unit-lock-dialog.component';

describe('UnitLockDialogComponent', () => {
  const holder: UnitLockDto = {
    unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
  };

  // without a loader, the translate pipe shows the keys
  function render(data: UnitLockDialogData): { title: string; holder: string | undefined; texts: string[] } {
    TestBed.configureTestingModule({
      imports: [UnitLockDialogComponent, TranslateModule.forRoot()],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }]
    });
    const fixture = TestBed.createComponent(UnitLockDialogComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    return {
      title: element.querySelector('h1')?.textContent?.trim() ?? '',
      holder: element.querySelector('[data-cy="unit-lock-dialog-holder"]')?.textContent?.trim(),
      texts: Array.from(element.querySelectorAll('[data-cy="unit-lock-dialog-text"]'))
        .map(text => text.textContent?.trim() ?? '')
    };
  }

  it('should name the session that holds the unit asked for', () => {
    expect(render({ reason: 'held', lock: holder }))
      .toEqual({ title: 'unit-lock.held-title', holder: 'unit-lock.held-by', texts: ['unit-lock.held-hint'] });
  });

  it('should say that another tab of the browser edits the unit asked for (#2408)', () => {
    expect(render({ reason: 'other-tab' }))
      .toEqual({
        title: 'unit-lock.held-title', holder: undefined, texts: ['unit-lock.other-tab-hint', 'unit-lock.other-tab-end']
      });
  });

  it('should tell whether the editing that ran out saved the changes (#2386)', () => {
    expect(render({ reason: 'expired', saved: true }))
      .toEqual({ title: 'unit-lock.expired-title', holder: undefined, texts: ['unit-lock.expired-saved'] });
  });

  it('should tell that the editing ran out without changes to save (#2386)', () => {
    expect(render({ reason: 'expired', saved: false }).texts).toEqual(['unit-lock.expired']);
  });

  it('should name who edits the unit now when a change can no longer be saved (#2386)', () => {
    expect(render({ reason: 'lost', lock: holder }))
      .toEqual({ title: 'unit-lock.lost-title', holder: 'unit-lock.held-by', texts: ['unit-lock.lost-hint'] });
  });

  it('should say that the lock is gone when no session holds the unit any more (#2386)', () => {
    expect(render({ reason: 'lost' }))
      .toEqual({
        title: 'unit-lock.lost-title', holder: undefined, texts: ['unit-lock.lost-unheld', 'unit-lock.lost-hint']
      });
  });
});
