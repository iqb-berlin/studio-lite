import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, startEditing } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scenes of the help chapter "Speichern, Verwerfen, Verlassen" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the question after "Verwerfen" and the question when a unit with unsaved changes
// is left. The browser is logged in as the first user, the group's admin. Workspaces and units are invented.
describe('The help chapter on saving', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: UnitData[];
    description: string;
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      units: [
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: '' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: '' }
      ],
      description: 'Für die 4. Klasse'
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [
        { shortname: 'FRAC01', name: 'Comparing fractions', group: '' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: '' }
      ],
      description: 'For year 4'
    }
  ];
  // of each language: the workspace, and the units in their order
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};

  beforeEach(() => {
    cy.viewport(1280, 720);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, units } = scenes[i];
        ids[language] = { wsId, unitIds: [] };
        cy.renameWsAPI(wsId, workspace, base.token).its('status').should('equal', 200);
        units.forEach(unit => {
          cy.createUnitAPI(wsId, unit, base.token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            ids[language].unitIds.push(String(created.body));
          });
        });
      });
    });
  });

  scenes.forEach(({
    language, prefix, units, description
  }) => {
    describe(language, () => {
      it('shows the question after "Verwerfen" and the one on leaving a unit with changes', () => {
        const { wsId, unitIds } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        startEditing();
        cy.get('textarea[formcontrolname="description"]').type(description);
        cy.get('[data-cy="workspace-unit-discard-button"]').click();
        shoot(cy.get('mat-dialog-container'), language, 'discard-question');
        // Esc keeps the changes
        cy.get('body').type('{esc}');
        cy.get('mat-dialog-container').should('not.exist');
        cy.get('[data-cy="workspace-unit-save-button"]').should('be.enabled');

        cy.contains('studio-lite-unit-table mat-row', units[1].shortname).click();
        cy.get('mat-dialog-container').should('be.visible');
        shoot(cy.get('mat-dialog-container'), language, 'leave-question');
        cy.intercept('DELETE', '/api/workspaces/*/units/*/lock').as('unlock');
        cy.translate(language).then(json => cy.clickDialogButton(json.workspace['reject-changes-label']));
        cy.wait('@unlock').its('response.statusCode').should('equal', 200);
      });
    });
  });
});
