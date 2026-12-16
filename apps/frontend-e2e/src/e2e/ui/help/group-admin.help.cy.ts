import {
  ADMIN_SCENES, AdminSceneIds, createAdminScene, removeAdminScene, startAdminScenes
} from '../../../support/helpers/help-admin-scenes';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scenes of the help chapters on the workspace group administration (#2524), in every language of the help: each
// takes a screenshot a chapter shows (see support/helpers/help-scenes.ts). The people, groups, workspaces and units
// are invented, a set for each language (see support/helpers/help-admin-scenes.ts). The browser is logged in as the
// first user, an account of the administration, which may manage every group.
describe('The help chapters on the workspace group administration', () => {
  let token = '';

  before(() => {
    startAdminScenes().then(created => {
      token = created;
    });
  });

  // the same pictures whatever viewport a run is configured with
  beforeEach(() => {
    cy.viewport(1600, 900);
  });

  ADMIN_SCENES.forEach(scene => {
    const { language, prefix } = scene;
    describe(language, () => {
      let ids: AdminSceneIds;

      before(() => {
        createAdminScene(scene, token).then(created => {
          ids = created;
        });
      });

      after(() => {
        // not created where the hook before failed
        if (ids) removeAdminScene(ids, token);
      });

      it('shows the roles of a person in the workspaces of the group', () => {
        openIn(prefix, `/wsg-admin/${ids.groupId}/users`);
        cy.contains('mat-row', scene.people[0].username).click();
        cy.get('[data-cy="access-rights-row"]').should('have.length', scene.workspaces.length);
        cy.get('[data-cy="access-rights-row"] .mat-mdc-radio-checked')
          .should('have.length', scene.roles[0].filter(Boolean).length);
        shoot(cy.get('.admin-background'), language, 'group-admin');
      });

      it('shows the workspaces of the group, two of them with a drop box', () => {
        openIn(prefix, `/wsg-admin/${ids.groupId}/workspaces`);
        cy.contains('mat-row', scene.workspaces[0]).click();
        cy.get('[data-cy="access-rights-row"] .mat-mdc-radio-checked')
          .should('have.length', scene.roles.filter(roles => roles[0]).length);
        shoot(cy.get('.admin-background'), language, 'group-workspaces');
      });

      it('shows the states of the group', () => {
        openIn(prefix, `/wsg-admin/${ids.groupId}/settings`);
        cy.get('studio-lite-states .state').should('have.length', scene.states.length);
        shoot(cy.get('studio-lite-states').closest('mat-card'), language, 'group-settings');
      });
    });
  });
});
