import {
  primaryWorkspace, secondaryWorkspace, UnitData
} from '../../../support/testData';
import { clickIndexTabAdmin } from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

// The module card of a workspace's overview, over all workspaces: a row per workspace
describe('Admin workspaces: the modules of the units', () => {
  const older: UnitData = {
    shortname: 'ADMOD1', name: 'Ältere', group: '', player: 'verona-test-player@2.0'
  };
  const missing: UnitData = {
    shortname: 'ADMOD2', name: 'Fehlende', group: '', player: 'verona-test-player@1.5'
  };
  const olderElsewhere: UnitData = { ...older, shortname: 'ADMOD3' };
  let base: TestBase;
  let secondaryId = '';

  before(() => {
    createTestBaseAPI({ units: [older, missing] })
      .then(created => {
        base = created;
        cy.addModuleAPI('verona-test-player-2.0.0.html', base.token).its('status').should('equal', 201);
        cy.addModuleAPI('verona-test-player-2.1.0.html', base.token).its('status').should('equal', 201);
        cy.getWsByGroupAPI(base.groupId, base.token).then(workspaces => {
          expect(workspaces.status, 'workspaces of the group').to.equal(200);
          const secondary = (workspaces.body as { id: number, name: string }[])
            .find(({ name }) => name === secondaryWorkspace);
          expect(secondary, secondaryWorkspace).not.to.equal(undefined);
          secondaryId = String(secondary?.id);
          cy.createUnitAPI(secondaryId, olderElsewhere, base.token).its('status').should('equal', 201);
        });
      });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('counts the modules per workspace on opening the tab, and leads from a workspace to its overview', () => {
    cy.intercept('GET', '/api/workspace-groups/report').as('report');
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('workspaces');
    cy.wait('@report').its('response.statusCode').should('equal', 200);
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('.info').should('contain', json.admin['issue-count-info']
        .replace('{{count}}', '2')
        .replace('{{issue}}', json.admin.workspaces));
    });
    cy.get('[data-cy="admin-workspaces-modules"] table').should('be.visible');

    cy.translate(Cypress.expose('locale')).then(json => {
      const status = json['workspace-overview']['module-status'];
      cy.get('[data-cy="admin-workspaces-module-status"]').should(found => {
        expect(Cypress._.map(found, element => element.innerText.trim())).to.deep.equal([status.missing, status.older]);
      });
    });
    // each workspace by id, name and group id, with its units per version: not installed, older
    cy.get('[data-cy="admin-workspaces-module-row"]').should(rows => {
      expect(Cypress._.map(rows, row => [
        (row.querySelector('[data-cy="admin-workspaces-module-id"]') as HTMLElement).innerText.trim(),
        (row.querySelector('[data-cy="admin-workspaces-module-name"]') as HTMLElement).innerText.trim(),
        (row.querySelector('[data-cy="admin-workspaces-module-group-id"]') as HTMLElement).innerText.trim(),
        ...Cypress._.map(
          row.querySelectorAll('[data-cy="admin-workspaces-module-cell"]'),
          cell => (cell as HTMLElement).innerText.trim()
        )
      ])).to.deep.equal([
        [secondaryId, secondaryWorkspace, base.groupId, '', '1'],
        [base.wsId, primaryWorkspace, base.groupId, '1', '1']
      ]);
    });
    cy.contains('[data-cy="admin-workspaces-module-row"]', primaryWorkspace)
      .find('[data-cy="admin-workspaces-module-id"] a')
      .click();
    cy.then(() => {
      cy.url().should('include', `/a/${base.wsId}/overview`);
    });
  });

  // the report counts modules, not units: they are asked for when a number is clicked
  it('lists the units behind a number, each a link to it in its workspace', () => {
    cy.intercept('GET', `/api/workspaces/${base.wsId}/units/overview`).as('overview');
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('workspaces');

    // the column of the older version, in the row of the primary workspace
    cy.contains('[data-cy="admin-workspaces-module-row"]', primaryWorkspace)
      .find('[data-cy="admin-workspaces-module-cell"]')
      .eq(1)
      .find('[data-cy="admin-workspaces-module-count"]')
      .click();
    cy.wait('@overview').its('response.statusCode').should('equal', 200);

    cy.get('[data-cy="workspace-overview-unit-list"] tbody a').should(links => {
      expect(Cypress._.map(links, link => link.innerText.trim())).to.deep.equal([older.shortname]);
    });
    cy.get('[data-cy="workspace-overview-unit-list"] tbody a').click();
    cy.url().should('match', new RegExp(`/a/${base.wsId}/\\d+`));
  });
});
