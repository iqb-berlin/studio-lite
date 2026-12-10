import { Injectable, signal } from '@angular/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/**
 * Why a unit is shown only read, as the bar above the unit list says it: the user may not write in the workspace,
 * another tab of the browser edits the unit, or this tab has not started editing it (#87, #2408).
 */
export type ReadOnlyReason = 'no-access-level' | 'other-tab' | 'read-only';

/** A unit the band below the header names. */
export interface UnitLockNotice {
  unitId: number;
  unitKey: string;
  /** The lock of the session that edits the unit now, if any does, when its editing was taken from this tab (#2417). */
  lock?: UnitLockDto;
  /**
   * Set when a module changed the unit while it was only read, with why it was (#2443): what was changed is not
   * saved, and an editor without a reading mode of its own lets the user work on regardless.
   */
  readOnly?: ReadOnlyReason;
}

/**
 * What the band below the header says about a unit: that its editing was taken from this tab (#2417), or that a
 * change made in it is not saved, as it is only read (#2443). The workspace sets it, the shell shows it: the band
 * stays when the workspace is left, until it is closed or this tab edits a unit again.
 */
@Injectable({
  providedIn: 'root'
})
export class UnitLockNoticeService {
  private readonly noticeState = signal<UnitLockNotice | null>(null);
  readonly notice = this.noticeState.asReadonly();

  show(notice: UnitLockNotice): void {
    this.noticeState.set(notice);
  }

  clear(): void {
    this.noticeState.set(null);
  }
}
