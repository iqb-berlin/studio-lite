import { primaryWorkspace, UnitData } from '../../../support/testData';
import { showAllUnits } from '../../../support/helpers';
import { createTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

/**
 * The workspace's own tabs stay open while its units change: by an import, a deletion, or the button that loads the
 * unit list anew. They loaded their units once, as they opened, and went on with those.
 */
describe('Workspace tabs while the units change', () => {
  const group = 'Gruppe T';
  const review = 'Folge T';
  const first: UnitData = { shortname: 'ALT1', name: 'Erste', group };
  const second: UnitData = { shortname: 'ALT2', name: 'Zweite', group };
  const third: UnitData = { shortname: 'ALT3', name: 'Dritte', group };
  let base: TestBase;

  const checkbox = (key: string) => `[data-cy="workspace-select-unit-list-checkbox-${key}"]`;
  const refreshUnits = () => {
    cy.intercept({ method: 'GET', pathname: `/api/workspaces/${base.wsId}/units` }).as('loadUnits');
    cy.get('[data-cy="workspace-update-units"]').click();
    cy.wait('@loadUnits');
  };
  const addUnit = (key: string) => {
    cy.createUnitAPI(base.wsId, { shortname: key, name: key, group }, base.token).then(created => {
      expect(created.status, key).to.equal(201);
      cy.updateUnitSchemeAPI(String(created.body), base.wsId, base.token).its('status').should('equal', 200);
    });
    refreshUnits();
    cy.get('studio-lite-unit-selection').should('contain', key);
  };

  before(() => {
    createTestBaseAPI({ units: [first, second, third] }).then(created => {
      base = created;
      cy.updateUnitSchemeAPI(base.unitIds[0], base.wsId, base.token).its('status').should('equal', 200);
      cy.addReviewAPI(base.wsId, review, base.token).then(added => {
        expect(added.status, review).to.equal(201);
        // not in the order of the list: the review keeps its own
        cy.updateReviewAPI(base.wsId, {
          id: Number(added.body), link: '', name: review, units: base.unitIds.map(Number).reverse()
        }, base.token).its('status').should('equal', 200);
      });
    });
  });

  it('shows a new unit in the coding report, and keeps its filter', () => {
    const report = '[data-cy="coding-report"] table';
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-reports"]').click();
    cy.get('[data-cy="workspace-reports-coding"]').click();
    cy.get(report).should('contain', first.shortname).and('contain', second.shortname);
    cy.get('[data-cy="coding-report-filter"]').type('NEU');
    cy.get(report).should('not.contain', first.shortname);

    addUnit('NEU_KODIERBERICHT');

    cy.get(report).should('contain', 'NEU_KODIERBERICHT').and('not.contain', first.shortname);
  });

  it('offers a new unit for the codebook', () => {
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-reports"]').click();
    cy.get('[data-cy="workspace-reports-codebook"]').click();
    cy.get(`[data-cy="coding-book"] ${checkbox(first.shortname)} input`).check({ force: true });

    addUnit('NEU_CODEBOOK');

    cy.get(`[data-cy="coding-book"] ${checkbox('NEU_CODEBOOK')}`).should('exist');
    cy.get(`[data-cy="coding-book"] ${checkbox(first.shortname)} input`).should('be.checked');
  });

  // saving a group takes it from every unit not sent: one the page did not know of lost its group
  it('keeps a new unit in its group when the group open meanwhile is saved', () => {
    cy.intercept('PATCH', '/api/workspaces/*/units/group-name').as('saveGroup');
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-groups"]').click();
    cy.get(`[data-cy="group-manage"] ${checkbox(second.shortname)} input`)
      .should('be.checked')
      .uncheck({ force: true });

    addUnit('NEU_GRUPPE');

    cy.get(`[data-cy="group-manage"] ${checkbox('NEU_GRUPPE')} input`).should('be.checked');
    cy.get(`[data-cy="group-manage"] ${checkbox(second.shortname)} input`).should('not.be.checked');
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.contains('[data-cy="group-manage"] studio-lite-save-changes button', json.workspace.save).click();
    });
    cy.wait('@saveGroup').its('response.statusCode').should('equal', 200);
    cy.getUnitsByWsAPI(base.wsId, base.token).then(response => {
      const units: { key: string; groupName?: string }[] = response.body;
      const groupOf = (key: string) => units.find(unit => unit.key === key)?.groupName || '';
      expect(groupOf('NEU_GRUPPE')).to.equal(group);
      expect(groupOf(second.shortname)).to.equal('');
    });
  });

  it('offers a new unit for a review, and counts one deleted no longer without asking to save', () => {
    const view = '[data-cy="workspace-review-view-units"]';
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-reviews"]').click();
    cy.get(view).should('contain', '3');
    showAllUnits();

    addUnit('NEU_REVIEW');
    cy.get(`[data-cy="reviews"] ${checkbox('NEU_REVIEW')} input`).should('not.be.checked');
    cy.get(view).should('contain', '3');

    cy.deleteUnitsAPI([base.unitIds[1]], base.wsId, base.token).its('status').should('equal', 200);
    refreshUnits();

    cy.get(view).should('contain', '2');
    // the list still shows all units, not only those chosen
    cy.get(`[data-cy="reviews"] ${checkbox('NEU_REVIEW')} input`).should('not.be.checked');
    cy.contains('[data-cy="reviews"] [data-cy="unit-set-item"]', review)
      .find('[data-cy="unit-set-item-count"]').should('contain', '2');
    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.url().should('match', /\/overview$/);
    cy.get('mat-dialog-container').should('not.exist');
  });

  // the list of the units does not know the new one yet: saved after the first tick, the review lost it
  it('keeps a unit in a review that was added to it elsewhere since the tab opened', () => {
    const other = 'Folge U';
    const page = '[data-cy="reviews"]';
    cy.addReviewAPI(base.wsId, other, base.token).then(added => {
      const reviewId = String(added.body);
      cy.visitWs(primaryWorkspace);
      cy.get('[data-cy="workspace-routes-reviews"]').click();
      cy.get(`${page} ${checkbox(first.shortname)} input`).should('be.checked');

      cy.createUnitAPI(base.wsId, { shortname: 'NEU_FREMD', name: 'Fremd' }, base.token).then(created => {
        const unitIds = [base.unitIds[0], created.body].map(Number);
        cy.updateReviewAPI(base.wsId, {
          id: Number(reviewId), link: '', name: other, units: unitIds
        }, base.token).its('status').should('equal', 200);
        cy.contains(`${page} [data-cy="unit-set-item"]`, other).click();
        cy.get('[data-cy="workspace-review-view-units"]').should('contain', '2');
        showAllUnits();
        cy.get(`${page} ${checkbox(third.shortname)} input`).check({ force: true });

        cy.get('[data-cy="selection-scope-selected-only"] button').should('have.attr', 'aria-checked', 'false');
        cy.intercept('PATCH', '/api/workspaces/*/reviews/*').as('saveReview');
        cy.translate(Cypress.expose('locale')).then(json => {
          cy.contains(`${page} studio-lite-save-changes button`, json.workspace.save).click();
        });
        cy.wait('@saveReview').its('response.statusCode').should('equal', 200);
        cy.getReviewAPI(base.wsId, reviewId, base.token).then(response => {
          expect(response.body.units).to.have.members([...unitIds, Number(base.unitIds[2])]);
        });
      });
    });
  });

  // the page stayed on the old name, and saving brought the old group back
  it('leaves a group renamed elsewhere while a unit is unticked in it', () => {
    const renamed = 'Gruppe U';
    const page = '[data-cy="group-manage"]';
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-routes-groups"]').click();
    cy.get(`${page} [data-cy="unit-set-name"]`).should('contain', group);
    cy.get(`${page} ${checkbox(first.shortname)} input`).should('be.checked').uncheck({ force: true });

    cy.renameUnitGroupAPI(base.wsId, group, renamed, base.token).its('status').should('equal', 200);
    refreshUnits();

    cy.get(`${page} [data-cy="unit-set-name"]`).should('contain', renamed);
    cy.get(`${page} ${checkbox(first.shortname)} input`).should('be.checked');
    cy.get(`${page} [data-cy="unit-set-item-name"]`).should('not.contain', group);
  });
});
