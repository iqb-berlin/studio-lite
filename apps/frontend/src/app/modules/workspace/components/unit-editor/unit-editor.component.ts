import {
  Component, ElementRef, inject, ViewChild
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Subscription, takeUntil } from 'rxjs';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { toUnitDependencies } from '@studio-lite/shared-code';
import { ReportedDependencies, UnitDefinitionStore } from '../../classes/unit-definition-store';
import { RolePipe } from '../../pipes/role.pipe';
import { VeronaModuleDirective } from '../../../../directives/verona-module.directive';
import { TrackIframeActivityDirective } from '../../../../directives/track-iframe-activity.directive';
import { UnitLockService } from '../../services/unit-lock.service';
import { readSpecVersion } from '../../../../utils/spec-version.utils';
import { whenTrue } from '../../../../utils/when-true.utils';
import { ReadOnlyChanges } from '../../classes/read-only-changes';

/**
 * Hosts the EDITOR a unit names and keeps the definition store in step with what it reports.
 *
 * The editor is talked to in the spec version it declares: what the current spec dropped is still
 * sent to an older editor, which would otherwise report no change at all -- see
 * {@link legacyDefinitionReportPolicy}.
 */
@Component({
  selector: 'studio-lite-unit-editor',
  templateUrl: './unit-editor.component.html',
  styleUrls: ['./unit-editor.component.scss'],
  host: { class: 'unit-editor' },
  imports: [MatProgressSpinner, TrackIframeActivityDirective]
})
export class UnitEditorComponent extends VeronaModuleDirective {
  private readonly settingsLoaded$ = toObservable(this.workspaceService.settingsLoaded);

  private pendingStart = Subscription.EMPTY;

