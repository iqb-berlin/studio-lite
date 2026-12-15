import { Interception } from 'cypress/types/net-stubbing';
import { selectCheckBox, showAllUnits, waitForSuccess } from './common';
import { goToWsMenu } from './navigation';

/**
 * Waits until the review admin shows the selected review: its name in the settings and as many
 * checked units as it has. Only then does a click in the unit list count -- the review arriving
 * later sets the selection anew and undoes it. Waiting for the GET is not enough, since it ends
 * when the answer passes Cypress, before the app has applied it (#1726).
 * @param name - The name of the review
 * @param unitCount - The number of units the review has so far
 */
function waitForReviewShown(name: string, unitCount: number): void {
  cy.get('[data-cy="workspace-review-config-name"]').should('have.value', name);
  cy.get('[data-cy^="workspace-select-unit-list-checkbox-"] input:checked')
    .should('have.length', unitCount);
}

/**
 * Waits until the review admin shows the review it chose when it opened, the first of its list. A review
 * selected before that is done could be replaced by it, and its GET be taken for the one of the review
 * selected.
 */
export function waitForChosenReview(): void {
  cy.get('[data-cy="reviews"] [data-cy="unit-set-item"][aria-current="true"]').should('exist');
  cy.get('[data-cy="workspace-review-config-name"]').should('be.enabled');
}

/**
 * A button of the review menu, once it may be clicked. A greyed-out button keeps its tooltip and is
 * not disabled for Cypress, which would click it at once and the click be lost.
 * @param dataCy - data-cy of the button's component
 */
function enabledReviewMenuButton(dataCy: string): Cypress.Chainable<JQuery<HTMLElement>> {
  return cy.get(`[data-cy="${dataCy}"] .mat-mdc-button-base`).should('not.have.class', 'mat-mdc-button-disabled');
}

/** Shows the units of the review chosen in the review admin. */
export function showReviewUnits(): void {
  cy.get('[data-cy="workspace-review-view-units"]').click();
}

/** Shows the settings of the review chosen in the review admin. */
export function showReviewSettings(): void {
  cy.get('[data-cy="workspace-review-view-settings"]').click();
}

/**
 * The workspace and review id of an intercepted request to `/api/workspaces/:id/reviews/:id`, and
 * the token of the user logged in.
 * @param alias - Alias of the intercepted request
 */
function reviewOfRequest(alias: string): Cypress.Chainable<{ wsId: string, reviewId: string, token: string }> {
  return cy.get<Interception>(alias).then(({ request }) => {
    const [, wsId, reviewId] = new URL(request.url).pathname.match(/\/workspaces\/(\d+)\/reviews\/(\d+)/) || [];
    return cy.window().then(win => ({ wsId, reviewId, token: win.localStorage.getItem('id_token') || '' }));
  });
}

/**
 * The review behind an intercepted request, as the review admin gets it. Asked directly: the app's
 * own GET may come back as 304 without a body.
 * @param alias - Alias of an intercepted request to `/api/workspaces/:id/reviews/:id`
 */
function requestReview(alias: string): Cypress.Chainable<{ units: number[], link: string }> {
  return reviewOfRequest(alias)
    .then(({ wsId, reviewId, token }) => cy.getReviewAPI(wsId, reviewId, token))
    .then(resp => {
      expect(resp.status, 'status of the review').to.equal(200);
      return resp.body as { units: number[], link: string };
    });
}

/**
 * The units of the review behind an intercepted request, see {@link requestReview}.
 * @param alias - Alias of an intercepted request to `/api/workspaces/:id/reviews/:id`
 */
function requestReviewUnits(alias: string): Cypress.Chainable<number[]> {
  return requestReview(alias).then(review => review.units);
}

