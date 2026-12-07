import type { UnitLockDto } from '@studio-lite-lib/api-dto';

/** The routes below a unit that change it, and take its edit lock to do so (#2384). */
const UNIT_CHANGE =
  /^\/api\/workspaces\/(\d+)\/units\/(\d+)\/(definition|scheme|properties|metadata|items|rich-notes)(?:[/?]|$)/;

/**
 * Sends a request, and a change of a unit under the unit's edit lock (#87, #2384), as the studio does after
 * "Bearbeiten": what a spec sets up through the API is no test of the lock. The lock is taken for the session
 * of the token and given back after the change -- unless that session held it already, as a spec may hold it
 * for the browser's session. Without write access the lock is refused, and the change is answered as it would
 * be anyway: the access guards come before the lock.
 */
export function requestUnderUnitLock(
  options: Partial<Cypress.RequestOptions> & { method: string; url: string }
): Cypress.Chainable<Cypress.Response<unknown>> {
  const route = options.method !== 'GET' ? UNIT_CHANGE.exec(options.url) : null;
  if (!route) return cy.request(options);
  const [, wsId, unitId] = route;
  const { headers } = options;
  const lockUrl = `/api/workspaces/${wsId}/units/${unitId}/lock`;
  return cy.request({
    method: 'GET', url: `/api/workspaces/${wsId}/units/locks`, headers, failOnStatusCode: false, log: false
  }).then(locks => {
    const held = locks.status === 200 &&
      (locks.body as UnitLockDto[]).some(lock => lock.unitId === Number(unitId) && lock.ownSession);
    if (held) return cy.request(options);
    return cy.request({
      method: 'POST', url: lockUrl, headers, failOnStatusCode: false, log: false
    }).then(taken => cy.request(options).then(response => {
      if (taken.status !== 201) return cy.wrap(response, { log: false });
      return cy.request({
        method: 'DELETE', url: lockUrl, headers, failOnStatusCode: false, log: false
      }).then(() => cy.wrap(response, { log: false }));
    }));
  });
}