  /**
   * Starts the module once the open workspace's data is in: it carries the user's level, which goes to the
   * module as its role once, at the start. Started earlier, the module kept the role of a guest or of the
   * workspace before until a reload (#2379). Every start goes through here, and a later request replaces
   * one still waiting, so the module is started once. `UnitSchemerComponent` starts the schemer alike.
   */
  private startWhenWorkspaceLoaded(): void {
    this.pendingStart.unsubscribe();
    this.pendingStart = whenTrue(this.workspaceService.settingsLoaded, this.settingsLoaded$)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => this.sendUnitDefinition(this.workspaceService.selectedUnit$.getValue()));
  }

  @ViewChild('hostingIframe') hostingIframe!: ElementRef;
  // counts the input in the editor's frame
  @ViewChild(TrackIframeActivityDirective) private frameActivity?: TrackIframeActivityDirective;
  editorApiVersion = 1;
  private readonly unitLock = inject(UnitLockService);
  // whether the editor running was started for editing; it is started anew when that changes (#87)
  private startedForEditing: boolean | undefined;
  // what the editor reports of a unit only read, measured against what it was started with (#2443)
  private readonly readOnlyChanges = new ReadOnlyChanges();
  // whether the start command went out while the unit was only read; an editor started for editing runs on for a
  // while after the editing ended, and what it reports then belongs to the editing (#2417)
  private startedReadOnly = false;

  // Editor spec 4.0 dropped definitionReportPolicy together with voeGetDefinitionRequest: the editor
  // always reports the full definition from then on. EditorConfig is additionalProperties: false in
  // the current spec, so a strictly validating editor rejects a start command that still carries it.
  private static readonly DEFINITION_REPORT_POLICY_DROPPED_IN = 4;

  // Editors below that spec version may still read it, and the pre-4.0 default is 'on-demand' -- they
  // would wait for a voeGetDefinitionRequest that this app never sends, so no change would ever be
  // reported. Version detection below falls back to 2, keeping the property for anything unrecognized.
  private legacyDefinitionReportPolicy(): { definitionReportPolicy?: 'eager' } {
    return this.editorApiVersion < UnitEditorComponent.DEFINITION_REPORT_POLICY_DROPPED_IN ?
      { definitionReportPolicy: 'eager' } :
      {};
  }

  // Editor spec 5.0 writes the role in capitals: GUEST, COMMENTER, DEVELOPER, MAINTAINER, SUPER (#2065).
  private static readonly ROLE_IN_CAPITALS_FROM = 5;

  private role(): string {
    const role = new RolePipe().transform(this.unitLock.unitAccessLevel());
    return this.editorApiVersion >= UnitEditorComponent.ROLE_IN_CAPITALS_FROM ? role.toUpperCase() : role;
  }

  // Editor spec 4.0 added dependenciesToPlay and dependenciesToEdit to the definition report (#1602).
  private static readonly DEPENDENCIES_REPORTED_FROM = 4;

  /**
   * What the unit needs, as an editor that knows the lists reports it with a definition. A list it
   * leaves out says there is nothing; an older editor reports nothing at all, and the stored lists
   * stay as they are.
   */
  private reportedDependencies(
    msgData: { dependenciesToPlay?: unknown; dependenciesToEdit?: unknown }
  ): ReportedDependencies | undefined {
    if (this.editorApiVersion < UnitEditorComponent.DEPENDENCIES_REPORTED_FROM) return undefined;
    return {
      toPlay: toUnitDependencies(msgData.dependenciesToPlay),
      toEdit: toUnitDependencies(msgData.dependenciesToEdit)
    };
  }

  protected startSubscriptions(): void {
    this.subscribeForPostMessages();
    this.subscribeForSelectedUnitChange();
  }

  onSelectedUnitChange(): void {
    // until it is started on the unit now open, the editor reports the one before: that is not told (#2443)
    this.startedReadOnly = false;
    if (this.unitLoaded.getValue()) {
      this.unitLoaded.next(false);
      this.message = '';
      this.workspaceService
        .loadUnitProperties()
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe(() => {
          this.onLoadUnitProperties();
        });
    } else {
      this.renewSubscriptions();
    }
  }

  handleIncomingMessage(m: MessageEvent) {
    if (!this.acceptMessageFromModule(m)) return;
    const msgData = m.data;
    const msgType = msgData.type;
    switch (msgType) {
      case 'voeReadyNotification':
      case 'vo.FromAuthoringModule.ReadyNotification':
        if (msgType === 'voeReadyNotification') {
          const specVersion = readSpecVersion(msgData);
          this.editorApiVersion = specVersion !== undefined && specVersion >= 3 ? specVersion : 2;
        } else {
          this.editorApiVersion = 1;
        }
        this.startWhenWorkspaceLoaded();
        break;

      case 'voeDefinitionChangedNotification':
      case 'vo.FromAuthoringModule.ChangedNotification':
        // an editor without a role of its own -- spec 1 -- can be changed while the unit is only read (#87)
        if (msgData.sessionId === this.sessionId && this.unitLock.editing()) {
          if (this.editorApiVersion > 1) {
            if (msgData.unitDefinition) {
              this.unitStores
                .definitionStore()
                ?.setData(
                  msgData.variables,
                  msgData.unitDefinition,
                  typeof msgData.unitDefinitionType === 'string' ? msgData.unitDefinitionType : undefined,
                  this.reportedDependencies(msgData)
                );
              // } else { TODO: find solution for voeGetDefinitionRequest
              //   this.postMessageTarget.postMessage({
              //     type: 'voeGetDefinitionRequest',
              //     sessionId: this.sessionId
              //   }, '*');
            }
            if (msgData.sharedParameters) {
              this.sharedParameters = this.getMergedSharedParameters(msgData.sharedParameters);
            }
          } else {
            this.postMessageTarget?.postMessage(
              {
                type: 'vo.ToAuthoringModule.DataRequest',
                sessionId: this.sessionId
              },
              '*'
            );
          }
        } else if (msgData.sessionId === this.sessionId && this.startedReadOnly) {
          this.tellReadOnlyChange(msgData);
        }
        break;

      case 'vo.FromAuthoringModule.DataTransfer':
        if (msgData.sessionId === this.sessionId && this.unitLock.editing()) {
          this.unitStores
            .definitionStore()
            ?.setData(msgData.variables, msgData.unitDefinition);
        }
        break;

      default:
        // eslint-disable-next-line no-console
        console.warn(`processMessagePost ignored message: ${msgType}`);
        break;
    }
  }

  /**
   * A change the editor reports of a unit only read is not taken. An editor without a reading mode of its own lets
   * the user work on regardless, and the work is lost once editing starts: the user is told that it is not saved
   * (#2443). An editor of Verona 1 reports only that the unit changed, the definition comes on request.
   */
  private tellReadOnlyChange(msgData: { unitDefinition?: unknown }): void {
    const reported = this.editorApiVersion > 1 ? msgData.unitDefinition : null;
    // a report without a definition changes nothing, as it changes nothing while the unit is edited
    if (reported !== null && typeof reported !== 'string') return;
    if (this.readOnlyChanges.isChange(reported, this.frameActivity?.inputs() ?? 0)) {
      this.unitLock.showReadOnlyChange();
    }
  }

  private subscribeForVeronaModuleLoaded(): void {
    this.getVeronaModuleId(
      this.unitStores.propertiesStore(),
      'editor'
    )
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(editorId => this.showVeronaModule(
        this.forEditMode(editorId),
        'editor',
        () => this.startWhenWorkspaceLoaded()
      ));
  }

  /**
   * The editor is told its role only when it starts: one started for reading is started anew to edit
   * the unit, and the other way round, rather than trusted to take a new role from the next unit (#87).
   */
  private forEditMode(editorId: string): string {
    const editing = this.unitLock.editing();
    if (editing !== this.startedForEditing) this.lastVeronaModuleId = '';
    this.startedForEditing = editing;
    return editorId;
  }

  private onLoadUnitProperties() {
    this.subscribeForVeronaModuleLoaded();
  }

  postStore(unitDefinitionStore: UnitDefinitionStore): void {
    const unitDef = unitDefinitionStore.getData();
    if (this.postMessageTarget) {
      const definition = unitDef.definition ? unitDef.definition : '';
      this.startedReadOnly = !this.unitLock.editing();
      this.readOnlyChanges.restart(definition, this.frameActivity?.inputs() ?? 0);
      if (this.editorApiVersion === 1) {
        this.postMessageTarget.postMessage(
          {
            type: 'vo.ToAuthoringModule.DataTransfer',
            sessionId: this.sessionId,
            unitDefinition: definition
          },
          '*'
        );
      } else {
        this.postMessageTarget.postMessage(
          {
            type: 'voeStartCommand',
            sessionId: this.sessionId,
            editorConfig: {
              ...this.legacyDefinitionReportPolicy(),
              directDownloadUrl: this.backendService.getDirectDownloadLink(this.workspaceService.selectedWorkspaceId),
              role: this.role(),
              sharedParameters: this.sharedParameters
            },
            unitDefinition: definition,
            ...(unitDef.definitionType && { unitDefinitionType: unitDef.definitionType })
          },
          '*'
        );
      }
      this.unitLoaded.next(true);
    }
  }
}