/**
 * Checks what the save behind `alias` stored: the units it sent, and the units the API returns for
 * the review afterwards -- to the review admin, and to a reviewer, as the tests that play the review
 * see it. A save answered with 2xx can still have lost a unit, and those tests then fail far from
 * the cause (#1726).
 * @param alias - Alias of the intercepted PATCH of the review
 * @param unitCount - The number of units the review should have
 */
function expectSavedReviewUnits(alias: string, unitCount: number): void {
  cy.get<Interception>(alias).then(({ request }) => {
    expect(request.body.units, 'units sent with the save').to.have.length(unitCount);
  });
  requestReviewUnits(alias).then(units => {
    expect(units, 'units of the review after the save').to.have.length(unitCount);
  });
  reviewOfRequest(alias)
    .then(({ reviewId, token }) => cy.getReviewAsReviewerAPI(reviewId, token))
    .then(resp => {
      expect(resp.status, 'status of the review for a reviewer').to.equal(200);
      expect(resp.body.units, 'units a reviewer gets after the save').to.have.length(unitCount);
    });
}

/**
 * Opens the review administration of the workspace, a dialog, from the workspace menu
 */
export function goToReviewAdmin(): void {
  goToWsMenu();
  cy.get('[data-cy="workspace-edit-unit-review-admin"]')
    .should('be.visible')
    .click();
  cy.get('mat-dialog-container [data-cy="reviews"]').should('exist');
}

/**
 * Closes the review administration opened from the workspace menu
 */
export function closeReviewAdmin(): void {
  cy.get('[data-cy="workspace-page-close"]').click();
  cy.get('[data-cy="reviews"]').should('not.exist');
}

/**
 * Generic function to interact with a review row in the administration list
 * @param name - The name of the review
 * @param actionButtonDataCy - data-cy attribute of the action button
 * @param confirmKey - Optional translation key for a confirmation button in a dialog
 */
function interactWithReview(name: string, actionButtonDataCy: string, confirmKey?: string): void {
  // Selecting the row triggers an async GET for the review's full data. The
  // action buttons (e.g. export) stay disabled until that data — including the
  // unit list — has arrived, so wait for the response before clicking, otherwise
  // the click lands on a still-disabled button and the dialog never opens.
  waitForChosenReview();
  cy.intercept('GET', '/api/workspaces/*/reviews/*').as('getReviewInteraction');
  cy.contains('[data-cy="unit-set-item"]', name)
    .should('exist')
    .click();
  cy.wait('@getReviewInteraction');
  enabledReviewMenuButton(actionButtonDataCy)
    .should('be.visible')
    .click();

  if (confirmKey) {
    cy.translate(Cypress.expose('locale')).then(json => {
      // confirmKey could be a nested path or a simple key
      const translated = confirmKey.split('.')
        .reduce<unknown>((obj, key) => (obj as Record<string, unknown>)?.[key], json as Record<string, unknown>);
      const confirmText = typeof translated === 'string' ? translated : confirmKey;
      cy.get('button').contains(confirmText).click({ force: true });
    });
  }
}

/**
 * Creates a new unit review from the workspace admin menu
 * @param name - The name of the review
 * @param unitNames - Array of unit names to include in the review
 */
export function createReview(name: string, unitNames: string[]): void {
  // Both requests are awaited WITH a status assertion: a silently failed save
  // used to leave the review without its units and surface three specs later
  // as an inexplicable navigation failure (#1597).
  cy.intercept('POST', '/api/workspaces/*/reviews').as('createReview');
  cy.intercept('PATCH', '/api/workspaces/*/reviews/*').as('saveNewReviewUnits');
  cy.get('[data-cy="workspace-review-menu-add-review-button"]')
    .should('be.visible')
    .click();
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.get(`input[placeholder="${json.workspace['new-review-name']}"]`)
      .should('be.visible')
      .clear()
      .type(name);

    cy.get('.mat-mdc-dialog-component-host > .mat-mdc-dialog-actions').within(() => {
      cy.get('button').contains(json.workspace.save).click();
    });
    waitForSuccess('@createReview');
    waitForReviewShown(name, 0);

    unitNames.forEach(unit => selectCheckBox(unit));

    cy.get('studio-lite-save-changes').within(() => {
      cy.get('button').contains(json.workspace.save).click();
    });
    waitForSuccess('@saveNewReviewUnits');
    expectSavedReviewUnits('@saveNewReviewUnits', unitNames.length);
    closeReviewAdmin();
  });
}

