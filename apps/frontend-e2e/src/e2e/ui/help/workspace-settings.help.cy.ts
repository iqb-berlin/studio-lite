import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu } from '../../../support/helpers';
import { createGroupAdminBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Arbeitsbereichseinstellungen" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the dialog with default modules, a unit profile of the two the group offers, and
// the supplementary material hidden, as in a new workspace. The browser is logged in as the first user, an admin of
// the group with the Admin role. Workspaces and units are invented; the modules come from the fixtures, the profiles
// are the test profiles the database reset stores, named in German only.
describe('The help chapter on the workspace settings', () => {
  const scenes = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      unit: { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: '' }
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      unit: { shortname: 'FRAC01', name: 'Comparing fractions', group: '' }
    }
  ];
  const modules = {
    'iqb-editor-aspect-3.1.0.html': 'iqb-editor-aspect@3.1',
    'iqb-player-aspect-3.1.0.html': 'iqb-player-aspect@3.1',
    'iqb-schemer-2.9.0.html': 'iqb-schemer@2.9'
  };
  const unitProfile = { id: 'https://w3id.org/iqb/p11/unit/', label: 'IQB Mathematik Primar - Aufgabe' };
  const itemProfile = { id: 'https://w3id.org/iqb/p11/item/', label: 'IQB Mathematik Primar - Item' };
  const ids: Record<string, { wsId: string; unitId: string }> = {};

  beforeEach(() => {
    // high enough for the dialog without a scroll bar
    cy.viewport(1280, 900);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      Object.keys(modules).forEach(module => cy.addModuleAPI(module, token).its('status').should('equal', 201));
      cy.getWsGroupsAPI(token).then(groups => {
        const groupId = String((groups.body as { id: number; name: string }[])
          .find(group => group.name === baseGroup)?.id);
        cy.updateGroupSettingsAPI(groupId, { profiles: [unitProfile, itemProfile] }, token)
          .its('status').should('equal', 200);
      });
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, unit } = scenes[i];
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        cy.updateWsSettingsAPI(wsId, {
          defaultEditor: modules['iqb-editor-aspect-3.1.0.html'],
          defaultPlayer: modules['iqb-player-aspect-3.1.0.html'],
          defaultSchemer: modules['iqb-schemer-2.9.0.html'],
          unitGroups: [],
          stableModulesOnly: true,
          unitMDProfile: unitProfile.id,
          itemMDProfile: '',
          hiddenRoutes: ['notes']
        }, token).its('status').should('equal', 200);
        cy.createUnitAPI(wsId, unit, token).then(created => {
          expect(created.status, unit.shortname).to.equal(201);
          ids[language] = { wsId, unitId: String(created.body) };
        });
      });
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  scenes.forEach(({ language, prefix }) => {
    describe(language, () => {
      it('shows the dialog of the workspace settings', () => {
        const { wsId, unitId } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitId}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        goToWsMenu();
        cy.get('[data-cy="workspace-edit-unit-settings"]').click();
        // the module list has loaded, and each default is chosen
        cy.get('[data-cy="edit-workspace-settings-schemer"] .mat-mdc-select-value-text').should('not.be.empty');
        cy.get('[data-cy="edit-workspace-settings-select-unit-profile"]').should('contain.text', unitProfile.label);
        cy.get('[data-cy="edit-workspace-settings-stable-only"] input').should('be.checked');
        shoot(cy.get('mat-dialog-container'), language, 'workspace-settings');
        cy.get('body').type('{esc}');
        cy.get('mat-dialog-container').should('not.exist');
      });
    });
  });
});
