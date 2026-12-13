import { AccessLevel } from '@studio-lite/shared-code';
import { standardUser } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, login, logout } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The button that loads the unit list anew stands in the line above the list that counts its groups and
// units, and that line stands in an empty workspace as well (#2382). A unit someone else creates meanwhile
// appears only after the click. A reader, who may change nothing in the workspace, loads the list anew too.
describe('Loading the unit list anew', () => {
  const unit = { shortname: 'NEU1', name: 'Neu', group: '' };
  let wsId = '';
  let token = '';

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Commenter }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      wsId = base.wsId;
      token = base.token;
    });
  });

  it('shows a unit created meanwhile, from the line above the list of an empty workspace', () => {
    logout();
    login(standardUser.username, standardUser.password);
    cy.intercept({ method: 'GET', pathname: `/api/workspaces/${wsId}/units` }).as('loadUnits');
    cy.visit(`/#/a/${wsId}`);
    cy.wait('@loadUnits', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });

    cy.createUnitAPI(wsId, unit, token).its('status').should('equal', 201);
    cy.get('studio-lite-unit-selection').should('not.contain', unit.shortname);

    cy.get('[data-cy="unit-groups-info"] [data-cy="workspace-update-units"]').click();
    cy.wait('@loadUnits');
    cy.get('studio-lite-unit-selection').should('contain', unit.shortname);
  });
});
