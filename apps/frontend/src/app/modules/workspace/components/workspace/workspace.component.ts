import {
  ActivatedRoute, NavigationEnd, Router
} from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  Component, computed, effect, OnDestroy, OnInit, signal, untracked
} from '@angular/core';
import { UserWorkspaceFullDto } from '@studio-lite-lib/api-dto';
import {
  EMPTY, filter, Observable, Subject, switchMap, take, takeUntil, takeWhile
} from 'rxjs';
import { toObservable } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { AccessLevel, compareText } from '@studio-lite/shared-code';
import { ModuleService } from '../../../../services/module.service';
import { AppService } from '../../../../services/app.service';
import { BackendService as AppBackendService } from '../../../../services/backend.service';
import { NO_RIGHTS_HOLDER, WorkspaceService } from '../../services/workspace.service';
import { UnitDataAreaComponent } from '../unit-data-area/unit-data-area.component';
import { UnitsAreaComponent } from '../units-area/units-area.component';
import { SplitterPaneComponent } from '../../../splitter/components/splitter-pane/splitter-pane.component';
import { SplitterComponent } from '../../../splitter/components/splitter/splitter.component';
import { RoutingHelperService, UNIT_ROUTE_PATH } from '../../services/routing-helper.service';
import { FilterHiddenTabsPipe } from '../../../../pipes/filter-hidden-tabs.pipe';
import { workspaceTabsFor } from '../../utils/workspace-tabs.utils';

/**
 * The workspace itself: the unit list on one side and, on the other, the views of the selected unit or,
 * while none is, those of the workspace -- split by a draggable gutter.
 *
 * The views of a unit -- properties, editor, preview, schemer, comments, notes -- are tabs over two router
 * outlets: a tab can be pinned beside another, which is what "duplicable" means, so a unit can be
 * edited and previewed at once. Which of them a workspace offers is part of its settings, and the
 * hidden ones are filtered out of the tab bar. The workspace's own views, as its overview, take the
 * first outlet while no unit is open; which of them a user has follows the rights in the workspace.
 */
@Component({
  selector: 'studio-lite-workspace',
  templateUrl: './workspace.component.html',
  styleUrls: ['./workspace.component.scss'],
  imports: [SplitterComponent, SplitterPaneComponent, UnitsAreaComponent, UnitDataAreaComponent, FilterHiddenTabsPipe]
})
export class WorkspaceComponent implements OnInit, OnDestroy {
  uploadProcessId = '';
  navTabs: { name: string; duplicable: boolean }[] = [
    { name: 'properties', duplicable: false },
    { name: 'metadata', duplicable: true },
    { name: 'editor', duplicable: true },
    { name: 'preview', duplicable: true },
    { name: 'schemer', duplicable: true },
    { name: 'comments', duplicable: true },
    { name: 'notes', duplicable: true }
  ];

  /** The workspace's own views the user has, shown while no unit is open. */
  readonly workspaceTabs = computed(() => workspaceTabsFor(
    this.workspaceService.userAccessLevel(),
    this.workspaceService.workspaceGroupAdmin()
  ));

  navLinks = this.navTabs.map(link => link.name);
  selectedRouterLink = -1;
  pinnedNavTab: { name: string; duplicable: boolean }[] = [];
  secondaryRoutingOutlet = 'secondary';
  routingOutlet = 'primary';
  private ngUnsubscribe = new Subject<void>();
  private userId = 0;
  private readonly settingsSaving$: Observable<boolean>;
  private readonly unitRouteState = signal<ActivatedRoute | null>(null);
  /** The route of the unit open, whose tabs show; `null` while the workspace's own tabs show. */
  readonly unitRoute = this.unitRouteState.asReadonly();
  readonly unitOpen = computed(() => this.unitRoute() !== null);
  /** The route the tabs lead from: the unit's while one is open, else the workspace's. */
  readonly tabLinkBase = computed(() => this.unitRoute() ?? this.route);
  /** The workspace's own tab open, by its path; `null` while a unit is open. */
  private readonly workspaceTabOpen = signal<string | null>(null);

