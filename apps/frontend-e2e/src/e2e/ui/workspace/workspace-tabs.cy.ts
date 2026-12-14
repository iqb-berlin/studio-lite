import { primaryWorkspace, standardUser } from '../../../support/testData';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

/**
 * The tabs of the workspace beside its overview. Each shows the page the workspace menu opens as a dialog: one
 * page, framed as a tab here and as a dialog there.
 */
describe('Workspace tabs', () => {
  let base: TestBase;

  before(() => {
    createTestBaseAPI().then(created => {
      base = created;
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
});
