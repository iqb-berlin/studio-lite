import { modules, resource } from '../../../support/testData';
import { deleteTestBaseAPI } from '../../../support/helpers/test-base';
import {
  ADMIN_SCENE_FIRST_USER, ADMIN_SCENES, AdminSceneIds, createAdminScene, removeAdminScene, startAdminScenes
} from '../../../support/helpers/help-admin-scenes';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scenes of the help chapters on the administration (#2524), in every language of the help: each takes a
// screenshot a chapter shows (see support/helpers/help-scenes.ts). The people, groups, workspaces and units are
// invented, a set for each language (see support/helpers/help-admin-scenes.ts); the modules and the resource package
// come from the fixtures. The browser is logged in as the first user, an account of the administration. The texts of
// the studio outlast the reset before every spec: the scene changes only what the page reads of them, not what is
// stored.
describe('The help chapters on the administration', () => {
  // without the player whose name has an umlaut: uploaded through the API, it arrives garbled
  const installed = modules.filter(module => !module.startsWith('iqb-player-stars'));
  // the studio shows when a module or a resource package was uploaded: a fixed time, so that the screenshots are the
  // same in every run
  const uploadedAt = '2026-03-02T09:30:00.000Z';
  // changes what the server answers, in full: not "not modified" to the browser that has it already
  const answering = (url: RegExp, change: (body: unknown) => unknown) => {
    cy.intercept('GET', url, req => {
      Reflect.deleteProperty(req.headers, 'if-none-match');
      Reflect.deleteProperty(req.headers, 'if-modified-since');
      req.continue(res => {
        res.body = change(res.body);
      });
    });
  };
  const atUploadTime = (url: RegExp, field: 'fileDateTime' | 'createdAt') => answering(url, body => (
    (body as Record<string, unknown>[]).map(entry => ({ ...entry, [field]: uploadedAt }))
  ));
  let token = '';
  const warning: Record<string, string> = {
    de: 'Am Montag von 8 bis 10 Uhr wird das Studio gewartet. In dieser Zeit ist keine Anmeldung möglich.',
    en: 'The studio will be under maintenance on Monday from 8 to 10 am. Logging in will not be possible then.'
  };

  before(() => {
    startAdminScenes().then(created => {
      token = created;
      installed.forEach(module => cy.addModuleAPI(module, token).its('status').should('equal', 201));
      cy.addPackageAPI(resource, token).its('status').should('equal', 201);
    });
  });

  after(() => {
    deleteTestBaseAPI(ADMIN_SCENE_FIRST_USER);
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
        // a session of the person selected, which the list shows as active
        cy.loginAPI(scene.people[0].username, scene.people[0].password).its('status').should('equal', 201);
      });

      after(() => {
        // not created where the hook before failed
        if (ids) removeAdminScene(ids, token);
      });

      it('shows the accounts, and the workspace groups the person selected manages', () => {
        openIn(prefix, '/admin/users');
        cy.contains('mat-row', scene.people[0].username).click();
        cy.contains('studio-lite-users mat-checkbox', scene.group)
          .find('input').should('be.checked').and('be.enabled');
        shoot(cy.get('.admin-background'), language, 'admin-users');
      });

      it('shows the workspace groups, and the admins of the group selected', () => {
        openIn(prefix, '/admin/workspace-groups');
        cy.contains('mat-row', scene.group).click();
        cy.contains('studio-lite-workspace-groups mat-checkbox', scene.people[0].username)
          .find('input').should('be.checked').and('be.enabled');
        shoot(cy.get('.admin-background'), language, 'admin-groups');
      });

      it('shows the modules', () => {
        // high enough for the three tables
        cy.viewport(1600, 1300);
        atUploadTime(/\/api\/verona-modules(\?.*)?$/, 'fileDateTime');
        openIn(prefix, '/admin/v-modules');
        cy.get('studio-lite-verona-modules-table mat-row').should('have.length', installed.length);
        shoot(cy.get('.admin-background'), language, 'admin-modules');
      });

      it('shows the resource packages', () => {
        atUploadTime(/\/api\/resource-packages$/, 'createdAt');
        openIn(prefix, '/admin/packages');
        // the list names a resource package by its file name without the extension
        cy.get('[data-cy="admin-packages-default-GeoGebra"]').should('be.visible');
        shoot(cy.get('.admin-background'), language, 'admin-packages');
      });

      it('shows the texts, with a warning on the home page', () => {
        // whatever the studio has stored, or nothing
        answering(/\/api\/settings\/config$/, body => ({
          ...(body && typeof body === 'object' ? body : {}),
          appTitle: { de: 'IQB-Studio' },
          introHtml: { de: '<p>Willkommen im Studio.</p>', en: '<p>Welcome to the studio.</p>' },
          imprintHtml: { de: '<p>Impressum und Datenschutz</p>', en: '<p>Legal notice and privacy</p>' },
          globalWarningText: warning,
          globalWarningExpiredDay: null,
          globalWarningExpiredHour: null
        }));
        openIn(prefix, '/admin/settings');
        // the card where it stands: scrolled to its tab, it would be cut off at the top of the page
        cy.get(`[data-cy="admin-app-config-language-${language}"]`).click({ scrollBehavior: false });
        cy.get('studio-lite-app-config textarea[formcontrolname="globalWarningText"]')
          .filter(':visible').should('have.value', warning[language]);
        // down to the name of the studio: without an end, the date below is today's, and would change every day
        shoot(cy.get('studio-lite-app-config').closest('mat-card'), language, 'admin-settings', card => {
          const box = card.getBoundingClientRect();
          const name = Array.from(card.querySelectorAll('input[formcontrolname="appTitle"]'))
            .find(input => input.getClientRects().length)!.closest('mat-form-field')!.getBoundingClientRect();
          return {
            x: box.left, y: box.top, width: box.width, height: name.bottom - box.top + 16
          };
        });
      });
    });
  });
});
