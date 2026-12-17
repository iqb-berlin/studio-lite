import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import {
  atSceneTime, nameFirstUser, openIn, shoot
} from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Technische Validierung" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the card of a new unit, which has no modules and no content yet, so that it shows an
// error, warnings and hints. Workspaces and units are invented.
describe('The help chapter on the technical validation', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    unit: UnitData;
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      unit: { shortname: 'BRUCH04', name: 'Brüche teilen', group: 'Brüche' }
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      unit: { shortname: 'FRAC04', name: 'Dividing fractions', group: 'Fractions' }
    }
  ];
  const ids: Record<string, { wsId: string; unitId: string }> = {};

  beforeEach(() => {
    cy.viewport(1280, 1000);
    atSceneTime();
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      nameFirstUser(token);
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, unit } = scenes[i];
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        cy.createUnitAPI(wsId, unit, token).then(created => {
          expect(created.status, unit.shortname).to.equal(201);
          ids[language] = { wsId, unitId: String(created.body) };
        });
      });
    });
  });

  scenes.forEach(({ language, prefix }) => {
    describe(language, () => {
      it('shows the card of a unit without modules and content', () => {
        const { wsId, unitId } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitId}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        cy.get('[data-cy="unit-check"] .wait-animation').should('not.exist');
        cy.get('[data-cy="unit-check-finding"][data-level="error"]').should('be.visible');
        cy.get('[data-cy="unit-check-finding"][data-level="warning"]').should('be.visible');
        shoot(cy.get('[data-cy="unit-check"]'), language, 'unit-check');
      });
    });
  });
});
