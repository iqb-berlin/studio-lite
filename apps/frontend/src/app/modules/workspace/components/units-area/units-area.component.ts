import { AccessLevel } from '@studio-lite/shared-code';
import {
  Component, computed, Input, OnDestroy, OnInit
} from '@angular/core';
import { ActivatedRoute, PRIMARY_OUTLET, Router } from '@angular/router';
import {
  map, Subject, switchMap, takeUntil
} from 'rxjs';
import { AsyncPipe } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { WorkspaceService } from '../../services/workspace.service';
import { UnitLockService } from '../../services/unit-lock.service';
import { UnitLockEndService } from '../../services/unit-lock-end.service';
import { EditUnitButtonComponent } from '../edit-unit-button/edit-unit-button.component';
import { DeleteUnitButtonComponent } from '../delete-unit-button/delete-unit-button.component';
import { AddUnitButtonComponent } from '../add-unit-button/add-unit-button.component';
import { UnitSelectionComponent } from '../unit-selection/unit-selection.component';
import { UnitSaveButtonComponent } from '../unit-save-button/unit-save-button.component';
import { UnitEditModeComponent } from '../unit-edit-mode/unit-edit-mode.component';
import { ReadOnlyReason, UnitLockNoticeService } from '../../../../services/unit-lock-notice.service';
import { UnitEditStartService } from '../../services/unit-edit-start.service';
import { OpenUnitDirective } from '../../directives/open-unit.directive';

@Component({
  selector: 'studio-lite-units-area',
  templateUrl: './units-area.component.html',
  styleUrls: ['./units-area.component.scss'],
  imports: [UnitSaveButtonComponent, UnitEditModeComponent, UnitSelectionComponent,
    AddUnitButtonComponent, DeleteUnitButtonComponent, EditUnitButtonComponent, AsyncPipe, TranslateModule, MatIcon,
    MatTooltip, OpenUnitDirective]
})
export class UnitsAreaComponent implements OnInit, OnDestroy {
  /** The ladder, for the template's thresholds. */
  protected readonly AccessLevel = AccessLevel;
  @Input() selectedRouterLink!: number;
  @Input() navLinks!: string[];
  private ngUnsubscribe = new Subject<void>();

  /** Why the open unit is only read, said in the bar, and at more length in its tooltip. */
  readonly readOnlyHint = computed(() => UnitsAreaComponent.READ_ONLY_HINTS[this.unitLock.readOnlyReason()]);

  private static readonly READ_ONLY_HINTS: Record<ReadOnlyReason, { label: string; tooltip: string }> = {
    'no-access-level': { label: 'access-rights.no-access-level', tooltip: 'access-rights.no-access-level' },
    'other-tab': { label: 'unit-lock.other-tab', tooltip: 'unit-lock.other-tab-hint' },
    'read-only': { label: 'unit-lock.read-only', tooltip: 'unit-lock.read-only' }
  };

  constructor(
    public workspaceService: WorkspaceService,
    public unitLock: UnitLockService,
    private unitLockEnd: UnitLockEndService,
    private unitLockNotice: UnitLockNoticeService,
    private unitEditStart: UnitEditStartService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    // the editing of a unit may end without the user ending it, for as long as the workspace is open (#2386)
    this.unitLockEnd.watch()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe();
    // the units others edit are marked in the list without a click (#2406)
    this.unitLock.pollLocks()
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe();
    // the band below the header offers "Bearbeiten" as well, while the unit opened is only read (#2467)
    this.unitLockNotice.editAsked$
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => this.unitEditStart.start());
    this.route.params
      .pipe(
        map(params => {
          const unitParamKey = 'u';
          const unitParam = params[unitParamKey];
          const unitParamNum = unitParam ? Number(unitParam) : 0;
          return Number.isNaN(unitParamNum) ? 0 : unitParamNum;
        }),
        // the unit is shown once its locks are known: it opens as the session may change it -- for
        // editing, if the session still holds its lock after a reload (#87) -- and is loaded once.
        // The locks of the unit opened last count, not those of one left before they came.
        switchMap(unitId => this.unitLock.openUnit(unitId).pipe(map(() => unitId))),
        takeUntil(this.ngUnsubscribe)
      )
      .subscribe(unitId => {
        this.workspaceService.resetUnitData();
        this.workspaceService.selectedUnit$.next(unitId);
      });
  }

  ngOnDestroy(): void {
    if (!this.opensUnitOfThisWorkspace()) this.unitLock.leaveWorkspace();
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  /**
   * Whether the area goes because a unit of this workspace opens: the workspace without a unit and the one with
   * are two routes, and the way from one to the other builds the workspace anew. Opening the unit gives back the
   * locks of the others and keeps its own, which the session may still hold (#2485); given back on the way, the
   * unit opened for reading. The workspace is the one of the route the area was built for.
   */
  private opensUnitOfThisWorkspace(): boolean {
    const target = this.router.currentNavigation()?.finalUrl?.root.children[PRIMARY_OUTLET]?.segments ?? [];
    const [area, workspace, unit] = target.map(segment => segment.path);
    const thisWorkspace = this.route.snapshot.pathFromRoot
      .map(snapshot => snapshot.paramMap.get('ws'))
      .find(id => id);
    return area === 'a' && !!thisWorkspace && workspace === thisWorkspace && Number(unit) > 0;
  }
}
