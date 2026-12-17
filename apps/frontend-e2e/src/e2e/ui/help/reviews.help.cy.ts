import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu, showAllUnits } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { atSceneTime, openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Aufgabenfolgen anlegen und teilen" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the dialog Aufgabenfolgen verwalten with one of two reviews chosen, two units of
// three in it, a password and comments allowed. The browser is logged in as the first user, an admin of the group
// with the Admin role. Workspaces, units, reviews and the password are invented.
describe('The help chapter on creating and sharing reviews', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: UnitData[];
    reviews: [string, string];
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      units: [
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: 'Brüche' },
        { shortname: 'BRUCH03', name: 'Brüche addieren', group: 'Brüche' }
      ],
      reviews: ['Brüche', 'Geometrie']
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [
        { shortname: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: 'Fractions' },
        { shortname: 'FRAC03', name: 'Adding fractions', group: 'Fractions' }
      ],
      reviews: ['Fractions', 'Geometry']
    }
  ];
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};

  beforeEach(() => {
    // the dialog is 1400 pixels wide, and scrolls sideways in a narrower window
    cy.viewport(1480, 900);
    atSceneTime();
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const {
          language, workspace, units, reviews
        } = scenes[i];
        ids[language] = { wsId, unitIds: [] };
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        units.forEach(unit => {
          cy.createUnitAPI(wsId, unit, token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            ids[language].unitIds.push(String(created.body));
          });
        });
        cy.addReviewAPI(wsId, reviews[1], token).its('status').should('equal', 201);
        cy.addReviewAPI(wsId, reviews[0], token).then(added => {
          expect(added.status, reviews[0]).to.equal(201);
          const [first, second] = ids[language].unitIds;
          cy.requestWorkspaceAPI('PATCH', `${wsId}/reviews/${added.body}`, token, {
            id: Number(added.body),
            name: reviews[0],
            password: 'Zebra24',
            settings: {
              reviewConfig: {
                showMetadata: true, showCoding: false, canComment: true, showOthersComments: true
              },
              bookletConfig: {}
            },
            units: [Number(first), Number(second)]
          }).its('status').should('equal', 200);
        });
      });
    });
  });

  scenes.forEach(({
    language, prefix, units, reviews
  }) => {
    describe(language, () => {
      it('shows the dialog for managing reviews', () => {
        const { wsId, unitIds } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        cy.intercept('GET', `/api/workspaces/${wsId}/reviews/*`).as('loadReview');
        openIn(prefix, `/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        goToWsMenu();
        cy.get('[data-cy="workspace-edit-unit-review-admin"]').click();
        cy.contains('mat-dialog-container [data-cy="unit-set-item"]', reviews[0]).click();
        cy.wait('@loadReview');
        cy.get(`[data-cy="workspace-select-unit-list-checkbox-${units[0].shortname}"] input`).should('be.checked');
        // chosen, a review shows its own units only
        showAllUnits();
        cy.get(`[data-cy="workspace-select-unit-list-checkbox-${units[2].shortname}"] input`)
          .should('not.be.checked');
        cy.get('[data-cy="workspace-review-config-name"]').should('have.value', reviews[0]);
        // the link can be copied: a saved password and units
        cy.get('[data-cy="workspace-review-menu-copy-review-link-button"] button').should('be.enabled');
        shoot(cy.get('mat-dialog-container'), language, 'reviews');
        cy.get('[data-cy="workspace-page-close"]').click();
        cy.get('mat-dialog-container').should('not.exist');
      });
    });
  });
});
