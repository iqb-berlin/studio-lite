import { FIRST_WORKSPACE_REQUEST_TIMEOUT, selectUnit, startEditing } from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';

// Saving takes a while and blocks nothing. What is typed meanwhile was not sent, and must stay
// unsaved rather than count as saved; and a second save must not start while one runs (#1845).
describe('Edits made while a unit is being saved', () => {
  const unit = { shortname: 'DURING1', name: 'Waehrend', group: '' };
  const otherUnit = { shortname: 'DURING2', name: 'Andere', group: '' };
  let token = '';
  let wsId = '';
  let unitId = '';
  let otherUnitId = '';

  const description = () => cy.get('textarea[formcontrolname="description"]');
  const saveButton = () => cy.get('[data-cy="workspace-unit-save-button"]');
  const saveOrDiscard = () => cy.get('studio-lite-save-or-discard');

  before(() => {
    createTestBaseAPI({ units: [unit, otherUnit] }).then(base => {
      ({ token, wsId } = base);
      [unitId, otherUnitId] = base.unitIds;
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('keeps what was typed during the save unsaved, and sends it with the next save', () => {
    let patches = 0;
    cy.intercept('PATCH', `/api/workspaces/${wsId}/units/${unitId}/properties`, req => {
      patches += 1;
      req.continue(res => { res.setDelay(4000); });
    }).as('saveProps');
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
    cy.visit(`/#/a/${wsId}/${unitId}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
    startEditing();

    description().type('vorher');
    saveButton().click();
    // the save is under way: no second one can be started, and typing goes on
    saveButton().should('be.disabled');
    description().type(' danach');
    cy.wait('@saveProps').its('request.body.description').should('equal', 'vorher');

    description().should('have.value', 'vorher danach');
    saveButton().should('be.enabled');

    saveButton().click();
    cy.wait('@saveProps').its('request.body.description').should('equal', 'vorher danach');
    saveButton().should('be.disabled');
    cy.then(() => expect(patches, 'requests sent').to.equal(2));
    cy.getUnitPropertiesAPI(wsId, unitId, token).its('body.description').should('equal', 'vorher danach');
  });

  // leaving the unit while it is being saved waits for the save, rather than asking whether to save
  // or discard what is being saved (#2434). Each step checks first what must happen, so that the
  // dialog had its chance to appear before its absence is checked.
  it('lets the unit be left during the save, without asking about the changes being saved', () => {
    cy.intercept('PATCH', `/api/workspaces/${wsId}/units/*/properties`, req => {
      req.continue(res => { res.setDelay(4000); });
    }).as('saveProps');
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${otherUnitId}/properties`).as('loadProps');
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadUnit');
    cy.visit(`/#/a/${wsId}/${otherUnitId}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
    startEditing();

    description().clear().type('Wechsel');
    saveButton().click();
    saveButton().should('be.disabled');
    selectUnit(unit.shortname);
    // loaded only once the unit is left; startEditing needs the bar of the unit switched to
    cy.wait('@loadUnit', { requestTimeout: 15000 });
    cy.get('.unit-row.selected').should('contain.text', unit.shortname);
    saveOrDiscard().should('not.exist');
    cy.getUnitPropertiesAPI(wsId, otherUnitId, token).its('body.description').should('equal', 'Wechsel');

    startEditing();
    description().clear().type('Ende');
    saveButton().click();
    saveButton().should('be.disabled');
    cy.get('[data-cy="workspace-unit-end-edit-button"]').click();
    cy.get('[data-cy="workspace-unit-edit-button"]').should('exist');
    saveOrDiscard().should('not.exist');
    cy.getUnitPropertiesAPI(wsId, unitId, token).its('body.description').should('equal', 'Ende');
  });
});
