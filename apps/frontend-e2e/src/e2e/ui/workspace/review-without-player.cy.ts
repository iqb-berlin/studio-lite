import { UnitData } from '../../../support/testData';
import { createTestBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';

/**
 * A unit of a review that has no player the studio has installed is not shown, and the notice in its place says
 * why. It does not send the reader to *Eigenschaften*, as the preview in the workspace does: a review has none,
 * and whoever opened it by its link cannot assign a player (#2584). The unit tests of UnitPlayerComponent check the
 * same for a player that is named but not installed.
 */
describe('A unit without player in a review (#2584)', () => {
  const unit: UnitData = { shortname: 'NO_PLAYER', name: 'Ohne Player', group: '' };
  const reviewName = 'Ohne Player';
  let reviewId = '';

  before(() => {
    createTestBaseAPI({ units: [unit] }).then(base => {
      cy.addReviewAPI(base.wsId, reviewName, base.token).then(created => {
        expect(created.status, reviewName).to.equal(201);
        reviewId = String(created.body);
        cy.getReviewAPI(base.wsId, reviewId, base.token).then(stored => {
          expect(stored.status, 'link of the review').to.equal(200);
          cy.updateReviewAPI(base.wsId, {
            id: created.body, link: stored.body.link, name: reviewName, units: base.unitIds.map(Number)
          }, base.token).its('status').should('equal', 200);
        });
      });
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('says that the unit cannot be shown, without pointing to the properties', () => {
    cy.visit(`/#/review/${reviewId}/u/0`);
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.contains('studio-lite-unit-player .message', json.review['no-player']).should('be.visible');
      cy.get('studio-lite-unit-player .message').should('not.contain', json.workspace['no-player']);
    });
  });
});
