import { AccessLevel } from '@studio-lite/shared-code';
import { standardUser } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The tabs and windows of a browser share the login. A tab open in a unit went on showing the account it was built
// for while another tab logged in to another one, and what it saved went out in that account's name (#2440).
// Cypress has no second tab: the spec stores the other login and sends the event the browser sends to every tab
// but the one that wrote.
describe('A login in another tab', () => {
  let wsId = '';
  let unitId = '';

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      wsId = base.wsId;
      cy.createUnitAPI(base.wsId, { shortname: 'TAB1', name: 'TAB1', group: '' }, base.token).then(created => {
        expect(created.status, 'unit').to.equal(201);
        unitId = String(created.body);
      });
    });
  });

  // logged in as the administrator by the test base
  it('reloads the tab at the start page, with the other account and a notice why', () => {
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
    cy.visit(`/#/a/${wsId}/${unitId}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });

    cy.loginAPI(standardUser.username, standardUser.password).then(session => {
      expect(session.status, 'login in the other tab').to.equal(201);
      cy.window().then(win => {
        win.localStorage.setItem('id_token', session.body.accessToken);
        win.localStorage.setItem('refresh_token', session.body.refreshToken);
        win.dispatchEvent(new win.StorageEvent('storage', {
          key: 'id_token',
          newValue: session.body.accessToken,
          storageArea: win.localStorage
        }));
      });
    });

    cy.location('hash').should('equal', '#/home');
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-snack-bar-container').should('contain.text', json.home['login-changed-elsewhere']);
    });
    cy.get('.system-info').should('contain.text', standardUser.username);
  });
});
