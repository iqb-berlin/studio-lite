import { TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';
import { ReadOnlyReason, UnitLockNotice, UnitLockNoticeService } from './unit-lock-notice.service';

describe('UnitLockNoticeService', () => {
  let service: UnitLockNoticeService;
  let openUnit: WritableSignal<UnitLockNotice | null>;
  const opened: UnitLockNotice = { unitId: 7, unitKey: 'M7', opened: 'read-only' };
  const holder: UnitLockDto = {
    unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date('2026-12-08T09:00:00Z'), ownSession: false
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(UnitLockNoticeService);
    openUnit = signal<UnitLockNotice | null>(opened);
    service.showForOpenUnit(openUnit);
  });

  // Until it is known who edits the unit, it may turn out to be this tab, after a reload (#2467)
  it('should say what the workspace says of the unit opened only once it is opened', () => {
    expect(service.notice()).toBeNull();

    service.unitOpened(7);

    expect(service.notice()).toEqual(opened);
  });

  // The workspace still speaks of the unit before, until the one being opened is known
  it('should keep what it says of a unit other than the one opened to itself', () => {
    service.unitOpened(8);

    expect(service.notice()).toBeNull();
  });

  it('should say what was told before what the workspace says of the unit opened', () => {
    service.unitOpened(7);
    const told: UnitLockNotice = { unitId: 7, unitKey: 'M7', readOnly: 'read-only' };

    service.show(told);

    expect(service.notice()).toEqual(told);
  });

  // Whoever closed a band about the unit, or edited it, knows that it is only read (#2467)
  it('should say nothing of the unit opened once the band is taken away, until a unit is opened again', () => {
    service.unitOpened(7);
    service.show({ unitId: 7, unitKey: 'M7' });

    service.clear();
    expect(service.notice()).toBeNull();

    service.unitOpened(8);
    openUnit.set({ ...opened, unitId: 8, unitKey: 'M8' });
    expect(service.notice()).toEqual({ ...opened, unitId: 8, unitKey: 'M8' });
  });

  it('should say nothing more of the unit opened once its band is closed', () => {
    service.unitOpened(7);

    service.close();

    expect(service.notice()).toBeNull();
  });

  // a band about a unit left stays until it is closed: then the unit opened is still to be named
  it('should say what the workspace says of the unit opened once a band about a unit left is closed', () => {
    service.show({ unitId: 6, unitKey: 'M6', readOnly: 'read-only' });
    service.unitOpened(7);
    expect(service.notice()).toEqual({ unitId: 6, unitKey: 'M6', readOnly: 'read-only' });

    service.close();

    expect(service.notice()).toEqual(opened);
  });

  // "Bearbeiten" acts on the unit opened, and only while no one edits it (#2467)
  describe('the band offers "Bearbeiten"', () => {
    beforeEach(() => service.unitOpened(7));

    it('when it says the unit opened is only read', () => {
      expect(service.editOffered()).toBe(true);
    });

    // the band of the change says to click it (#2443)
    it('when it says a change made in the unit opened is not saved', () => {
      service.show({ unitId: 7, unitKey: 'M7', readOnly: 'read-only' });

      expect(service.editOffered()).toBe(true);
    });

    // and it says what it was told: of a unit left, nothing is said of whoever edits the unit opened
    it.each<[string, UnitLockNotice | null, UnitLockNotice]>([
      ['a unit left', { ...opened, opened: 'held', lock: holder }, { unitId: 6, unitKey: 'M6', readOnly: 'read-only' }],
      ['the unit opened, which another tab edits', { unitId: 7, unitKey: 'M7', opened: 'other-tab' },
        { unitId: 7, unitKey: 'M7', readOnly: 'other-tab' }],
      ['the unit opened, whose editing was taken from this tab', null, { unitId: 7, unitKey: 'M7' }]
    ])('not when it speaks of %s', (_, opening, told) => {
      if (opening) openUnit.set(opening);
      service.show(told);

      expect(service.notice()).toEqual(told);
      expect(service.editOffered()).toBe(false);
    });
  });

  // as the band of the unit opened says it, and offers "Bearbeiten" only while no one edits the unit (#2467)
  it.each<[string, ReadOnlyReason, UnitLockNotice, UnitLockNotice, boolean]>([
    ['another session edits it', 'read-only', { ...opened, opened: 'held', lock: holder }, {
      unitId: 7, unitKey: 'M7', readOnly: 'read-only', lock: holder
    }, false],
    ['another tab edits it', 'read-only', { ...opened, opened: 'other-tab' }, {
      unitId: 7, unitKey: 'M7', readOnly: 'other-tab'
    }, false],
    ['no other tab edits it any longer', 'other-tab', opened, {
      unitId: 7, unitKey: 'M7', readOnly: 'read-only'
    }, true]
  ])('should say why a change made in the unit opened is not saved as it is now: %s', (
    _,
    reason,
    now,
    shown,
    offered
  ) => {
    service.unitOpened(7);
    service.show({ unitId: 7, unitKey: 'M7', readOnly: reason });

    openUnit.set(now);

    expect(service.notice()).toEqual(shown);
    expect(service.editOffered()).toBe(offered);
  });

  // the unit is write-protected to them, whoever edits it
  it('should name no one when it says a change is not saved to someone who may not edit the unit', () => {
    service.unitOpened(7);
    openUnit.set({
      unitId: 7, unitKey: 'M7', opened: 'held', lock: holder
    });
    const change: UnitLockNotice = { unitId: 7, unitKey: 'M7', readOnly: 'no-access-level' };

    service.show(change);

    expect(service.notice()).toEqual(change);
  });
});
