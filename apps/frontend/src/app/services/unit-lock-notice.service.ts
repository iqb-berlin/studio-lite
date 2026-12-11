import {
  computed, Injectable, Signal, signal
} from '@angular/core';
import { Subject } from 'rxjs';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/**
 * Why a unit is shown only read, as the bar above the unit list says it: the user may not write in the workspace,
 * another tab of the browser edits the unit, or this tab has not started editing it (#87, #2408).
 */
export type ReadOnlyReason = 'no-access-level' | 'other-tab' | 'read-only';

/**
 * Why a unit opened is only read to someone who may edit it (#2467): no one edits it yet, another tab of the browser
 * edits it, or another session does.
 */
export type OpenedReadOnly = 'read-only' | 'other-tab' | 'held';

/** A unit the band below the header names. */
export interface UnitLockNotice {
  unitId: number;
  unitKey: string;
  /**
   * The lock of the session that edits the unit now, if any does: when its editing was taken from this tab (#2417),
   * or when the unit opened is only read since that session edits it (#2467), also once a change made in it is not
   * saved.
   */
  lock?: UnitLockDto;
  /**
   * Set when a module changed the unit while it was only read, with why it was (#2443): what was changed is not
   * saved, and an editor without a reading mode of its own lets the user work on regardless.
   */
  readOnly?: ReadOnlyReason;
  /** Set for the unit opened, while it is only read to someone who may edit it, with why it is (#2467). */
  opened?: OpenedReadOnly;
}

/**
 * What the band below the header says about a unit: that its editing was taken from this tab (#2417), or that a
 * change made in it is not saved, as it is only read (#2443). The workspace tells it, the shell shows it: the band
 * stays when the workspace is left, until it is closed or this tab edits a unit again.
 *
 * Told nothing, the band says of the unit opened that it is only read, to someone who may edit it (#2467): on every
 * page of the unit, as the pages the studio builds take no input then, and neither does an editor or a schemer
 * that keeps to its reading mode, so that nothing else would say so. Its "Bearbeiten" asks the workspace to start
 * the editing. It goes once the unit is edited, or a band about it closed, until another unit is opened: whoever
 * has just edited the unit, or closed a band about it, knows.
 */
@Injectable({
  providedIn: 'root'
})
export class UnitLockNoticeService {
  private readonly toldState = signal<UnitLockNotice | null>(null);
  // what the workspace says of the unit opened; the workspace is loaded later, and its services are not to be
  // loaded with the shell
  private readonly openUnitSource = signal<Signal<UnitLockNotice | null>>(signal(null));
  // the unit opened last whose band has not gone yet; 0 for none
  private readonly openedUnitId = signal(0);
  private readonly editAskedSubject = new Subject<void>();
  /** "Bearbeiten" was clicked in the band. */
  readonly editAsked$ = this.editAskedSubject.asObservable();

  readonly notice = computed<UnitLockNotice | null>(() => {
    const told = this.toldState();
    const opened = this.openUnitSource()();
    // a change made in the unit opened, by someone who may edit it, is not saved: the band says why the unit is only
    // read now, as the band of the unit opened does -- whoever edits it, or another tab --, and offers "Bearbeiten"
    // only while no one does (#2467)
    if (told?.readOnly && told.readOnly !== 'no-access-level' && opened?.opened && opened.unitId === told.unitId) {
      return {
        unitId: told.unitId,
        unitKey: told.unitKey,
        readOnly: opened.opened === 'other-tab' ? 'other-tab' : 'read-only',
        ...(opened.lock && { lock: opened.lock })
      };
    }
    if (told) return told;
    return opened && opened.unitId === this.openedUnitId() ? opened : null;
  });

  /**
   * Whether the band offers "Bearbeiten": it names the unit opened, which no one edits (#2467), also once it says
   * that a change made in that unit is not saved (#2443).
   */
  readonly editOffered = computed(() => {
    const shown = this.notice();
    const opened = this.openUnitSource()();
    return !!shown && opened?.opened === 'read-only' && opened.unitId === shown.unitId &&
      (shown.opened === 'read-only' || shown.readOnly === 'read-only');
  });

  show(notice: UnitLockNotice): void {
    this.toldState.set(notice);
  }

  /** Takes the band away, and that of the unit opened until another unit is opened. */
  clear(): void {
    this.toldState.set(null);
    this.openedUnitId.set(0);
  }

  /**
   * Closes the band, as its cross does. Was it about the unit opened, that unit's band stays away until another unit
   * is opened; was it about a unit left before, the band of the unit opened shows: nothing was said of that one yet.
   */
  close(): void {
    const closed = this.notice();
    this.toldState.set(null);
    if (closed?.unitId === this.openedUnitId()) this.openedUnitId.set(0);
  }

  /** Says, for as long as the workspace holds it, what the band says of the unit opened. */
  showForOpenUnit(source: Signal<UnitLockNotice | null>): void {
    this.openUnitSource.set(source);
  }

  /** A unit was opened, once it is known who edits it. */
  unitOpened(unitId: number): void {
    this.openedUnitId.set(unitId);
  }

  askToEdit(): void {
    this.editAskedSubject.next();
  }
}
