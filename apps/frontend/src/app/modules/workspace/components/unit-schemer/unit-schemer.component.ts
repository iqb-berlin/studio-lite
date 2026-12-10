import {
  Component, ElementRef, inject, ViewChild
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Subscription, takeUntil } from 'rxjs';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { toVariableInfoListV1 } from '@studio-lite/shared-code';
import { UnitSchemeStore } from '../../classes/unit-scheme-store';
import {
  UnitDefinitionDirective
} from '../../../../directives/unit-definition.directive';
import { VeronaModuleDirective } from '../../../../directives/verona-module.directive';
import { RolePipe } from '../../pipes/role.pipe';
import { TrackIframeActivityDirective } from '../../../../directives/track-iframe-activity.directive';
import { UnitLockService } from '../../services/unit-lock.service';
import { whenTrue } from '../../../../utils/when-true.utils';
import { ReadOnlyChanges } from '../../classes/read-only-changes';

/**
 * Hosts the SCHEMER a unit names -- where the coding scheme is built. It follows the definition
 * store as the editor does, because the scheme is written against the unit's variables and has to
 * see them change.
 */
@Component({
  selector: 'studio-lite-unit-schemer',
  templateUrl: './unit-schemer.component.html',
  styleUrls: ['./unit-schemer.component.scss'],
  host: { class: 'unit-schemer' },
  imports: [MatProgressSpinner, TrackIframeActivityDirective]
})
export class UnitSchemerComponent extends UnitDefinitionDirective {
  private readonly settingsLoaded$ = toObservable(this.workspaceService.settingsLoaded);

  private pendingStart = Subscription.EMPTY;

