import { ActivatedRouteSnapshot } from '@angular/router';
import { createMock } from '@golevelup/ts-jest';
import { RoutingHelperService, UNIT_ROUTE_PATH } from './routing-helper.service';

describe('RoutingHelperService', () => {
  describe('getSecondaryOutlet', () => {
    // The view pinned beside the unit's tab sits in the secondary outlet nested in the primary one (#1972).
    it.each([
      ['/a/5/7/(editor//secondary:preview)', 'preview'],
      ['/a/5/7/editor', null],
      ['', null]
    ])('should read the view pinned in %j as %j', (url, outlet) => {
      expect(RoutingHelperService.getSecondaryOutlet(url, 'primary', 'secondary')).toBe(outlet);
    });
  });

  describe('getUnitId', () => {
    const workspaceRoute = (child?: { path: string; params?: Record<string, string> }) => createMock<
      ActivatedRouteSnapshot
    >({
      firstChild: child ? { routeConfig: { path: child.path }, params: child.params ?? {} } : null
    });

    it.each([
      ['a unit', workspaceRoute({ path: UNIT_ROUTE_PATH, params: { u: '7' } }), 7],
      ['a unit whose id is no number', workspaceRoute({ path: UNIT_ROUTE_PATH, params: { u: 'abc' } }), 0],
      ['the overview', workspaceRoute({ path: 'overview' }), null],
      ['nothing below the workspace', workspaceRoute(), null]
    ])('should read the unit open under %s', (_, route, unitId) => {
      expect(RoutingHelperService.getUnitId(route)).toBe(unitId);
    });
  });
});
