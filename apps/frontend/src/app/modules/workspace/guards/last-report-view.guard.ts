import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ReportViewService } from '../services/report-view.service';

/** What the address says about the view of the metadata report and its diagram. */
const VIEW_PARAMS = ['view', 'show', 'type', 'x', 'y', 'xTerms', 'yTerms'];

/**
 * Shows the metadata report as it was left (#2530). The address holds what it shows, but the tabs and the units lead
 * away from it and back without that. A choice in the address is remembered, also that of a link; an address without
 * one gets the last of this workspace. The route has to run this guard whenever its query changes.
 */
export const lastReportView: CanActivateFn = (route, state) => {
  const reportViews = inject(ReportViewService);
  const workspaceId = Number(route.pathFromRoot.map(snapshot => snapshot.paramMap.get('ws')).find(id => id));
  const named = Object.fromEntries(Object.entries(route.queryParams).filter(([name]) => VIEW_PARAMS.includes(name)));
  if (Object.keys(named).length) {
    reportViews.remember(workspaceId, named);
    return true;
  }
  const last = reportViews.lastView(workspaceId);
  if (!last) return true;
  const tree = inject(Router).parseUrl(state.url);
  tree.queryParams = { ...tree.queryParams, ...last };
  return tree;
};