/**
 * Selects a review in the review admin and waits until the admin shows it. A change to its units
 * or settings made earlier is undone by the review arriving (#1726).
 * @param name - The name of the review
 * @returns The review as the API holds it
 */
export function selectReviewInAdmin(name: string): Cypress.Chainable<{ units: number[], link: string }> {
  waitForChosenReview();
  cy.intercept('GET', '/api/workspaces/*/reviews/*').as('getReviewInAdmin');
  cy.contains('[data-cy="unit-set-item"]', name).click();
  cy.wait('@getReviewInAdmin');
  return requestReview('@getReviewInAdmin').then(review => {
    waitForReviewShown(name, review.units.length);
    return cy.wrap(review);
  });
}

/**
 * Adds units to an existing review
 * @param name - The name of the review to modify
 * @param unitNames - Names of the units to add; none of them may be in the review yet
 */
export function modifyReviewUnits(name: string, unitNames: string[]): void {
  selectReviewInAdmin(name).then(({ units: { length: unitsBefore } }) => {
    cy.intercept('PATCH', '/api/workspaces/*/reviews/*').as('updateReview');
    showReviewUnits();
    showAllUnits();
    unitNames.forEach(unit => selectCheckBox(unit));
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('studio-lite-save-changes').within(() => {
        cy.get('button').contains(json.workspace.save).click();
      });
    });
    // A lost unit used to pass here and break the two navigation tests that follow (#1597, #1726).
    waitForSuccess('@updateReview');
    expectSavedReviewUnits('@updateReview', unitsBefore + unitNames.length);
  });
  closeReviewAdmin();
}

/**
 * Saves the configuration of the review opened in the review admin and waits for the API response,
 * so that closing the admin or logging out right after cannot cancel the request (#1743)
 */
export function saveReviewConfig(): void {
  cy.intercept('PATCH', '/api/workspaces/*/reviews/*').as('saveReviewConfig');
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.get('studio-lite-save-changes').within(() => {
      cy.get('button').contains(json.workspace.save).click();
    });
  });
  waitForSuccess('@saveReviewConfig');
}

/**
 * Opens a review from the dashboard area
 * @param name - The name of the review to open
 */
export function openReview(name: string): void {
  cy.get('studio-lite-user-reviews-area').within(() => {
    // Invoke removeAttr target to open in same tab
    cy.contains('a', name)
      .invoke('removeAttr', 'target')
      .click();
  });
}

/**
 * Verifies the review metadata on the start page
 * @param name - Expected review name
 * @param workspaceName - Expected workspace name
 */
export function verifyReviewStartPage(name: string, workspaceName: string): void {
  cy.get('.start-page', { timeout: 15000 }).should('be.visible');
  cy.get('.start-data h1').should('contain', name);
  cy.get('.start-data h2').should('contain', workspaceName);
}

/**
 * Clicks the continue/start button on the review start page
 */
export function startReview(): void {
  cy.get('.continue-button a').invoke('removeAttr', 'target').click();
  // Ensure the player iframe loads
  cy.get('studio-lite-unit-player iframe', { timeout: 20000 }).should('be.visible');
}

/**
 * Exports a review from the workspace admin menu
 * @param name - The name of the review to export
 */
export function exportReview(name: string): void {
  interactWithReview(name, 'workspace-review-menu-export-review-button', 'unit-download.dialog.ok-button-label');
}

/**
 * Prints a review summary from the workspace admin menu
 * @param name - The name of the review to print
 */