  constructor(
    public appService: AppService,
    public workspaceService: WorkspaceService,
    private route: ActivatedRoute,
    private router: Router,
    private appBackendService: AppBackendService,
    private moduleService: ModuleService,
    private snackBar: MatSnackBar,
    private translateService: TranslateService

  ) {
    this.uploadProcessId = Math.floor(Math.random() * 20000000 + 10000000).toString();
    this.workspaceService.workspaceSettings = {
      defaultEditor: '',
      defaultPlayer: '',
      defaultSchemer: '',
      unitGroups: [],
      stableModulesOnly: true
    };
    this.workspaceService.setSettingsLoaded(false);
    this.settingsSaving$ = toObservable(this.workspaceService.settingsSaving);
    // A tab the user has no right to, called by its address, gives way to the overview once the rights are
    // known: a guard runs before the workspace asks for them. A workspace that failed to load leaves a guest.
    effect(() => {
      const tab = this.workspaceTabOpen();
      if (!tab || !this.workspaceService.settingsLoaded()) return;
      if (this.workspaceTabs().some(allowed => allowed.name === tab)) return;
      untracked(() => this.router.navigate(['overview'], { relativeTo: this.route, replaceUrl: true }));
    });
  }

  ngOnInit(): void {
    this.workspaceService.resetUnitList([]);
    const workspaceKey = 'ws';
    const workspaceId = Number(this.route.snapshot.params[workspaceKey]);
    this.userId = this.appService.authData.userId;
    const held = this.workspaceService.rightsHeldFor();
    if (held.workspaceId !== workspaceId || held.userId !== this.userId) {
      // the rights in the workspace before, or of the user logged out before, stood until this one's had
      // arrived, and for good if they did not (#2379); the same user entering the same workspace again keeps
      // them meanwhile
      this.forgetHeldWorkspace();
    }
    this.workspaceService.selectedWorkspaceId = workspaceId;
    if (this.userId === 0) {
      this.appService.authDataChanged
        .pipe(
          takeUntil(this.ngUnsubscribe),
          takeWhile(() => this.userId === 0)
        )
        .subscribe(authData => {
          if (authData.userId !== 0) {
            this.fetchUserWorkspaceDataForUser();
            this.userId = authData.userId;
          }
        });
    } else {
      this.fetchUserWorkspaceDataForUser();
    }
    // a tab pinned in another workspace does not come back in this one
    this.workspaceService.setPinnedTab(null);
    this.router.events
      .pipe(
        takeUntil(this.ngUnsubscribe),
        filter(event => event instanceof NavigationEnd))
      .subscribe(event => {
        const url = (event as NavigationEnd).url;
        this.followRoute(url);
      });
    this.followRoute(this.router.routerState.snapshot.url);
  }

  /** Takes the index of the unit's tab selected, for the next unit to open with; the workspace's do not count. */
  onSelectedTabChange(index: number): void {
    if (this.unitOpen()) this.selectedRouterLink = index;
  }

  private fetchUserWorkspaceDataForUser(): void {
    // Saved with another profile, the settings leave the open unit, and the workspace is built anew while
    // they are being saved. Asked for meanwhile, the server could answer with the ones before (#2243). So the
    // request waits for a save under way, and a save that begins before the answer drops it and asks again.
    this.settingsSaving$.pipe(
      switchMap(saving => (saving ? EMPTY : this.appBackendService.getUserWorkspaceData(
        this.workspaceService.selectedWorkspaceId,
        this.appService.authData.userId
      ))),
      take(1),
      takeUntil(this.ngUnsubscribe)
    ).subscribe(
      wResponse => {
        if (wResponse) {
          this.initWorkspace(wResponse);
        } else {
          // the defaults are all the settings there are: what waits for them must not wait forever,
          // and it goes on with no rights in the workspace, not with those of one before (#2379)
          this.forgetHeldWorkspace();
          this.workspaceService.setSettingsLoaded(true);
          this.snackBar.open(
            this.translateService.instant('workspace.workspace-not-loaded'),
            this.translateService.instant('error'),
            { duration: 3000 }
          );
        }
      }
    );
  }

