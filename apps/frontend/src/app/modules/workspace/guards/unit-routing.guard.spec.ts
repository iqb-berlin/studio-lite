import {
  BehaviorSubject, firstValueFrom, Observable, of
} from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { createMock, DeepMocked } from '@golevelup/ts-jest';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { UnitRoutingCanDeactivateGuard } from './unit-routing.guard';
import { WorkspaceService } from '../services/workspace.service';
import { UnitStoresService } from '../services/unit-stores.service';
import { ConfirmDialogData } from '../models/confirm-dialog.interface';
import { UnitLockService } from '../services/unit-lock.service';

type DialogResult = false | 'NO' | 'YES' | 'MAYBE' | null | undefined;

type DialogConfig = {
  width?: string;
  data?: ConfirmDialogData;
};

type DialogRefLike = {
  afterClosed: () => Observable<DialogResult>;
};

describe('UnitRoutingCanDeactivateGuard', () => {
  let guard: UnitRoutingCanDeactivateGuard;
  let confirmDialog: { open: jest.Mock<DialogRefLike, [unknown, DialogConfig]> };
  let snackBar: { open: jest.Mock<void, [string, string, { duration: number }]> };
  let workspaceService: {
    isValidFormKey: BehaviorSubject<boolean>;
    unitKeyRefused: jest.Mock<boolean, []>;
    saveUnitData: jest.Mock<Promise<boolean>, []>;
    saving: jest.Mock<boolean, []>;
    whenSaved: jest.Mock<Promise<void>, []>;
  };
  let unitStores: DeepMocked<UnitStoresService>;
  const unitLock = { editsShownUnit: jest.fn<boolean, []>() };
  let translateService: { instant: jest.Mock<string, [string]> };

  const createDialogRef = (result: DialogResult): DialogRefLike => ({
    afterClosed: () => of(result)
  });

  const isObservable = (value: unknown): value is Observable<boolean> => {
    if (!value || typeof value !== 'object') return false;
    return 'subscribe' in value;
  };

  const isPromise = (value: unknown): value is Promise<boolean> => {
    if (!value || typeof value !== 'object') return false;
    return 'then' in value;
  };

  const getResult = async (): Promise<boolean> => {
    const result = guard.canDeactivate();
    if (typeof result === 'boolean') return result;
    if (isObservable(result)) return firstValueFrom(result);
    if (isPromise(result)) return result;
    return false;
  };

  beforeEach(() => {
    confirmDialog = {
      open: jest.fn()
    };
    snackBar = {
      open: jest.fn()
    };
    unitLock.editsShownUnit.mockReturnValue(true);
    workspaceService = {
      isValidFormKey: new BehaviorSubject<boolean>(true),
      unitKeyRefused: jest.fn(() => false),
      saveUnitData: jest.fn(async () => true),
      saving: jest.fn(() => false),
      whenSaved: jest.fn(async () => undefined)
    };
    unitStores = createMock<UnitStoresService>();
    unitStores.changed.mockReturnValue(true);
    translateService = {
      instant: jest.fn((key: string) => key)
    };

    guard = new UnitRoutingCanDeactivateGuard(
      confirmDialog as unknown as MatDialog,
      snackBar as unknown as MatSnackBar,
      workspaceService as unknown as WorkspaceService,
      unitStores,
      translateService as unknown as TranslateService,
      unitLock as unknown as UnitLockService
    );
  });

  it('allows navigation when nothing changed', async () => {
    unitStores.changed.mockReturnValue(false);

    await expect(getResult()).resolves.toBe(true);
    expect(confirmDialog.open).not.toHaveBeenCalled();
  });

  // whoever only reads the unit has nothing to save (#87); a unit left already has nothing left (#2385)
  it('allows navigation when the unit is only read, or already left for the next one', async () => {
    unitLock.editsShownUnit.mockReturnValue(false);

    await expect(getResult()).resolves.toBe(true);
    expect(confirmDialog.open).not.toHaveBeenCalled();
  });

  it('returns false when dialog result is false', async () => {
    confirmDialog.open.mockReturnValue(createDialogRef(false));

    await expect(getResult()).resolves.toBe(false);
  });

  it('returns true when dialog result is NO', async () => {
    confirmDialog.open.mockReturnValue(createDialogRef('NO'));

    await expect(getResult()).resolves.toBe(true);
  });

  it('saves and returns true when dialog result is YES and save succeeds', async () => {
    confirmDialog.open.mockReturnValue(createDialogRef('YES'));
    workspaceService.saveUnitData.mockResolvedValue(true);

    await expect(getResult()).resolves.toBe(true);
    expect(workspaceService.saveUnitData).toHaveBeenCalledTimes(1);
    expect(snackBar.open).toHaveBeenCalledWith(
      'workspace.unit-saved',
      '',
      { duration: 1000 }
    );
  });

  it('saves and returns false when dialog result is YES and save fails', async () => {
    confirmDialog.open.mockReturnValue(createDialogRef('YES'));
    workspaceService.saveUnitData.mockResolvedValue(false);

    await expect(getResult()).resolves.toBe(false);
    expect(workspaceService.saveUnitData).toHaveBeenCalledTimes(1);
    expect(snackBar.open).toHaveBeenCalledWith(
      'workspace.unit-not-saved',
      '',
      { duration: 1000 }
    );
  });

  it('returns false for unexpected dialog results', async () => {
    confirmDialog.open.mockReturnValue(createDialogRef('MAYBE'));

    await expect(getResult()).resolves.toBe(false);
  });

  describe('while a save is under way (#2434)', () => {
    let saveDone: () => void;

    beforeEach(() => {
      workspaceService.saving.mockReturnValue(true);
      workspaceService.whenSaved.mockReturnValue(new Promise<void>(resolve => { saveDone = resolve; }));
      confirmDialog.open.mockReturnValue(createDialogRef('NO'));
    });

    it('waits for the save and then lets through without asking about what it saved', async () => {
      const result = getResult();
      await Promise.resolve();
      expect(confirmDialog.open).not.toHaveBeenCalled();

      unitStores.changed.mockReturnValue(false);
      saveDone();

      await expect(result).resolves.toBe(true);
      expect(confirmDialog.open).not.toHaveBeenCalled();
    });

    it('asks only once the save is done, when something is still unsaved then', async () => {
      const result = getResult();
      await Promise.resolve();
      expect(confirmDialog.open).not.toHaveBeenCalled();

      saveDone();

      await expect(result).resolves.toBe(true);
      expect(confirmDialog.open).toHaveBeenCalledTimes(1);
    });
  });

  // #2127: a key that only breaks the format rules is warned about and stays savable, as with the
  // save button (#1842); only a refused key -- taken, too long or empty -- blocks saving
  it.each([false, true])('warns about an invalid key and blocks saving it if refused: %s', async refused => {
    workspaceService.isValidFormKey.next(false);
    workspaceService.unitKeyRefused.mockReturnValue(refused);
    confirmDialog.open.mockReturnValue(createDialogRef('NO'));

    await getResult();

    expect(confirmDialog.open).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: expect.objectContaining({ warning: true, confirmButtonDisabled: refused })
      })
    );
  });
});
