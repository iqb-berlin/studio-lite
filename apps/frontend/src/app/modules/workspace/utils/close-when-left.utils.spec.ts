import { fakeAsync, flush } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { LeavableDialog } from '../guards/leave-dialog.guard';
import { closeWhenLeft } from './close-when-left.utils';

// Material closed the dialogs on Esc and a click beside them and dropped what was unsaved (#2501)
describe('closeWhenLeft', () => {
  const dialogAnswering = (mayLeave: boolean) => {
    const backdropClick = new Subject<MouseEvent>();
    const keydownEvents = new Subject<KeyboardEvent>();
    const closing = new Subject<void>();
    const canLeave = jest.fn(() => Promise.resolve(mayLeave));
    const close = jest.fn(() => closing.next());
    // a plain object: a createMock keeps the first value read of disableClose, which the function sets
    const dialogRef = {
      disableClose: false,
      componentInstance: { canLeave },
      backdropClick: () => backdropClick,
      keydownEvents: () => keydownEvents,
      beforeClosed: () => closing,
      close
    } as unknown as MatDialogRef<LeavableDialog>;
    closeWhenLeft(dialogRef);
    return {
      dialogRef, backdropClick, keydownEvents, canLeave, close
    };
  };

  it('leaves Esc and a click beside the dialog to the dialog itself', () => {
    const { dialogRef } = dialogAnswering(true);

    expect(dialogRef.disableClose).toBe(true);
  });

  it('closes on Esc when the dialog may be left', fakeAsync(() => {
    const { keydownEvents, close } = dialogAnswering(true);

    keydownEvents.next(new KeyboardEvent('keydown', { key: 'Escape' }));
    flush();

    expect(close).toHaveBeenCalledTimes(1);
  }));

  it('closes on a click beside it when the dialog may be left', fakeAsync(() => {
    const { backdropClick, close } = dialogAnswering(true);

    backdropClick.next(new MouseEvent('click'));
    flush();

    expect(close).toHaveBeenCalledTimes(1);
  }));

  it('stays open when the user keeps the changes', fakeAsync(() => {
    const {
      keydownEvents, backdropClick, canLeave, close
    } = dialogAnswering(false);

    keydownEvents.next(new KeyboardEvent('keydown', { key: 'Escape' }));
    flush();
    backdropClick.next(new MouseEvent('click'));
    flush();

    expect(canLeave).toHaveBeenCalledTimes(2);
    expect(close).not.toHaveBeenCalled();
  }));

  it('asks nothing more once it closes', fakeAsync(() => {
    const { keydownEvents, canLeave } = dialogAnswering(true);
    keydownEvents.next(new KeyboardEvent('keydown', { key: 'Escape' }));
    flush();

    keydownEvents.next(new KeyboardEvent('keydown', { key: 'Escape' }));
    flush();

    expect(canLeave).toHaveBeenCalledTimes(1);
  }));

  it('asks nothing on other keys', fakeAsync(() => {
    const { keydownEvents, canLeave } = dialogAnswering(true);

    keydownEvents.next(new KeyboardEvent('keydown', { key: 'Enter' }));
    flush();

    expect(canLeave).not.toHaveBeenCalled();
  }));
});
