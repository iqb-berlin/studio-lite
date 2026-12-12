import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, DefaultUrlSerializer } from '@angular/router';

/** The parameter of the unit's route under the workspace: the unit's id. */
const UNIT_PARAM = 'u';
/** The path of the unit's route under the workspace. */
export const UNIT_ROUTE_PATH = `:${UNIT_PARAM}`;
/** The query parameter that tells a report the unit open when it was asked for, to choose it from the start. */
export const REPORT_UNIT_PARAM = 'unit';

/**
 * Reads where the workspace stands in its routes. It puts its views into secondary outlets, and what
 * is open there cannot be read off the activated route -- so the URL is parsed for it. Which unit is
 * open is a parameter of the workspace's child route, which its own route does not carry.
 */
@Injectable({
  providedIn: 'root'
})
export class RoutingHelperService {
  /**
   * The id of the unit open under the given workspace route, 0 for one that is not a number; `null`
   * while a tab of the workspace itself is open, as the overview.
   */
  static getUnitId(workspaceRoute: ActivatedRouteSnapshot): number | null {
    const child = workspaceRoute.firstChild;
    if (child?.routeConfig?.path !== UNIT_ROUTE_PATH) return null;
    const unitId = Number(child.params[UNIT_PARAM]);
    return Number.isNaN(unitId) ? 0 : unitId;
  }

  /** The unit a report's address names to be chosen from the start; `null` for none, or for no unit id. */
  static getReportUnit(reportRoute: ActivatedRouteSnapshot): number | null {
    const unitId = Number(reportRoute.queryParamMap.get(REPORT_UNIT_PARAM));
    return Number.isInteger(unitId) && unitId > 0 ? unitId : null;
  }

  static getSecondaryOutlet(url: string,
                            primaryRoutingOutlet: string,
                            secondaryRoutingOutlet: string): string | null {
    const serializer = new DefaultUrlSerializer();
    const urlTree = serializer.parse(url);
    return urlTree
      .root.children[primaryRoutingOutlet]?.children[secondaryRoutingOutlet]?.segments[0]?.path || null;
  }
}
