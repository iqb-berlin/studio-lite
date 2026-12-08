import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, standardUser, UnitData } from '../../../support/testData';
import { clickIndexTabWsgAdmin } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The group admin's table of units shows who edits which unit, and takes the unit from them (#2416). The
// browser is logged in as the first user, the admin of the group; another user edits a unit, through the API.
describe('The units someone edits, in the group administration', () => {
  const unit: UnitData = { shortname: 'G2416', name: 'Bearbeitet', group: '' };
  const ids = { wsId: '', unitId: '', adminToken: '' };

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      ids.wsId = base.wsId;
      ids.adminToken = base.token;
      cy.createUnitAPI(base.wsId, unit, base.token).then(resp => {
        expect(resp.status, unit.shortname).to.equal(201);
        ids.unitId = String(resp.body);
      });
    });
    cy.loginAPI(standardUser.username, standardUser.password).then(session => {
      expect(session.status, 'login of the user who edits').to.equal(201);
      cy.requestWorkspaceAPI('POST', `${ids.wsId}/units/${ids.unitId}/lock`, session.body.accessToken)
        .its('status').should('equal', 201);
    });
  });

  it('shows who edits a unit, and takes the unit from them once confirmed', () => {
    const row = () => cy.contains('tr', unit.shortname);
    cy.findAdminGroupSettings(baseGroup).click();
    clickIndexTabWsgAdmin('units');
    row().find('[data-cy="wsg-admin-unit-lock"]').trigger('mouseenter');
    cy.get('.mat-mdc-tooltip').should('contain.text', `${standardUser.username} bearbeitet diese Aufgabe seit`);

    // named by when it was taken, in the query (#2416)
    cy.intercept({ method: 'DELETE', pathname: `/api/workspace-groups/*/unit-locks/${ids.unitId}` }).as('revoke');
    row().find('[data-cy="wsg-admin-revoke-unit-lock"]').click();
    cy.get('mat-dialog-container')
      .should('contain.text', `${standardUser.username} bearbeitet „${unit.shortname}“ seit`)
      .contains('button', 'Entziehen')
      .click();
    cy.wait('@revoke').its('response.statusCode').should('equal', 200);

    row().find('[data-cy="wsg-admin-unit-lock"]').should('not.exist');
    row().find('[data-cy="wsg-admin-revoke-unit-lock"]').should('not.exist');
    cy.requestWorkspaceAPI('GET', `${ids.wsId}/units/locks`, ids.adminToken).its('body').should('deep.equal', []);
  });
});
