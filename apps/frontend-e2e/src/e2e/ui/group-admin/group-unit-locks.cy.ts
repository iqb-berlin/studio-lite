import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, standardUser, UnitData } from '../../../support/testData';
import { clickIndexTabWsgAdmin, holdUnitLockAPI, showTabAgain } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The group admin's table of units shows who edits which unit, and takes the unit from them (#2416). The
// browser is logged in as the first user, the admin of the group; another user edits a unit, through the API.
// The admin edits two units of the second workspace as well: one in another tab -- under the browser's own
// session --, one in another browser -- under the session the first user's account was created with (#2445).
describe('The units someone edits, in the group administration', () => {
  const unit: UnitData = { shortname: 'G2416', name: 'Bearbeitet', group: '' };
  const inOtherTab: UnitData = { shortname: 'G2445T', name: 'Im anderen Tab', group: '' };
  const inOtherBrowser: UnitData = { shortname: 'G2445B', name: 'Im anderen Browser', group: '' };
  const takenLater: UnitData = { shortname: 'G2448', name: 'Später genommen', group: '' };
  const ids = {
    wsId: '', unitId: '', adminToken: '', secondaryWsId: '', inOtherTab: '', inOtherBrowser: '', takenLater: ''
  };
  // Holds the unit's lock among the browser's tabs (TabLockService, by its name there), as the tab editing it
  // does: a lock of the session that no tab holds would be given back within two minutes (#2414).
  const holdAsAnotherTab = (unitId: string) => cy.window().then(win => {
    win.navigator.locks.request(`studio-lite-unit-${unitId}`, () => new Promise<void>(() => {}));
  });

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      ids.wsId = base.wsId;
      ids.adminToken = base.token;
      ids.secondaryWsId = base.secondaryWsId;
      cy.createUnitAPI(base.wsId, unit, base.token).then(resp => {
        expect(resp.status, unit.shortname).to.equal(201);
        ids.unitId = String(resp.body);
      });
      cy.createUnitAPI(base.wsId, takenLater, base.token).then(resp => {
        expect(resp.status, takenLater.shortname).to.equal(201);
        ids.takenLater = String(resp.body);
      });
      cy.createUnitAPI(base.secondaryWsId, inOtherTab, base.token).then(resp => {
        expect(resp.status, inOtherTab.shortname).to.equal(201);
        ids.inOtherTab = String(resp.body);
      });
      cy.createUnitAPI(base.secondaryWsId, inOtherBrowser, base.token).then(resp => {
        expect(resp.status, inOtherBrowser.shortname).to.equal(201);
        ids.inOtherBrowser = String(resp.body);
        cy.requestWorkspaceAPI('POST', `${base.secondaryWsId}/units/${ids.inOtherBrowser}/lock`, base.token)
          .its('status').should('equal', 201);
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
    row().find('[data-cy="wsg-admin-delete-unit"]').should('have.attr', 'aria-disabled', 'true');
    row().find('[data-cy="wsg-admin-unit-lock"]').trigger('mouseenter');
    cy.get('.mat-mdc-tooltip').should('contain.text', `${standardUser.username} bearbeitet diese Aufgabe seit`);

    // named by when it was taken, in the query (#2416)
    cy.intercept({ method: 'DELETE', pathname: `/api/workspace-groups/*/unit-locks/${ids.unitId}` }).as('revoke');
    row().find('[data-cy="wsg-admin-unit-lock"]').click();
    cy.get('mat-dialog-container')
      .should('contain.text', `${standardUser.username} bearbeitet „${unit.shortname}“ seit`)
      .contains('button', 'Entziehen')
      .click();
    cy.wait('@revoke').its('response.statusCode').should('equal', 200);

    row().find('[data-cy="wsg-admin-unit-lock"]').should('not.exist');
    row().find('[data-cy="wsg-admin-delete-unit"]').should('not.have.attr', 'aria-disabled');
    cy.requestWorkspaceAPI('GET', `${ids.wsId}/units/locks`, ids.adminToken).its('body').should('deep.equal', []);
  });

  it('names the admin\'s own editing in this and in another browser, and takes it once confirmed', () => {
    const row = (key: string) => cy.contains('tr', key);
    cy.findAdminGroupSettings(baseGroup).click();
    // held after the visit: loading the page anew lets go of the browser's lock
    holdAsAnotherTab(ids.inOtherTab);
    holdUnitLockAPI(ids.secondaryWsId, ids.inOtherTab);
    clickIndexTabWsgAdmin('units');
    row(inOtherBrowser.shortname).find('[data-cy="wsg-admin-unit-lock"]').trigger('mouseenter');
    cy.get('.mat-mdc-tooltip').should('contain.text', 'in einem anderen Browser.');
    row(inOtherBrowser.shortname).find('[data-cy="wsg-admin-unit-lock"]').trigger('mouseleave');
    row(inOtherTab.shortname).find('[data-cy="wsg-admin-unit-lock"]').trigger('mouseenter');
    cy.get('.mat-mdc-tooltip').should('contain.text', 'in diesem Browser.');

    cy.intercept({ method: 'DELETE', pathname: `/api/workspace-groups/*/unit-locks/${ids.inOtherTab}` })
      .as('revokeOwn');
    row(inOtherTab.shortname).find('[data-cy="wsg-admin-unit-lock"]').click();
    cy.get('mat-dialog-container')
      .should('contain.text', `Sie bearbeiten „${inOtherTab.shortname}“ seit`)
      .contains('button', 'Entziehen')
      .click();
    cy.wait('@revokeOwn').its('response.statusCode').should('equal', 200);

    row(inOtherTab.shortname).find('[data-cy="wsg-admin-unit-lock"]').should('not.exist');
    row(inOtherBrowser.shortname).find('[data-cy="wsg-admin-unit-lock"]').should('exist');
    cy.requestWorkspaceAPI('GET', `${ids.secondaryWsId}/units/locks`, ids.adminToken)
      .its('body')
      .then(locks => expect((locks as { unitId: number }[]).map(lock => lock.unitId))
        .to.deep.equal([Number(ids.inOtherBrowser)]));
  });

  // The table asks every minute, and at once when the tab is shown again (#2448): that is the way taken here, as
  // a held clock trips the timers of rxjs. The minute itself is checked in units.component.spec.
  it('marks a unit once someone takes it after the table opened, and unmarks it once it is given back', () => {
    const row = () => cy.contains('tr', takenLater.shortname);
    cy.findAdminGroupSettings(baseGroup).click();
    clickIndexTabWsgAdmin('units');
    row().find('[data-cy="wsg-admin-delete-unit"]').should('not.have.attr', 'aria-disabled');
    row().find('[data-cy="wsg-admin-unit-lock"]').should('not.exist');

    cy.loginAPI(standardUser.username, standardUser.password).then(session => {
      expect(session.status, 'login of the user who edits').to.equal(201);
      const token = session.body.accessToken;
      cy.requestWorkspaceAPI('POST', `${ids.wsId}/units/${ids.takenLater}/lock`, token)
        .its('status').should('equal', 201);
      showTabAgain();
      row().find('[data-cy="wsg-admin-unit-lock"]').should('exist');
      row().find('[data-cy="wsg-admin-delete-unit"]').should('have.attr', 'aria-disabled', 'true');

      cy.requestWorkspaceAPI('DELETE', `${ids.wsId}/units/${ids.takenLater}/lock`, token)
        .its('status').should('equal', 200);
      showTabAgain();
      row().find('[data-cy="wsg-admin-unit-lock"]').should('not.exist');
      row().find('[data-cy="wsg-admin-delete-unit"]').should('not.have.attr', 'aria-disabled');
    });
  });
});
