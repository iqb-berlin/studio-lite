import {
  ComponentFixture, fakeAsync, flushMicrotasks, TestBed
} from '@angular/core/testing';
import { Component } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { Subject } from 'rxjs';
import { UnitSetPageComponent } from './unit-set-page.component';

@Component({
  template: `
    <studio-lite-unit-set-page heading="Aufgabengruppen" [leave]="leave">
      <button unitSetSave data-cy="save">Speichern</button>
    </studio-lite-unit-set-page>`,
  imports: [UnitSetPageComponent]
})
class FrameHostComponent {
  answer = true;
  readonly leave = () => Promise.resolve(this.answer);
}

describe('UnitSetPageComponent', () => {
  let fixture: ComponentFixture<UnitSetPageComponent>;
  const shown = (dataCy: string): boolean => {
    const element: HTMLElement = fixture.nativeElement.querySelector(`[data-cy="${dataCy}"]`);
    return !element.classList.contains('unit-set-gone') && !element.parentElement?.classList.contains('unit-set-gone');
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UnitSetPageComponent, FrameHostComponent, TranslateModule.forRoot()]
    }).compileComponents();
  });

  it('shows the hint until a set is chosen, then its name in place of it', () => {
    fixture = TestBed.createComponent(UnitSetPageComponent);
    fixture.componentRef.setInput('hint', 'Gruppe auswählen');
    fixture.componentRef.setInput('name', 'Klasse 6');
    fixture.detectChanges();

    expect(shown('unit-set-hint')).toBe(true);
    expect(shown('unit-set-name')).toBe(false);

    fixture.componentRef.setInput('chosen', true);
    fixture.componentRef.setInput('name', 'Klasse 6');
    fixture.detectChanges();

    expect(shown('unit-set-hint')).toBe(false);
    expect(shown('unit-set-name')).toBe(true);
    expect(fixture.nativeElement.querySelector('[data-cy="unit-set-name"]').textContent).toBe('Klasse 6');
  });

  it('heads its list in a tab, with saving below the set and no title or "Schließen"', () => {
    const host = TestBed.createComponent(FrameHostComponent);
    host.detectChanges();
    const element: HTMLElement = host.nativeElement;

    expect(element.querySelector('.unit-set-heading')?.textContent).toBe('Aufgabengruppen');
    expect(element.querySelector('.unit-set-detail [data-cy="save"]')).not.toBeNull();
    expect(element.querySelector('[mat-dialog-title]')).toBeNull();
    expect(element.querySelector('[data-cy="unit-set-close"]')).toBeNull();
  });

  // As the workspace menu opened them before the workspace had tabs of its own
  describe('in a dialog', () => {
    let dialogRef: DeepMocked<MatDialogRef<unknown>>;
    let backdropClick: Subject<MouseEvent>;
    let keydownEvents: Subject<KeyboardEvent>;
    let host: ComponentFixture<FrameHostComponent>;

    beforeEach(() => {
      backdropClick = new Subject<MouseEvent>();
      keydownEvents = new Subject<KeyboardEvent>();
      dialogRef = createMock<MatDialogRef<unknown>>();
      dialogRef.backdropClick.mockReturnValue(backdropClick);
      dialogRef.keydownEvents.mockReturnValue(keydownEvents);
      TestBed.overrideProvider(MatDialogRef, { useValue: dialogRef });
      host = TestBed.createComponent(FrameHostComponent);
      host.detectChanges();
    });

    it('takes its heading as the title, and puts saving beside "Schließen"', () => {
      const element: HTMLElement = host.nativeElement;

      // else Material closes on Esc and on a click beside it before the page is asked
      expect(dialogRef.disableClose).toBe(true);
      expect(element.querySelector('[mat-dialog-title]')?.textContent).toBe('Aufgabengruppen');
      expect(element.querySelector('.unit-set-heading')).toBeNull();
      expect(element.querySelector('mat-dialog-actions [data-cy="save"]')).not.toBeNull();
      expect(element.querySelector('mat-dialog-actions [data-cy="unit-set-close"]')).not.toBeNull();
    });

    const triggers: [string, () => void][] = [
      ['"Schließen"', () => host.nativeElement.querySelector('[data-cy="unit-set-close"]').click()],
      ['Esc', () => keydownEvents.next(new KeyboardEvent('keydown', { key: 'Escape' }))],
      ['a click beside it', () => backdropClick.next(new MouseEvent('click'))]
    ];
    it.each(triggers.flatMap(([name, trigger]) => [true, false].map(answer => [name, answer, trigger] as const)))(
      'closes on %s only once the page may be left (%s)',
      fakeAsync((name: string, answer: boolean, trigger: () => void) => {
        host.componentInstance.answer = answer;

        trigger();
        flushMicrotasks();

        expect(dialogRef.close).toHaveBeenCalledTimes(answer ? 1 : 0);
      })
    );
  });
});
