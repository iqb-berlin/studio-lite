import { secondaryWorkspace, UnitData } from '../../../support/testData';
import {
  FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu, startEditing, waitForSuccess
} from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

/**
 * Moving and submitting from *Weitere Funktionen* leave the open unit first, which asks about its unsaved
 * changes. *Abbrechen* there cancels the whole act: until #2583 the units chosen, the open one among them, were
 * moved or submitted all the same, and its changes were lost. Returning goes the same way as submitting; that
 * branch is checked in edit-unit-button.component.spec.ts.
 */
describe('Cancelling the question about unsaved changes before acting on units (#2583)', () => {
  const units: Record<'moved' | 'submitted', UnitData> = {
    moved: { shortname: 'CANCEL_MOVE', name: 'Verschieben', group: '' },
    submitted: { shortname: 'CANCEL_SUBMIT', name: 'Abgeben', group: '' }
  };
  let base: TestBase;

  const description = () => cy.get('textarea[formcontrolname="description"]');
  const unitKeysOf = (wsId: string) => cy.getUnitsByWsAPI(wsId, base.token)
    .then(resp => (resp.body as { key: string }[]).map(unit => unit.key));

  /** Opens the properties of the unit and leaves a change of its description unsaved. */
  const changeUnit = (unitId: string): void => {
    // loaded anew, so that nothing a test before left on the page, such as a notice, covers this one; the unit is
    // opened only then, so that the properties waited for are those of the page that is typed into
    cy.reload();
    cy.intercept('GET', `/api/workspaces/${base.wsId}/units/${unitId}/properties`).as('loadProps');
    cy.visit(`/#/a/${base.wsId}/${unitId}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
    startEditing();
    description().type('Entwurf');
  };

  /**
   * Answers the question with *Abbrechen*, then saves the change it kept. The act was cancelled if the unit is
   * still open with its change, the change can be saved, and no request of the act was sent before the save.
   */
  const cancelAndSave = (unitId: string, actAlias: string): void => {
    // the host element of the dialog has no size of its own
    cy.get('studio-lite-save-or-discard mat-dialog-actions').should('be.visible');
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.contains('studio-lite-save-or-discard button', json.cancel).click();
    });
    cy.get('studio-lite-save-or-discard').should('not.exist');
    cy.url().should('contain', `/${unitId}/properties`);
    description().should('have.value', 'Entwurf');
    cy.intercept('PATCH', `/api/workspaces/${base.wsId}/units/${unitId}/properties`).as('saveProps');
    cy.get('[data-cy="workspace-unit-save-button"]').click();
    waitForSuccess('@saveProps');
    cy.get(`${actAlias}.all`).should('have.length', 0);
    cy.getUnitPropertiesAPI(base.wsId, unitId, base.token).its('body.description').should('equal', 'Entwurf');
  };

  before(() => {
    createTestBaseAPI({ units: [units.moved, units.submitted] }).then(created => {
      base = created;
      cy.getUserIdAPI(base.token).then(authData => {
        const workspaces = (authData.body.workspaces as { workspaces: { id: number; name: string }[] }[])
          .flatMap(group => group.workspaces);
        const secondaryId = String(workspaces.find(workspace => workspace.name === secondaryWorkspace)?.id);
        cy.dropboxWsAPI(base.wsId, secondaryId, base.token).its('status').should('equal', 200);
      });
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('moves no unit', () => {
    const [unitId] = base.unitIds;
    changeUnit(unitId);
    cy.intercept('PATCH', '/api/workspaces/*/units/workspace-id').as('move');
    goToWsMenu();
    cy.get('[data-cy="workspace-edit-unit-move-unit"]').click();
    cy.get('mat-dialog-container mat-select').click();
    cy.contains('mat-option', secondaryWorkspace).click();
    // the open unit is chosen already
    cy.get(`[data-cy="workspace-select-unit-list-checkbox-${units.moved.shortname}"] input`).should('be.checked');
    cy.get('[data-cy="workspace-move-unit-button"]').click();

    cancelAndSave(unitId, '@move');
    unitKeysOf(base.wsId).should('include', units.moved.shortname);
  });

  it('submits no unit', () => {
    const unitId = base.unitIds[1];
    changeUnit(unitId);
    cy.intercept('PATCH', '/api/workspaces/*/units/drop-box-history').as('submit');
    goToWsMenu();
    cy.get('[data-cy="workspace-edit-unit-submit-units"]').click();
    // the open unit is chosen already
    cy.get(`[data-cy="workspace-select-unit-list-checkbox-${units.submitted.shortname}"] input`)
      .should('be.checked');
    cy.get('[data-cy="workspace-select-unit-button"]').click();

    cancelAndSave(unitId, '@submit');
  });
});
