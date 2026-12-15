import { Directive, Input } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpParams } from '@angular/common/http';
import { switchMap } from 'rxjs/operators';
import { Subject, takeUntil } from 'rxjs';
import { WorkspaceService } from '../services/workspace.service';
import { WorkspaceBackendService } from '../services/workspace-backend.service';
import { RoutingHelperService } from '../services/routing-helper.service';

@Directive()
export abstract class SelectUnitDirective {
  @Input() selectedRouterLink!: number;
  @Input() navLinks!: string[];

  abstract workspaceService: WorkspaceService;
  abstract router: Router;
  abstract route: ActivatedRoute;

  abstract ngUnsubscribe: Subject<void>;

  abstract backendService: WorkspaceBackendService;

  secondaryRoutingOutlet: string = 'secondary';
  routingOutlet: string = 'primary';

  updateUnitList(unitToSelect?: number): void {
    this.backendService.getUnitGroups(this.workspaceService.selectedWorkspaceId)
      .pipe(
        takeUntil(this.ngUnsubscribe),
        switchMap(groups => {
          this.workspaceService.workspaceSettings.unitGroups = groups;
          let queryParams = new HttpParams();
          queryParams = queryParams
            .append('targetWorkspaceId', this.workspaceService.selectedWorkspaceId)
            .append('withLastSeenCommentTimeStamp', true);
          return this.backendService.getUnitList(this.workspaceService.selectedWorkspaceId, queryParams);
        })
      )
      .subscribe(units => {
        this.workspaceService.resetUnitList(units);
        this.workspaceService.hasDroppedUnits = units
          .some(unit => unit.targetWorkspaceId === this.workspaceService.selectedWorkspaceId);
        if (unitToSelect) this.selectUnit(unitToSelect);
        // the unit open is gone; a page of the workspace's own, such as the unit groups, has none and stays
        if (units.length === 0 && this.unitOpen()) {
          this.workspaceService.selectedUnit$.next(0);
          this.router.navigate([`/a/${this.workspaceService.selectedWorkspaceId}`]);
        }
      });
  }

  async selectUnit(unitId?: number): Promise<boolean> {
    if (unitId) {
      const selectedTab = this.selectedRouterLink;
      const routeSuffix = selectedTab >= 0 ? `/${this.navLinks[selectedTab]}` : '';
      // from the workspace's own tabs, whose address has no pinned tab, the one pinned last comes back
      const secondaryOutletTab = RoutingHelperService.getSecondaryOutlet(
        this.router.routerState.snapshot.url,
        this.routingOutlet,
        this.secondaryRoutingOutlet
      ) ?? this.workspaceService.pinnedTab();
      if (secondaryOutletTab) {
        // the pinned tab is a child of the unit's route, which the first navigation has just opened
        return this.router.navigate([`${unitId}${routeSuffix}`], { relativeTo: this.route.parent })
          .then(opened => (opened ? this.router
            .navigate(
              [{ outlets: { secondary: [secondaryOutletTab] } }],
              { relativeTo: this.route.firstChild ?? this.route }
            ) : opened)
          );
      }
      return this.router.navigate([`${unitId}${routeSuffix}`], { relativeTo: this.route.parent });
    }
    // a page of the workspace's own has no unit to leave and stays
    if (!this.unitOpen()) return Promise.resolve(true);
    return this.router.navigate(
      [`a/${this.workspaceService.selectedWorkspaceId}`],
      { relativeTo: this.route.root }
    );
  }

  // by the address, which the unit open follows only once its locks are known
  private unitOpen(): boolean {
    return RoutingHelperService.getUnitId(this.route.snapshot) !== null;
  }
}
