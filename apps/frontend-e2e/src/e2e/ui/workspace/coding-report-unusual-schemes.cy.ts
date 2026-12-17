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

  // The head over the table is the tab's. Before the tests below, which add units without a scheme.
  it('counts the units whose scheme cannot be used in the head of its tab, and shows only them on a click', () => {
    cy.intercept('GET', `/api/workspaces/${wsId}/units/scheme`).as('codingReport');
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-reports"]').click();
    cy.get('[data-cy="workspace-reports-coding"]').click();
    cy.wait('@codingReport').its('response.statusCode').should('be.oneOf', [200, 304]);
    cy.get('[data-cy="coding-report-summary-unusable"]').invoke('text').invoke('trim').should('match', /: 1$/);
    cy.get('[data-cy="coding-report-summary-unusable"]').click();

    cy.contains('[data-cy="coding-report"] tr', 'BROKEN1').should('exist');
    cy.contains('[data-cy="coding-report"] tr', 'auto_1').should('not.exist');

    cy.get('[data-cy="coding-report-summary-unusable"]').click();
    cy.contains('[data-cy="coding-report"] tr', 'auto_1').should('exist');
  });

  // The head counted the whole report, whatever the text filter left in the table.
  it('counts in the head of its tab only what matches the text filter', () => {
    cy.intercept('GET', `/api/workspaces/${wsId}/units/scheme`).as('codingReport');
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-reports"]').click();
    cy.get('[data-cy="workspace-reports-coding"]').click();
    cy.wait('@codingReport').its('response.statusCode').should('be.oneOf', [200, 304]);
    cy.get('[data-cy="coding-report-summary-part"]').should('exist');
    cy.get('[data-cy="coding-report-summary-unusable"]').should('exist');

    cy.get('[data-cy="coding-report-filter"]').type('auto_1');
    cy.get('[data-cy="coding-report-summary-unusable"]').should('not.exist');
    cy.get('[data-cy="coding-report-summary-part"]').should('exist');

    cy.get('[data-cy="coding-report-filter"]').clear();
    cy.get('[data-cy="coding-report-filter"]').type('BROKEN1');
    cy.get('[data-cy="coding-report-summary-part"]').should('not.exist');
    cy.get('[data-cy="coding-report-summary-unusable"]').invoke('text').invoke('trim').should('match', /: 1$/);
  });

  // The toggle gave the table a new data source each time, without the sorting and the text filter (#2504)
  it('keeps the sorting and the text filter when the uncoded variables are shown or hidden', () => {
    const unitCells = 'mat-dialog-container .coding-report-row td.mat-column-unit';
    const toggle = () => cy.get('[data-cy="coding-report-coded-variables-only"] button').click();
    ['KEEP1', 'KEEP2'].forEach(shortname => {
      cy.createUnitAPI(wsId, { shortname, name: shortname, group: '' }, token).then(created => {
        expect(created.status).to.equal(201);
        cy.updateUnitVariablesAPI(String(created.body), wsId, [{
          id: 'answer', alias: 'answer', type: 'string', format: '', multiple: false, nullable: false
        }], token).its('status').should('equal', 200);
      });
    });
    openCodingReport();

    cy.get('mat-dialog-container th.mat-column-unit').click();
    cy.get('mat-dialog-container th.mat-column-unit').click();
    cy.get('mat-dialog-container th.mat-column-unit').should('have.attr', 'aria-sort', 'descending');
    toggle();
    cy.get(unitCells).first().should('contain.text', 'NORULES1');
    cy.get(unitCells).last().should('contain.text', 'BROKEN1');

    cy.get('[data-cy="coding-report-filter"]').type('KEEP');
    toggle();
    cy.get(unitCells).should('have.length', 2);
    cy.get(unitCells).eq(0).should('contain.text', 'KEEP2');
    cy.get(unitCells).eq(1).should('contain.text', 'KEEP1');
  });

  // An information unit has nothing to code, and the unit check asks it for no schemer; the report asked it
  // for a scheme all the same (#2486).
  it('leaves a unit without a scheme out when it has nothing to code, and asks one with an answer for a scheme', () => {
    const addUnitWithVariable = (shortname: string, type: string) => {
      cy.createUnitAPI(wsId, { shortname, name: shortname, group: '' }, token).then(created => {
        expect(created.status).to.equal(201);
        cy.updateUnitVariablesAPI(String(created.body), wsId, [{
          id: 'element_1', alias: 'element_1', type, format: '', multiple: false, nullable: false
        }], token).its('status').should('equal', 200);
      });
    };
    addUnitWithVariable('INFO1', 'no-value');
    addUnitWithVariable('ANSWER1', 'string');

    openCodingReport();

    cy.contains('mat-dialog-container tr', 'ANSWER1').should('exist');
    cy.contains('mat-dialog-container tr', 'INFO1').should('not.exist');
  });
});