  /**
   * Starts the schemer once the open workspace's data is in, for the role it carries, as
   * `UnitEditorComponent` starts the editor: the two must not start under different conditions (#2379).
   */
  private startWhenWorkspaceLoaded(): void {
    this.pendingStart.unsubscribe();
    this.pendingStart = whenTrue(this.workspaceService.settingsLoaded, this.settingsLoaded$)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => this.sendScheme(this.workspaceService.selectedUnit$.getValue()));
  }

  @ViewChild('hostingIframe') hostingIframe!: ElementRef;
  // counts the input in the schemer's frame
  @ViewChild(TrackIframeActivityDirective) private frameActivity?: TrackIframeActivityDirective;
  private readonly unitLock = inject(UnitLockService);
  // whether the schemer running was started for editing; it is started anew when that changes (#87)
  private startedForEditing: boolean | undefined;
  // what the schemer reports of a unit only read, measured against what it was started with (#2443)
  private readonly readOnlyChanges = new ReadOnlyChanges();
  // whether the start command went out while the unit was only read; a schemer started for editing runs on for a
  // while after the editing ended, and what it reports then belongs to the editing (#2417)
  private startedReadOnly = false;

  protected startSubscriptions(): void {
    this.subscribeForPostMessages();
    this.subscribeForSelectedUnitChange();
    this.addSubscriptionForUnitDefinitionChanges();
  }

  onSelectedUnitChange(): void {
    // until it is started on the unit now open, the schemer reports the one before: that is not told (#2443)
    this.startedReadOnly = false;
    if (this.unitLoaded.getValue()) {
      this.unitLoaded.next(false);
      this.message = '';
      this.workspaceService
        .loadUnitProperties()
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe(() => this.onLoadUnitProperties());
    } else {
      this.renewSubscriptions();
    }
  }

  handleIncomingMessage(m: MessageEvent) {
    if (!this.acceptMessageFromModule(m)) return;
    const msgData = m.data;
    const msgType = msgData.type;
    switch (msgType) {
      case 'vosReadyNotification':
        this.postMessageTarget = m.source as Window;
        this.startWhenWorkspaceLoaded();
        break;

      case 'vosSchemeChangedNotification':
        if (msgData.sessionId === this.sessionId) {
          // the scheme of a unit only read is not taken, whatever the schemer reports (#87); that it is not saved,
          // the user is told, should the schemer have let them work on it (#2443)
          if (msgData.codingScheme && this.unitLock.editing()) {
            this.unitStores
              .schemeStore()
              ?.setData(msgData.codingScheme, msgData.codingSchemeType);
            // } else { TODO: find solution for vosGetSchemeRequest
            //   this.postMessageTarget.postMessage({
            //     type: 'vosGetSchemeRequest',
            //     sessionId: this.sessionId
            //   }, '*');
          } else if (this.startedReadOnly && !this.unitLock.editing() && typeof msgData.codingScheme === 'string' &&
            this.readOnlyChanges.isChange(msgData.codingScheme, this.frameActivity?.inputs() ?? 0)) {
            this.unitLock.showReadOnlyChange();
          }
          if (msgData.sharedParameters) {
            this.sharedParameters = this.getMergedSharedParameters(msgData.sharedParameters);
          }
        }
        break;

      default:
        // eslint-disable-next-line no-console
        console.warn(`processMessagePost ignored message: ${msgType}`);
        break;
    }
  }

  sendChangeData(): void {
    this.startWhenWorkspaceLoaded();
  }

  private sendScheme(unitId: number) {
    if (!unitId) {
      this.showNoModule(this.translateService.instant('workspace.unit-not-found'));
      return;
    }
    // from here on, what the schemer reports under the session of the unit before no longer counts (#2172)
    this.sessionId = VeronaModuleDirective.sessionIdOf(unitId);
    this.unitStores
      .loadSchemeStore(this.workspaceService.selectedWorkspaceId, unitId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(unitSchemeStore => {
        if (unitSchemeStore) {
          this.postStore(unitSchemeStore);
        } else {
          this.showNoModule(this.translateService.instant('workspace.coding-scheme-not-loaded'));
        }
      });
  }

  private subscribeForVeronaModuleLoaded(): void {
    this.getVeronaModuleId(
      this.unitStores.propertiesStore(),
      'schemer'
    )
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(schemerId => this.showVeronaModule(
        this.forEditMode(schemerId),
        'schemer',
        () => this.startWhenWorkspaceLoaded()
      ));
  }

  /** As the editor: started for reading, the schemer is started anew to edit the unit (#87). */
  private forEditMode(schemerId: string): string {
    const editing = this.unitLock.editing();
    if (editing !== this.startedForEditing) this.lastVeronaModuleId = '';
    this.startedForEditing = editing;
    return schemerId;
  }

  onLoadUnitProperties() {
    this.subscribeForVeronaModuleLoaded();
  }

  postStore(unitSchemeStore: UnitSchemeStore): void {
    const unitScheme = unitSchemeStore.getData();
    const variables =
      this.unitStores.definitionStore()?.getData().variables ||
      unitScheme.variables;
    if (this.postMessageTarget) {
      const scheme = unitScheme.scheme || '';
      this.startedReadOnly = !this.unitLock.editing();
      this.readOnlyChanges.restart(scheme, this.frameActivity?.inputs() ?? 0);
      this.postMessageTarget.postMessage(
        {
          type: 'vosStartCommand',
          sessionId: this.sessionId,
          schemerConfig: {
            definitionReportPolicy: 'eager',
            role: new RolePipe().transform(this.unitLock.unitAccessLevel()),
            directDownloadUrl: this.backendService.getDirectDownloadLink(this.workspaceService.selectedWorkspaceId),
            sharedParameters: this.sharedParameters
          },
          codingScheme: scheme,
          codingSchemeType: unitScheme.schemeType || '',
          // the schemer still reads only the VariableInfo 1.x spelling, and the editor's unsaved
          // list may come in 2.x (#1708)
          variables: toVariableInfoListV1(variables)
        },
        '*'
      );
      this.unitLoaded.next(true);
    }
  }
}