export function printReview(name: string): void {
  interactWithReview(name, 'workspace-review-menu-print-review-button', 'workspace.print');
}

/**
 * Deletes a review from the workspace admin menu
 * @param name - The name of the review to delete
 */
export function deleteReview(name: string): void {
  interactWithReview(name, 'workspace-review-menu-delete-review-button', 'workspace.delete');
}

/**
 * Ticks "comments allowed" and "show comments already given" in the configuration of the review
 * selected in the review admin -- without saving
 */
export function enableReviewComments(): void {
  showReviewSettings();
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.get('studio-lite-review-config').within(() => {
      cy.contains('mat-checkbox', json.workspace['review-allow-comments'])
        .find('input').check({ force: true });
      cy.contains('mat-checkbox', json.workspace['review-show-comments'])
        .find('input').check({ force: true });
    });
  });
}

/**
 * Types a password into the configuration of the review selected in the review admin and saves it
 * @param password - The password; under 4 characters the review link stays locked
 */
export function setReviewPassword(password: string): void {
  showReviewSettings();
  cy.translate(Cypress.expose('locale')).then(json => {
    // Not chained: the form is rendered anew once the review data has arrived, and typing would
    // race against the form being replaced
    cy.get(`input[placeholder="${json.workspace['review-password']}"]`).should('be.visible');
    cy.get(`input[placeholder="${json.workspace['review-password']}"]`).clear();
    cy.get(`input[placeholder="${json.workspace['review-password']}"]`).type(password);
    saveReviewConfig();
    // The response alone is not enough: the review admin takes the saved password over only when it
    // has handled the response, and with it the save button goes back to disabled. The copy button
    // reads the saved password, not the typed one.
    cy.get('studio-lite-save-changes').contains('button', json.workspace.save).should('be.disabled');
  });
}

/**
 * Clicks the copy button of the review selected in the review admin and hands on what it put into
 * the clipboard. `@angular/cdk` copies through a textarea it appends to the body and
 * `document.execCommand('copy')`; the stub reads the textarea instead, which needs no clipboard
 * permission and works headless.
 */
export function copyReviewLink(): Cypress.Chainable<string> {
  let copied = '';
  cy.window().then(win => {
    // Only 'copy' is answered by the stub; any other command still reaches the browser
    const execCommand = cy.stub(win.document, 'execCommand').as('execCommand');
    execCommand.callThrough();
    execCommand.withArgs('copy').callsFake(() => {
      const textarea = win.document.body.querySelector(':scope > textarea');
      copied = textarea instanceof win.HTMLTextAreaElement ? textarea.value : '';
      return true;
    });
  });
  enabledReviewMenuButton('workspace-review-menu-copy-review-link-button').click();
  cy.get('@execCommand').should('have.been.calledWith', 'copy');
  return cy.then(() => copied);
}

/**
 * Opens a review link as an external visitor and logs in with the review's password. The session
 * has no user: no user menu, only this review on the home page.
 * @param url - The link as the copy button hands it out
 * @param password - The review's password
 */
export function loginToReviewLink(url: string, password: string): void {
  cy.visit(url);
  // Wait out the first renderings: the config load replaces the input right after page load
  cy.get('[data-cy="home-password"]').should('be.visible');
  cy.get('[data-cy="home-password"]').type(password);
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.clickButtonWithResponseCheck(json.home.login, [201], '/api/login', 'POST', 'responseReviewLinkLogin');
  });
  cy.get('studio-lite-user-reviews-area').should('be.visible');
}

/**
 * Logs an external visitor out. Without a user there is no user menu; the only way out is the icon
 * in the reviews area of the home page.
 */
export function logoutFromReviewLink(): void {
  cy.visit('/');
  cy.get('studio-lite-user-reviews-area').contains('button', 'logout').click();
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.clickDialogButton(json.home.logout);
  });
  cy.get('[data-cy="home-user-name"]').should('be.visible');
}
