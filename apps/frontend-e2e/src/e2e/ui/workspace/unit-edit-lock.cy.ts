import { AccessLevel, standardUser } from '../../../support/testData';
import {
  FIRST_WORKSPACE_REQUEST_TIMEOUT, login, logout, startEditing
} from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// A unit opens for reading. Whoever may write starts editing it from the bar above the unit list and
// holds its lock meanwhile; another session holding the unit is named in a dialog (#87, #2385). The
// API itself -- who may take a lock, 423, release -- is checked in e2e/api/api-unit-lock.
describe('Editing a unit', () => {
  const unit = { shortname: 'EDIT1', name: 'Bearbeiten', group: '' };
  let wsId = '';
  let unitId = '';

  const openUnit = () => {
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
    cy.visit(`/#/a/${wsId}/${unitId}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
  };
  const description = () => cy.get('textarea[formcontrolname="description"]');
  const locksOfTheWorkspace = () => cy.window()
    .then(win => cy.requestWorkspaceAPI('GET', `${wsId}/units/locks`, win.localStorage.getItem('id_token') || ''));

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Admin
    }).then(base => {
      wsId = base.wsId;
      cy.createUnitAPI(base.wsId, unit, base.token).then(created => {
        expect(created.status, unit.shortname).to.equal(201);
        unitId = String(created.body);
      });
    });
  });

  beforeEach(() => {
    logout();
    login(Cypress.expose('username'), Cypress.expose('password'));
  });

  it('opens the unit for reading, and for editing once "Bearbeiten" is clicked, until it is ended', () => {
    openUnit();
    cy.get('[data-cy="units-area-no-access-level"]').should('contain.text', 'Nur lesen');
    description().should('be.disabled');
    cy.get('[data-cy="workspace-unit-save-button"]').should('not.exist');

    startEditing();
    description().should('be.enabled').type('geändert');
    cy.intercept('PATCH', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('saveProps');
    cy.get('[data-cy="workspace-unit-save-button"]').click();
    cy.wait('@saveProps').its('response.statusCode').should('equal', 200);

    cy.intercept('DELETE', `/api/workspaces/${wsId}/units/${unitId}/lock`).as('unlock');
    cy.get('[data-cy="workspace-unit-end-edit-button"]').click();
    cy.wait('@unlock').its('response.statusCode').should('equal', 200);
    description().should('be.disabled').and('have.value', 'geändert');
    cy.get('[data-cy="workspace-unit-edit-button"]').should('exist');
    locksOfTheWorkspace().its('body').should('deep.equal', []);
  });

  it('opens for editing again after a reload while the session still holds the lock', () => {
    openUnit();
    startEditing();

    cy.reload();

    cy.get('[data-cy="workspace-unit-end-edit-button"]').should('exist');
    description().should('be.enabled');
  });

  it('names the session that edits the unit, and stays readable', () => {
    cy.loginAPI(standardUser.username, standardUser.password).then(session => {
      expect(session.status, 'login of the other session').to.equal(201);
      cy.requestWorkspaceAPI('POST', `${wsId}/units/${unitId}/lock`, session.body.accessToken)
        .its('status').should('equal', 201);
    });
    openUnit();

    cy.get('[data-cy="workspace-unit-edit-button"]').click();

    cy.get('[data-cy="unit-lock-dialog-holder"]').should('contain.text', standardUser.username);
    cy.get('[data-cy="unit-lock-dialog-close"]').click();
    description().should('be.disabled');
    cy.get('[data-cy="workspace-unit-save-button"]').should('not.exist');
  });
});
