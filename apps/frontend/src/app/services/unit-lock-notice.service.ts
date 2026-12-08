import { Injectable, signal } from '@angular/core';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/** A unit whose editing was taken from this tab, as the band below the header names it (#2417). */
export interface UnitLockNotice {
  unitKey: string;
  /** The lock of the session that edits the unit now, if any does. */
  lock?: UnitLockDto;
}

/**
 * What the band below the header says about a unit whose editing was taken from this tab (#2417). The
 * workspace sets it, the shell shows it: the band stays when the workspace is left, until it is closed or
 * this tab edits a unit again.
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
