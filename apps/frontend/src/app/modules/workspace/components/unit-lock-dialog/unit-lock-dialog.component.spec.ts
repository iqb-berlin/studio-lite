import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitLockDialogComponent, UnitLockDialogData } from './unit-lock-dialog.component';

describe('UnitLockDialogComponent', () => {
  const holder: UnitLockDto = {
    unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
  };

  let element: HTMLElement;
  let close: jest.Mock;

  // without a loader, the translate pipe shows the keys, but for the translations given
  function render(
    data: UnitLockDialogData,
    translations?: Record<string, unknown>
  ): { title: string; holder: string | undefined; texts: string[] } {
    close = jest.fn();
    TestBed.configureTestingModule({
      imports: [UnitLockDialogComponent, TranslateModule.forRoot()],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close } }
      ]
    });
    if (translations) {
      const translate = TestBed.inject(TranslateService);
      translate.setTranslation('de', translations);
      translate.use('de');
    }
    const fixture = TestBed.createComponent(UnitLockDialogComponent);
    fixture.detectChanges();
    element = fixture.nativeElement;
    return {
      title: element.querySelector('h1')?.textContent?.trim() ?? '',
      holder: element.querySelector('[data-cy="unit-lock-dialog-holder"]')?.textContent?.trim(),
      texts: Array.from(element.querySelectorAll('[data-cy="unit-lock-dialog-text"]'))
        .map(text => text.textContent?.trim() ?? '')
    };
  }

  const buttons = () => Array.from(element.querySelectorAll('mat-dialog-actions button'))
    .map(button => ({ cy: button.getAttribute('data-cy'), text: button.textContent?.trim() }));
  const click = (cy: string) => element.querySelector<HTMLButtonElement>(`[data-cy="${cy}"]`)?.click();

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

  // a browser edits one unit at a time
  it('should name the unit another tab of the browser edits (#2475)', () => {
    const translations = { 'unit-lock': { 'other-unit-hint': 'edits {{unitKey}}' } };

    expect(render({ reason: 'other-unit', unitKey: 'EDIT1' }, translations)).toEqual({
      title: 'unit-lock.held-title', holder: undefined, texts: ['edits EDIT1', 'unit-lock.other-unit-end']
    });
  });

  // a unit of another workspace, or one the browser does not name
  it('should say without a key that another tab edits a unit when it is not known which (#2475)', () => {
    expect(render({ reason: 'other-unit', unitKey: '' }).texts)
      .toEqual(['unit-lock.other-unit-hint-unnamed', 'unit-lock.other-unit-end']);
  });

  it('should tell that the editing ran out without changes to save (#2386)', () => {
    expect(render({ reason: 'expired' }))
      .toEqual({ title: 'unit-lock.expired-title', holder: undefined, texts: ['unit-lock.expired'] });
    expect(buttons()).toEqual([{ cy: 'unit-lock-dialog-close', text: 'unit-lock.ok' }]);
  });

  it('should ask whether to go on with the changes left unsaved, naming the unit (#2505)', () => {
    const translations = { 'unit-lock': { unsaved: 'unsaved in {{unitKey}}' } };

    expect(render({ reason: 'unsaved', unitKey: 'EDIT3' }, translations))
      .toEqual({ title: 'unit-lock.unsaved-title', holder: undefined, texts: ['unsaved in EDIT3'] });
    expect(buttons()).toEqual([
      { cy: 'unit-lock-dialog-continue', text: 'unit-lock.unsaved-continue' },
      { cy: 'unit-lock-dialog-discard', text: 'unit-lock.unsaved-discard' }
    ]);
  });

  it('should answer which way to go with the changes left unsaved (#2505)', () => {
    render({ reason: 'unsaved', unitKey: 'EDIT3' });

    click('unit-lock-dialog-continue');
    click('unit-lock-dialog-discard');

    expect(close.mock.calls).toEqual([['continue'], ['discard']]);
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
