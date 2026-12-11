import { primaryWorkspace, UnitData } from '../../../support/testData';
import { goToWsMenu, selectUnit } from '../../../support/helpers';
import { createTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

const firstUnit: UnitData = { shortname: 'TABS1', name: 'Erste', group: '' };
const secondUnit: UnitData = { shortname: 'TABS2', name: 'Zweite', group: '' };

/**
 * The tabs of the workspace beside its overview. The menu leads to them rather than opening dialogs, and a
 * report asked for from a unit starts with that unit chosen, as the dialog did.
 */
describe('Workspace tabs', () => {
  let base: TestBase;
  const checkbox = (unit: UnitData) => `[data-cy="workspace-select-unit-list-checkbox-${unit.shortname}"] input`;

  before(() => {
    createTestBaseAPI({ units: [firstUnit, secondUnit] }).then(created => {
      base = created;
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
});
