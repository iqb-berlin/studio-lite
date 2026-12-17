import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, modules } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, startEditing } from '../../../support/helpers';
import { createGroupAdminBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';
import {
  atSceneTime, nameFirstUser, openIn, shoot
} from '../../../support/helpers/help-scenes';

// The scenes of the help chapter "Eigenschaften und Aktionen" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the tab Eigenschaften of a unit being edited, which has its three modules and a
// status; and the card Aktionen below the properties as the Admin role sees it, who is an admin in the other workspace
// too and may copy and move there. Workspaces and units are invented.
describe('The help chapter on the properties of a unit', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    unit: { key: string; name: string; group: string };
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      unit: { key: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' }
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      unit: { key: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' }
    }
  ];
  const states = [{ id: 1, color: '#edb211', label: 'In Arbeit' }];
  const ids: Record<string, { wsId: string; unitId: string }> = {};

  beforeEach(() => {
    cy.viewport(1280, 1100);
    atSceneTime();
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      nameFirstUser(token);
      modules.forEach(module => cy.addModuleAPI(module, token).its('status').should('equal', 201));
      cy.getWsGroupsAPI(token).then(groups => {
        const groupId = String((groups.body as { id: number; name: string }[])
          .find(group => group.name === baseGroup)?.id);
        cy.updateGroupSettingsAPI(groupId, { states }, token).its('status').should('equal', 200);
      });
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, unit } = scenes[i];
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        cy.requestWorkspaceAPI('POST', `${wsId}/units`, token, {
          key: unit.key,
          name: unit.name,
          groupName: unit.group,
          editor: 'iqb-editor-aspect@3.1',
          player: 'iqb-player-aspect@3.1',
          schemer: 'iqb-schemer@2.9'
        }).then(created => {
          expect(created.status, unit.key).to.equal(201);
          ids[language] = { wsId, unitId: String(created.body) };
          cy.updateUnitStateAPI(wsId, String(created.body), '1', token).its('status').should('equal', 200);
        });
      });
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  scenes.forEach(({ language, prefix }) => {
    describe(language, () => {
      it('shows the properties of a unit being edited, and the card Aktionen', () => {
        const { wsId, unitId } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitId}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        startEditing();
        cy.get('[data-cy="unit-actions-move"]').should('not.be.disabled');
        cy.get('[data-cy="unit-check"] .wait-animation').should('not.exist');
        // the tab's component has no selector of its own: its form holds both columns
        shoot(cy.get('studio-lite-unit-actions').closest<HTMLElement>('form'), language, 'unit-properties');
        shoot(cy.get('[data-cy="unit-actions"]'), language, 'unit-actions');
      });
    });
  });
});
