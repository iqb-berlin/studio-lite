import { primaryWorkspace, standardUser, UnitData } from '../../../support/testData';
import {
  goToReviewAdmin, goToWsMenu, loginWithUser, openGroupManagement, openWorkspaceSettings, selectUnit
} from '../../../support/helpers';
import { createTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

const firstUnit: UnitData = { shortname: 'TABS1', name: 'Erste', group: 'Gruppe T' };
const secondUnit: UnitData = { shortname: 'TABS2', name: 'Zweite', group: 'Gruppe T' };
const review = 'Folge T';

/**
 * The tabs of the workspace beside its overview. The menu leads to them rather than opening dialogs, and a
 * report asked for from a unit starts with that unit chosen, as the dialog did. Which tabs a user has follows
 * the rights in the workspace, and a page with unsaved changes asks before it is left.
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

  it('opens a report asked for from a unit with that unit chosen', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(secondUnit.shortname);
    cy.url().should('include', `/a/${base.wsId}/${base.unitIds[1]}/`);

    goToWsMenu();
    cy.get('[data-cy="workspace-edit-unit-reports"]').click();
    cy.get('[data-cy="workspace-edit-unit-show-metadata"]').click();

    cy.url().should('include', `/a/${base.wsId}/reports/metadata?unit=${base.unitIds[1]}`);
    cy.get('[data-cy="workspace-routes-reports"]').should('have.attr', 'aria-selected', 'true');
    cy.get(checkbox(secondUnit)).should('be.checked');
    cy.get(checkbox(firstUnit)).should('not.be.checked');

    // the reports share the unit asked for
    cy.get('[data-cy="workspace-reports-codebook"]').click();
    cy.url().should('include', `/a/${base.wsId}/reports/codebook?unit=${base.unitIds[1]}`);
    cy.contains('[data-cy="coding-book"] mat-row', secondUnit.shortname)
      .find('mat-checkbox input')
      .should('be.checked');
  });

  it('asks before the units chosen for a group and not saved are left', () => {
    cy.visitWs(primaryWorkspace);
    openGroupManagement();
    cy.contains('[data-cy="group-manage"] [data-cy="unit-set-item"]', firstUnit.group).click();
    cy.get(`[data-cy="group-manage"] ${checkbox(firstUnit)}`).click({ force: true });

    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-container').should('contain.text', json.workspace['reject-page-changes']);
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
    goToReviewAdmin();
    cy.contains('[data-cy="reviews"] [data-cy="unit-set-item"]', review).click();
    cy.get(`[data-cy="reviews"] ${checkbox(firstUnit)}`).should('be.enabled').click({ force: true });

    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-container').should('contain.text', json.workspace['reject-review-continue']);
      cy.clickDialogButton(json.workspace.reject);
    });
    cy.url().should('match', /\/overview$/);
  });

  it('asks before the settings changed and not saved are left', () => {
    cy.visitWs(primaryWorkspace);
    openWorkspaceSettings();
    cy.get('[data-cy="edit-workspace-settings-stable-only"] input').click({ force: true });

    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-container').should('contain.text', json.workspace['reject-page-changes']);
      cy.clickDialogButton(json.workspace.reject);
    });
    cy.url().should('match', /\/overview$/);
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
