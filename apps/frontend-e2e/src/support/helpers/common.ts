/**
 * Common utility functions for Cypress E2E tests
 * Contains shared helper functions used across multiple modules
 */

/**
 * requestTimeout for the first request after a workspace is opened in a fresh page: before it can go
 * out, the workspace chunk has to be loaded and run, which takes longer than the default 5 s on a
 * runner that stalls (#1890). Where the workspace was already open in the page, the default stays.
 * @example
 * cy.wait('@getUnits', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
 */
export const FIRST_WORKSPACE_REQUEST_TIMEOUT = 20000;

/**
 * Waits for an intercepted request and asserts that it succeeded: any 2xx, and for a GET also
 * 304, which the browser answers from its cache when the same resource is loaded again (#1745).
 * @param alias - Alias of the intercept, with the leading '@'
 * @example
 * cy.intercept('PATCH', '/api/workspaces/*\/settings').as('saveSettings');
 * waitForSuccess('@saveSettings');
 */
export function waitForSuccess(alias: string): void {
  cy.wait(alias).then(({ request, response }) => {
    const status = response?.statusCode;
    const ok = (status !== undefined && status >= 200 && status < 300) ||
      (request.method === 'GET' && status === 304);
    expect(ok, `${request.method} ${request.url} answered ${status}`).to.equal(true);
  });
}

/**
 * Hides the tab and shows it again, as after a look at another tab: what the studio asks for every minute
 * while the tab is visible, it asks for at once then (#2406, #2448). A held clock would trip the timers of rxjs.
 * @example
 * showTabAgain();
 */
export function showTabAgain(): void {
  cy.document().then(doc => {
    ['hidden', 'visible'].forEach(state => {
      Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => state });
      doc.dispatchEvent(new Event('visibilitychange'));
    });
  });
}

/**
 * Selects a checkbox for a unit in the unit list
 * @param name - Unit name to select
 * @example
 * selectCheckBox('Unit 1');
 */
export function selectCheckBox(name: string): void {
  cy.get(`[data-cy="workspace-select-unit-list-checkbox-${name}"]`).click();
}

/**
 * Has the unit list of a unit group or a review show all units of the workspace: chosen with units, it shows
 * only those, and a unit to add is not there.
 */
export function showAllUnits(): void {
  cy.get('[data-cy="selection-scope-selected-only"] button').then(toggle => {
    if (toggle.attr('aria-checked') === 'true') cy.wrap(toggle).click();
  });
  cy.get('[data-cy="selection-scope-selected-only"] button').should('have.attr', 'aria-checked', 'false');
}

/**
 * Edits an input field if content is provided
 * @param data - data-cy attribute value
 * @param content - Content to type into the field
 * @example
 * editInput('admin-edit-user-username', 'testuser');
 */
export function editInput(data: string, content: string | undefined): void {
  if (content != null && content !== '') {
    cy.get(`[data-cy="${data}"]`)
      .should('exist')
      .type(content, { force: true });
  }
}
