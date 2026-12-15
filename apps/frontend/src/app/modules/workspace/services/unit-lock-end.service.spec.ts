import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { MatDialog, MatDialogState } from '@angular/material/dialog';
import {
  BehaviorSubject, of, Subject, Subscription, take
} from 'rxjs';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { UnitLockEndService } from './unit-lock-end.service';
import { HeartbeatService } from '../../../services/heartbeat.service';
import { UnitLockRefusal, WorkspaceBackendService } from './workspace-backend.service';
import { UnitLockService } from './unit-lock.service';
import { WorkspaceService } from './workspace.service';
import { UnitStoresService } from './unit-stores.service';
import { UnitLockDialogComponent } from '../components/unit-lock-dialog/unit-lock-dialog.component';
import { UnitLockNoticeService } from '../../../services/unit-lock-notice.service';

describe('UnitLockEndService', () => {
  const holder: UnitLockDto = {
    unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-07T11:00:00Z'), ownSession: false
  };
  let tabPassive: Subject<boolean>;
  let refusals: Subject<UnitLockRefusal>;
  let lost: Subject<UnitLockRefusal>;
  let unitLock: {
    editing: WritableSignal<boolean>;
    release: jest.Mock;
    refreshLocks: jest.Mock;
    noteRefused: jest.Mock;
    lost$: Subject<UnitLockRefusal>;
    unitKey: (unitId: number) => string;
  };
  let workspaceService: {
    selectedUnit$: BehaviorSubject<number>;
    saveUnitData: jest.Mock;
    showUnitAnew: jest.Mock;
    saving: WritableSignal<boolean>;
    whenSaved: jest.Mock;
  };
  let changed: WritableSignal<boolean>;
  let dialogClosed: Subject<unknown>;
  let closeDialog: jest.Mock;
  let dialogState: MatDialogState;
  let dialog: { open: jest.Mock; openDialogs: unknown[] };
  let watching: Subscription;

  const turnPassive = () => tabPassive.next(true);
  const turnActive = () => tabPassive.next(false);

  beforeEach(() => {
    tabPassive = new Subject();
    refusals = new Subject();
    lost = new Subject();
    unitLock = {
      editing: signal(true),
      release: jest.fn(() => of(true)),
      refreshLocks: jest.fn(),
      noteRefused: jest.fn(),
      lost$: lost,
      unitKey: unitId => ({ 6: 'M6', 7: 'M7' }[unitId] ?? '')
    };
    workspaceService = {
      selectedUnit$: new BehaviorSubject(7),
      saveUnitData: jest.fn(() => Promise.resolve(true)),
      showUnitAnew: jest.fn(),
      saving: signal(false),
      whenSaved: jest.fn(() => Promise.resolve())
    };
    changed = signal(false);
    dialogClosed = new Subject();
    dialogClosed.subscribe(() => {
      dialogState = MatDialogState.CLOSED;
    });
    // as a dialog's: closed once, and done; closed from outside, it answers nothing
    closeDialog = jest.fn(() => dialogClosed.next(undefined));
    dialog = {
      open: jest.fn(() => {
        dialogState = MatDialogState.OPEN;
        return { afterClosed: () => dialogClosed.pipe(take(1)), close: closeDialog, getState: () => dialogState };
      }),
      openDialogs: []
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: HeartbeatService, useValue: { tabPassive$: tabPassive } },
        { provide: WorkspaceBackendService, useValue: { lockRefusals$: refusals } },
        { provide: UnitLockService, useValue: unitLock },
        { provide: WorkspaceService, useValue: workspaceService },
        { provide: UnitStoresService, useValue: { changed } },
        { provide: MatDialog, useValue: dialog }
      ]
    });
    watching = TestBed.inject(UnitLockEndService).watch().subscribe();
  });

  afterEach(() => watching.unsubscribe());

  const dialogData = () => dialog.open.mock.calls.map(([component, config]) => {
    expect(component).toBe(UnitLockDialogComponent);
    return config.data;
  });

  // Measured in the tab that edits: another tab in use keeps the session, not the editing here (#2414).
  describe('when the tab has had no input for 30 minutes while the open unit is edited', () => {
    it('should give the lock back, show the unit for reading and say so', () => {
      turnPassive();

      expect(unitLock.release).toHaveBeenCalledWith(7);
      expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
      expect(dialogData()).toEqual([{ reason: 'expired' }]);
    });

    it('should keep editing when giving the lock back fails', () => {
      unitLock.release.mockReturnValue(of(false));

      turnPassive();

      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
      expect(dialog.open).not.toHaveBeenCalled();
    });

    it('should end the editing once for each time the tab turns passive', () => {
      turnPassive();
      dialogClosed.next(true);
      turnPassive();
      turnActive();
      turnPassive();

      expect(unitLock.release).toHaveBeenCalledTimes(2);
    });
  });

  // Saving unasked would store what the person may not have meant to keep (#2505).
  describe('when the tab has had no input for 30 minutes while changes to the open unit are unsaved', () => {
    beforeEach(() => changed.set(true));

    it('should ask whether to go on with them, saving nothing and keeping the lock meanwhile (#2505)', () => {
      turnPassive();

      expect(workspaceService.saveUnitData).not.toHaveBeenCalled();
      expect(unitLock.release).not.toHaveBeenCalled();
      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
      expect(dialogData()).toEqual([{ reason: 'unsaved', unitKey: 'M7' }]);
      expect(dialog.open.mock.calls[0][1].disableClose).toBe(true);
    });

    // a unit taken meanwhile is told at once, as when asking every minute (#2417)
    it('should ask for the locks when going on, and keep the lock and the changes', () => {
      turnPassive();
      dialogClosed.next('continue');

      expect(unitLock.refreshLocks).toHaveBeenCalled();
      expect(unitLock.release).not.toHaveBeenCalled();
      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
      expect(workspaceService.saveUnitData).not.toHaveBeenCalled();
    });

    it('should give the lock back and show the unit as it is stored when the changes are discarded', () => {
      turnPassive();
      dialogClosed.next('discard');

      expect(unitLock.release).toHaveBeenCalledWith(7);
      expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
      expect(workspaceService.saveUnitData).not.toHaveBeenCalled();
    });

    // going back in the browser closes it, and leaves the unit, with its changes, as it was
    it('should go on, asking for the locks, when the question is closed without an answer', () => {
      turnPassive();
      dialogClosed.next(undefined);

      expect(unitLock.refreshLocks).toHaveBeenCalled();
      expect(unitLock.release).not.toHaveBeenCalled();
      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
    });

    // the question on leaving the unit asks about the same changes; the lock stays, as while the question is open
    it('should not ask while another dialog is open, keeping the lock and the changes', () => {
      dialog.openDialogs.push({});

      turnPassive();

      expect(dialog.open).not.toHaveBeenCalled();
      expect(unitLock.release).not.toHaveBeenCalled();
      expect(workspaceService.saveUnitData).not.toHaveBeenCalled();
    });

    // taken by another session (#2417), or refused for the lock: the band or the refusal's dialog says why
    it('should close the question once the editing has ended otherwise', () => {
      turnPassive();
      TestBed.tick();

      expect(closeDialog).not.toHaveBeenCalled();

      unitLock.editing.set(false);
      TestBed.tick();

      expect(closeDialog).toHaveBeenCalledTimes(1);
      expect(unitLock.release).not.toHaveBeenCalled();
    });

    it('should close the question when the workspace is left', () => {
      turnPassive();
      watching.unsubscribe();

      expect(closeDialog).toHaveBeenCalledTimes(1);
    });

    // given back meanwhile, the lock would make the server refuse the save under way
    it('should wait for a save under way, and ask only about what it left unsaved', fakeAsync(() => {
      let saved: () => void = () => {};
      workspaceService.saving.set(true);
      workspaceService.whenSaved.mockReturnValue(new Promise<void>(resolve => {
        saved = resolve;
      }));

      turnPassive();
      flushMicrotasks();

      expect(dialog.open).not.toHaveBeenCalled();

      changed.set(false);
      saved();
      flushMicrotasks();

      expect(unitLock.release).toHaveBeenCalledWith(7);
      expect(dialogData()).toEqual([{ reason: 'expired' }]);
    }));

    // the refusal shows its own dialog: a question to go on would offer a unit another session holds
    it('should neither ask nor give the lock back once the save under way was refused for the lock', fakeAsync(() => {
      let saved: () => void = () => {};
      workspaceService.saving.set(true);
      workspaceService.whenSaved.mockReturnValue(new Promise<void>(resolve => {
        saved = resolve;
      }));

      turnPassive();
      unitLock.editing.set(false);
      saved();
      flushMicrotasks();

      expect(dialog.open).not.toHaveBeenCalled();
      expect(unitLock.release).not.toHaveBeenCalled();
      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();
    }));

    it('should ask again the next time the tab turns passive, after an answer or once the editing has ended', () => {
      turnPassive();
      dialogClosed.next('continue');
      turnActive();
      turnPassive();
      TestBed.tick();
      unitLock.editing.set(false);
      TestBed.tick();
      unitLock.editing.set(true);
      turnActive();
      turnPassive();

      expect(dialog.open).toHaveBeenCalledTimes(3);
      // the editing that ended closed the second only: what the stream replays is older than the editing again
      expect(closeDialog).toHaveBeenCalledTimes(1);
    });
  });

  it('should leave a unit that is only read as it is when the tab turns passive', () => {
    unitLock.editing.set(false);

    turnPassive();

    expect(unitLock.release).not.toHaveBeenCalled();
    expect(dialog.open).not.toHaveBeenCalled();
  });

  describe('when the server refuses a change for the lock', () => {
    it('should note the holder at once, name it, and then show the unit as it is stored', () => {
      refusals.next({ unitId: 7, lock: holder });

      expect(unitLock.noteRefused).toHaveBeenCalledWith(7, holder);
      expect(dialogData()).toEqual([{ reason: 'lost', lock: holder }]);
      expect(workspaceService.showUnitAnew).not.toHaveBeenCalled();

      dialogClosed.next(true);

      expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
    });

    it('should show one dialog for refusals that come while it is open', () => {
      refusals.next({ unitId: 7, lock: holder });
      refusals.next({ unitId: 7 });

      expect(unitLock.noteRefused).toHaveBeenCalledTimes(2);
      expect(dialog.open).toHaveBeenCalledTimes(1);
    });
  });

  // It used to learn so only when it saved, and what it had changed was lost by then (#2417).
  describe('when asking for the locks shows that the unit was taken from this tab', () => {
    const notice = () => TestBed.inject(UnitLockNoticeService).notice();

    it('should show the unit as it is stored, and name it and who edits it now in the band', () => {
      lost.next({ unitId: 7, lock: holder });

      expect(workspaceService.showUnitAnew).toHaveBeenCalledWith(7);
      expect(notice()).toEqual({ unitId: 7, unitKey: 'M7', lock: holder });
      expect(dialog.open).not.toHaveBeenCalled();
    });

    it('should keep the band until this tab edits a unit again', () => {
      lost.next({ unitId: 7 });
      unitLock.editing.set(false);
      TestBed.tick();

      expect(notice()).toEqual({ unitId: 7, unitKey: 'M7', lock: undefined });

      unitLock.editing.set(true);
      TestBed.tick();

      expect(notice()).toBeNull();
    });
  });
});
