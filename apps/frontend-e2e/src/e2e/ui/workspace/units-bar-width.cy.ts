import { AccessLevel } from '@studio-lite/shared-code';
import { standardUser } from '../../../support/testData';
import {
  FIRST_WORKSPACE_REQUEST_TIMEOUT, login, logout, startEditing
} from '../../../support/helpers';
import { createGroupAdminBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';

// The bar above the unit list stays usable however narrow the list is dragged: its buttons lose
// their labels, then stand one below the other, and at last float below the tabs beside the list.
// It used to be clipped with the list (#2382). The button that loads the list anew, beside "Übersicht"
// above the list, stays usable as well, and the floating bar leaves it free. Clicks go without `force`,
// so a clipped or covered button fails the test.
describe('The bar above a narrowed unit list', () => {
  const unit = { shortname: 'BAR1', name: 'Leiste', group: '' };
  let wsId = '';
  let unitId = '';

  const unitListPane = () => cy.get('studio-lite-splitter-pane').first();

  /** drags the gutter beside the unit list so that the list is `width` pixels wide */
  const dragUnitListTo = (width: number) => {
    cy.get('studio-lite-splitter-gutter .hotspot').first()
      .trigger('pointerdown', { eventConstructor: 'PointerEvent', pointerId: 1, button: 0 });
    cy.window().trigger('pointermove', {
      eventConstructor: 'PointerEvent', pointerId: 1, clientX: width, clientY: 300
    });
    cy.window().trigger('pointerup', {
      eventConstructor: 'PointerEvent', pointerId: 1, clientX: width, clientY: 300
    });
    unitListPane().should($pane => {
      expect($pane[0].getBoundingClientRect().width).to.be.closeTo(width, 1);
    });
  };

  const openUnit = () => {
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
    cy.visit(`/#/a/${wsId}/${unitId}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
  };

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Commenter }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      wsId = base.wsId;
      cy.createUnitAPI(base.wsId, unit, base.token).then(created => {
        expect(created.status, unit.shortname).to.equal(201);
        unitId = String(created.body);
      });
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('shows a reader the read-only lock, and lets them load the list anew, at every width', () => {
    logout();
    login(standardUser.username, standardUser.password);
    openUnit();
    cy.get('[data-cy="units-area-no-access-level"]').should('be.visible');
    [180, 90, 30].forEach(width => {
      dragUnitListTo(width);
      cy.get('[data-cy="units-area-no-access-level-icon"]').should('be.visible');
      cy.intercept({ method: 'GET', pathname: `/api/workspaces/${wsId}/units` }).as(`loadUnits${width}`);
      // the list asked for anew; unchanged, the server may answer 304
      cy.get('[data-cy="workspace-update-units"]').click();
      cy.wait(`@loadUnits${width}`);
    });
  });

  it('lets a writer start editing, discard, save and stop editing at every width', () => {
    logout();
    login(Cypress.expose('username'), Cypress.expose('password'));
    openUnit();
    // a unit opens for reading; the writer starts editing it from the bar (#87)
    [180, 90, 30].forEach(width => {
      dragUnitListTo(width);
      cy.get('[data-cy="workspace-unit-edit-button"]').should('be.visible');
    });
    startEditing();
    [180, 90, 30].forEach(width => {
      dragUnitListTo(width);
      cy.intercept('PATCH', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('saveProps');
      cy.get('textarea[formcontrolname="description"]').type(`${width}`);
      cy.get('[data-cy="workspace-unit-discard-button"]').should('be.visible').and('be.enabled');
      cy.get('[data-cy="workspace-unit-end-edit-button"]').should('be.visible');
      cy.get('[data-cy="workspace-unit-save-button"]').click();
      cy.wait('@saveProps').its('response.statusCode').should('equal', 200);
    });
    // floating, the bar leaves the tabs beside the list free
    cy.get('[data-cy="workspace-routes-metadata"]').click();
    cy.url().should('contain', '/metadata');
  });
});
