import {
  baseGroup,
  primaryWorkspace,
  secondaryWorkspace,
  moveCopyUnits
} from '../../../support/testData';
import {
  addUnitFromExisting,
  goToWsMenu,
  moveUnit
} from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';

describe('Workspace Unit Move & Copy Operations', () => {
  before(() => {
    createTestBaseAPI({
      units: [moveCopyUnits.copySource, moveCopyUnits.moveTarget, moveCopyUnits.copyTarget]
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('creates unit from existing unit within same workspace', () => {
    cy.visitWs(primaryWorkspace);
    addUnitFromExisting(`${baseGroup}: ${primaryWorkspace}`, moveCopyUnits.copySource, moveCopyUnits.newFromExisting);
    // no one else can edit it yet (#2459)
    cy.get('[data-cy="workspace-unit-end-edit-button"]').should('exist');
    cy.visitWs(primaryWorkspace);
    cy.contains(moveCopyUnits.copySource.shortname).should('exist');
    cy.contains(moveCopyUnits.newFromExisting.shortname).should('exist');
  });

  it('moves unit to another workspace and verifies removal from source workspace', () => {
    moveUnit(primaryWorkspace, secondaryWorkspace, moveCopyUnits.moveTarget);
    cy.visitWs(secondaryWorkspace);
    cy.contains(moveCopyUnits.moveTarget.shortname).should('exist');
    cy.visitWs(primaryWorkspace);
    cy.contains(moveCopyUnits.moveTarget.shortname).should('not.exist');
  });

  it('copies unit to another workspace and verifies target workspace', () => {
    cy.visitWs(primaryWorkspace);
    goToWsMenu();
    cy.get('[data-cy="workspace-edit-unit-copy-unit"]').click();
    cy.get('mat-select').click();
    cy.get(`mat-option:contains("${secondaryWorkspace}")`).click();
    cy.get(`[data-cy="workspace-select-unit-list-checkbox-${moveCopyUnits.copyTarget.shortname}"]`).click();
    cy.clickDataCyWithResponseCheck(
      '[data-cy="workspace-move-unit-button"]',
      [200, 201],
      '/api/workspaces/*/units',
      'POST',
      'copyUnit'
    );
    cy.visitWs(secondaryWorkspace);
    cy.contains(moveCopyUnits.copyTarget.shortname).should('exist');
    cy.visitWs(primaryWorkspace);
    cy.contains(moveCopyUnits.copyTarget.shortname).should('exist');
  });

  // #2388: reported as an incomplete submission. The copy above put the unit into both workspaces.
  it('reports a unit whose key the target workspace has as an incomplete move', () => {
    moveUnit(primaryWorkspace, secondaryWorkspace, moveCopyUnits.copyTarget);

    cy.get('studio-lite-request-message h1').should('contain.text', 'Aufgaben verschieben - unvollständig');
    cy.get('studio-lite-request-message').should('contain.text', moveCopyUnits.copyTarget.shortname);
  });
});
