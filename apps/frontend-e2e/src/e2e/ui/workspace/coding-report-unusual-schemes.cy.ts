import { primaryWorkspace } from '../../../support/testData';
import { goToWsMenu, workspaceOfPage } from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';
import { requestUnderUnitLock } from '../../../support/unit-lock-api';

// Codes need neither rule sets nor a manual instruction of their own. A unit whose codes come without
// them failed the coding report of its whole workspace, and so did any unit whose scheme throws (#1873).
describe('The coding report of units with unusual or broken schemes', () => {
  let token = '';
  let wsId = '';

  const addUnitWithScheme = (shortname: string, name: string, fixture: string) => {
    cy.createUnitAPI(wsId, { shortname, name, group: '' }, token)
      .then(created => {
        expect(created.status).to.equal(201);
        cy.fixture(fixture).then(scheme => {
          requestUnderUnitLock({
            method: 'PATCH',
            url: `/api/workspaces/${wsId}/units/${created.body}/scheme`,
            headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${token}` },
            body: { scheme: JSON.stringify(scheme), schemeType: 'iqb@3.0' }
          }).its('status').should('equal', 200);
        });
      });
  };

  const openCodingReport = () => {
    cy.intercept('GET', `/api/workspaces/${wsId}/units/scheme`).as('codingReport');
    cy.visitWs(primaryWorkspace);
    goToWsMenu();
    cy.get('[data-cy="workspace-edit-unit-reports"]').click();
    cy.get('[data-cy="workspace-edit-unit-show-coding-report"]').click();
    cy.wait('@codingReport').its('response.statusCode').should('be.oneOf', [200, 304]);
    cy.get('[data-cy="coding-report-error"]').should('not.exist');
  };

  before(() => {
    createTestBaseAPI();
    cy.visitWs(primaryWorkspace);
    workspaceOfPage().then(page => {
      wsId = page.wsId;
      token = page.token;
      addUnitWithScheme('NORULES1', 'Ohne Regeln', 'coding-scheme-codes-without-rule-sets.json');
      addUnitWithScheme('BROKEN1', 'Defekt', 'coding-scheme-rule-set-without-rules.json');
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('gives a unit whose scheme cannot be evaluated one row and reports the others', () => {
    openCodingReport();
    cy.contains('mat-dialog-container tr', 'BROKEN1')
      .should('contain.text', 'Kodierschema kann nicht ausgewertet werden');
    cy.contains('mat-dialog-container tr', 'auto_1').should('exist');
  });

  // A workspace that hides the coding tab codes nowhere in the studio: a unit without a scheme was told to
  // create one there (#2478).
  it('leaves a unit without a scheme out where the coding tab is hidden, and still reports a broken scheme', () => {
    cy.createUnitAPI(wsId, { shortname: 'NOSCHEME1', name: 'Ohne Schema', group: '' }, token)
      .its('status').should('equal', 201);
    cy.updateWsSettingsAPI(wsId, { hiddenRoutes: ['schemer'] }, token).its('status').should('equal', 200);

    openCodingReport();

    cy.contains('mat-dialog-container tr', 'BROKEN1').should('exist');
    cy.contains('mat-dialog-container tr', 'NOSCHEME1').should('not.exist');
  });
});
