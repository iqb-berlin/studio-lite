import { primaryWorkspace, standardUser, UnitData } from '../../../support/testData';
import { loginWithUser } from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';
import { goToReviewAdmin } from '../../../support/helpers/review';

const firstUnit: UnitData = { shortname: 'TABS1', name: 'Erste', group: 'Gruppe T' };
const secondUnit: UnitData = { shortname: 'TABS2', name: 'Zweite', group: 'Gruppe T' };
const review = 'Folge T';
const sizedReview = 'Folge U';

/**
 * The tabs of the workspace beside its overview. Each shows the page the workspace menu opens as a dialog: one
 * page, framed as a tab here and as a dialog there. Which tabs a user has follows the rights in the workspace,
 * and a page with unsaved changes asks before it is left.
 */
describe('Workspace tabs', () => {
  let base: TestBase;
  const checkbox = (unit: UnitData) => `[data-cy="workspace-select-unit-list-checkbox-${unit.shortname}"] input`;

  before(() => {
    createTestBaseAPI({ units: [firstUnit, secondUnit] }).then(created => {
      base = created;
      cy.addReviewAPI(base.wsId, review, base.token).its('status').should('equal', 201);
    });
  });

  // the modules of the base
  after(() => {
    deleteTestBaseAPI();
  });

  it('shows the users of the workspace as a tab', () => {
    cy.visitWs(primaryWorkspace);

    cy.get('[data-cy="workspace-routes-users"]').click();

    cy.url().should('match', new RegExp(`/a/${base.wsId}/users$`));
    cy.get('[data-cy="workspace-user-list"]')
      .should('contain.text', Cypress.expose('username'))
      .and('contain.text', standardUser.username);
    cy.get('mat-dialog-container').should('not.exist');
  });

  it('shows the reports as a tab, one under the switch at a time', () => {
    cy.visitWs(primaryWorkspace);

    cy.get('[data-cy="workspace-routes-reports"]').click();

    cy.url().should('match', new RegExp(`/a/${base.wsId}/reports/metadata$`));
    cy.get('[data-cy="metadata-report"] [data-cy="workspace-show-metadata-display"]').should('be.visible');
    cy.get('[data-cy="workspace-reports-coding"]').click();
    cy.url().should('match', /\/reports\/coding$/);
    cy.get('[data-cy="coding-report"] [data-cy="coding-report-download"]').should('be.visible');
    cy.get('[data-cy="metadata-report"]').should('not.exist');
    cy.get('[data-cy="workspace-reports-codebook"]').click();
    cy.get('[data-cy="coding-book"] ngx-codebook-export').should('be.visible');
    cy.get('mat-dialog-container').should('not.exist');
  });

  it('asks before the units chosen for a group and not saved are left', () => {
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-groups"]').click();
    cy.contains('[data-cy="group-manage"] [data-cy="unit-set-item"]', firstUnit.group).click();
    cy.get(`[data-cy="group-manage"] ${checkbox(firstUnit)}`).click({ force: true });

    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-container').should('contain.text', json.workspace['reject-group-continue']);
      cy.clickDialogButton(json.workspace.cancel);
      cy.url().should('match', /\/groups$/);
      cy.get(`[data-cy="group-manage"] ${checkbox(firstUnit)}`).should('not.be.checked');

      cy.get('[data-cy="workspace-overview-row"]').click();
      cy.clickDialogButton(json.workspace.reject);
    });
    cy.url().should('match', /\/overview$/);
  });

  it('asks before the units chosen for a review and not saved are left', () => {
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-reviews"]').click();
    cy.contains('[data-cy="reviews"] [data-cy="unit-set-item"]', review).click();
    cy.get(`[data-cy="reviews"] ${checkbox(firstUnit)}`).should('be.enabled').click({ force: true });

    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-container').should('contain.text', json.workspace['reject-review-continue']);
      cy.clickDialogButton(json.workspace.reject);
    });
    cy.url().should('match', /\/overview$/);
  });

  // what playing its units brings along is the tab's: the dialog of the menu shows the review as it did before
  it('counts in the tab of a review what playing it brings along, a view its dialog does not have', () => {
    const unitRow = '[data-cy="review-size-unit"]';
    const unitSize = '[data-cy="review-size-unit-size"]';
    cy.updateUnitDefinitionAPI(base.unitIds[0], base.wsId, base.token).its('status').should('equal', 200);
    cy.addReviewAPI(base.wsId, sizedReview, base.token).then(created => {
      expect(created.status, sizedReview).to.equal(201);
      // the second unit first: the view keeps the order of the review
      cy.updateReviewAPI(base.wsId, {
        id: Number(created.body), link: '', name: sizedReview, units: base.unitIds.map(Number).reverse()
      }, base.token).its('status').should('equal', 200);
    });
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-reviews"]').click();
    cy.contains('[data-cy="reviews"] [data-cy="unit-set-item"]', sizedReview).click();
    cy.get('[data-cy="workspace-review-config-name"]').should('have.value', sizedReview);

    cy.get('[data-cy="workspace-review-view-size"]').click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get(unitRow).should('have.length', 2);
      cy.get(unitRow).eq(0).should('contain.text', `1. ${secondUnit.shortname}`);
      cy.get(unitSize).eq(0).should('contain.text', json.workspace['review-size-no-content']);
      cy.get(unitRow).eq(1).should('contain.text', `2. ${firstUnit.shortname}`);
      cy.get(unitSize).eq(1).should('not.contain.text', json.workspace['review-size-no-content']);
      // the units have no player and name nothing else: all there is, is the definition
      cy.get(unitSize).eq(1).invoke('text').then(size => {
        cy.get('[data-cy="review-size-total"] strong').invoke('text').should(total => {
          expect(total.trim()).to.equal(size.trim());
        });
      });
      cy.get('[data-cy="review-size-naming-nothing"]')
        .should('contain.text', json.workspace['review-size-naming-nothing-one']);
    });

    goToReviewAdmin();
    cy.get('mat-dialog-container [data-cy="workspace-review-view-settings"]').should('exist');
    cy.get('mat-dialog-container [data-cy="workspace-review-view-size"]').should('not.exist');
  });

  it('asks before the settings changed and not saved are left, and saves them in the tab', () => {
    const stableOnly = '[data-cy="workspace-settings"] [data-cy="edit-workspace-settings-stable-only"] input';
    cy.intercept('PATCH', '/api/workspaces/*/settings').as('saveSettings');
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-settings"]').click();
    cy.get(stableOnly).should('be.checked').uncheck({ force: true });

    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-container').should('contain.text', json.workspace['reject-settings-continue']);
      cy.clickDialogButton(json.workspace.cancel);
      cy.url().should('match', /\/settings$/);

      cy.contains('[data-cy="workspace-settings"] studio-lite-save-changes button', json.workspace.save).click();
    });
    cy.wait('@saveSettings').its('response.statusCode').should('equal', 200);
    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.url().should('match', /\/overview$/);
    cy.get('mat-dialog-container').should('not.exist');

    cy.get('[data-cy="workspace-routes-settings"]').click();
    cy.get(stableOnly).should('not.be.checked');
  });

  // a developer: the unit groups are kept from "maintain" up, as in the menu
  it('leads a user without the right to a tab, who calls it by its address, to the overview', () => {
    loginWithUser(standardUser.username, standardUser.password);
    cy.visit(`/#/a/${base.wsId}/groups`);

    cy.url().should('match', new RegExp(`/a/${base.wsId}/overview$`));
    cy.get('[data-cy="workspace-routes-overview"]').should('exist');
    cy.get('[data-cy="workspace-routes-groups"]').should('not.exist');
  });
});