  private followRoute(url: string): void {
    const child = this.route.firstChild;
    const unitRoute = child?.routeConfig?.path === UNIT_ROUTE_PATH ? child : null;
    this.unitRouteState.set(unitRoute);
    this.workspaceTabOpen.set(unitRoute ? null : child?.routeConfig?.path ?? null);
    const secondaryOutletTab = RoutingHelperService
      .getSecondaryOutlet(url, this.routingOutlet, this.secondaryRoutingOutlet);
    this.pinnedNavTab = secondaryOutletTab ? [{ name: secondaryOutletTab, duplicable: true }] : [];
    // the workspace's own tabs have no pinned one: the unit's rests meanwhile
    if (unitRoute) this.workspaceService.setPinnedTab(secondaryOutletTab);
  }

  private initWorkspace(workspace: UserWorkspaceFullDto): void {
    this.workspaceService.selectedWorkspaceName = `${workspace.groupName}: ${workspace.name}`;
    this.workspaceService.setWorkspaceGroupName(workspace.groupName ?? '');
    this.workspaceService.groupId = workspace.groupId || 0;
    this.workspaceService.setDropBox(workspace.dropBoxId, workspace.dropBoxName);
    this.appService.appConfig.setPageTitle(this.workspaceService.selectedWorkspaceName);
    if (workspace.settings) {
      // The unit list asks for the groups itself, and its answer may be here already. Replaced by
      // the stored settings, the group select was empty, or listed only the groups added by hand,
      // in the order they were added (#1872). The stored ones stand in until that answer comes.
      const loadedGroups = this.workspaceService.workspaceSettings.unitGroups;
      this.workspaceService.workspaceSettings = {
        ...workspace.settings,
        unitGroups: loadedGroups?.length ?
          loadedGroups :
          [...workspace.settings.unitGroups || []].sort(compareText)
      };
    }
    // before the workspace counts as loaded: the editor and the schemer wait for that to send the role (#2379)
    this.workspaceService.setUserAccessLevel(workspace.userAccessLevel);
    this.workspaceService.isWorkspaceGroupAdmin =
      this.appService.isWorkspaceGroupAdmin(this.workspaceService.selectedWorkspaceId);
    this.workspaceService.setRightsHeldFor({
      userId: this.appService.authData.userId, workspaceId: this.workspaceService.selectedWorkspaceId
    });
    // stored or not, the settings are now the workspace's own, not the defaults it was entered with
    this.workspaceService.setSettingsLoaded(true);
    this.workspaceService.setWorkspaceGroupStates();
    this.workspaceService.loadRichNoteTags();
    this.moduleService.loadList();
  }

  ngOnDestroy(): void {
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
    // The settings stay in the service, but they count as loaded only while this workspace is open: the
    // hidden-route guard took them for current when the workspace was opened again later (#2223).
    this.workspaceService.setSettingsLoaded(false);
  }

  /**
   * Forgets the rights and what the overview names, as they were held for another workspace or user: they
   * stood until this one's had arrived, and for good if they did not.
   */
  private forgetHeldWorkspace(): void {
    this.workspaceService.setUserAccessLevel(AccessLevel.Guest);
    this.workspaceService.isWorkspaceGroupAdmin = false;
    this.workspaceService.setRightsHeldFor(NO_RIGHTS_HOLDER);
    this.workspaceService.setWorkspaceGroupName('');
    this.workspaceService.setDropBox(null, undefined);
  }
}
