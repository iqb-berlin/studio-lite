import { AccessLevel } from '@studio-lite/shared-code';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The help of a Verona module in the help window (#2526): which module the window offers first in a workspace, and
// that the module's help is shown as someone else's page, without access to the studio. The page of the help is
// answered here, so that the spec does not depend on a host outside. It tries to reach its own storage, which a frame
// sandboxed without allow-same-origin denies, and says whether it could. (Cypress runs Chrome without the same-origin
// policy, so the studio's side of the sandbox cannot be checked here.)
describe('The help of a module in the help window', () => {
  const editor = 'verona-test-editor@1.0';
  const player = 'verona-test-player@2.0';
  let token = '';

  afterEach(() => {
    cy.deleteModulesAPI([editor, player], token).its('status').should('equal', 200);
  });

  it('offers the module the workspace sets for the tab, and shows its help in a sandboxed frame', () => {
    cy.intercept('GET', 'https://help.example.org/**', {
      headers: { 'content-type': 'text/html' },
      body: '<!DOCTYPE html><html><body><h1>Hilfe zum Testeditor</h1><p id="storage"></p><script>' +
        'try { localStorage.getItem("x"); storage.textContent = "open"; } ' +
        'catch { storage.textContent = "blocked"; }</script></body></html>'
    }).as('moduleHelp');
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      token = base.token;
      cy.addModuleAPI('verona-test-editor-1.0.0.html', token).its('status').should('equal', 201);
      cy.addModuleAPI('verona-test-player-2.0.0.html', token).its('status').should('equal', 201);
      cy.setModuleHelpUrlAPI(editor, 'https://help.example.org/{version}/{lang}/', token)
        .its('status').should('equal', 200);
      cy.updateWsSettingsAPI(base.wsId, {
        defaultEditor: editor,
        defaultPlayer: player,
        defaultSchemer: '',
        unitGroups: [],
        stableModulesOnly: false,
        unitMDProfile: '',
        itemMDProfile: ''
      }, token).its('status').should('equal', 200);
      cy.createUnitAPI(base.wsId, {
        shortname: 'HILFE01', name: 'Hilfe', group: '', editor, player
      }, token).then(created => {
        expect(created.status, 'unit').to.equal(201);
        cy.intercept('GET', `/api/workspaces/${base.wsId}/units/${created.body}/properties`).as('loadProps');
        cy.visit(`/#/a/${base.wsId}/${created.body}/preview`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
      });
    });

    // in the preview, the player, which has no help
    cy.get('[data-cy="app-help"]').click();
    cy.get('[data-cy="help-window-source-module"] button').click();
    cy.get('[data-cy="help-window-module"]').should('contain', 'Verona-Testplayer');
    cy.get('[data-cy="help-window-no-module-help"]').should('be.visible');
    cy.get('[data-cy="help-window-module-frame"]').should('not.exist');

    // on another tab, the editor, which has one
    cy.get('[data-cy="help-window-source-studio"] button').click();
    cy.get('[data-cy="help-window-frame"]').should('exist');
    cy.get('[data-cy="workspace-routes-editor"]').click();
    cy.location('hash').should('contain', '/editor');
    cy.get('[data-cy="help-window-source-module"] button').click();
    cy.get('[data-cy="help-window-module"]').should('contain', 'Verona-Testeditor');
    cy.wait('@moduleHelp').its('request.url').should('equal', 'https://help.example.org/1.0.0/de/');
    cy.get('[data-cy="help-window-module-frame"]')
      .should('have.attr', 'sandbox', 'allow-scripts')
      .and('have.attr', 'referrerpolicy', 'no-referrer')
      // a page of no origin, whose scripts run
      .and(frame => {
        const storage = (frame[0] as HTMLIFrameElement).contentDocument?.getElementById('storage');
        expect(storage?.textContent, 'its own storage').to.equal('blocked');
      });
    cy.get('[data-cy="help-window-no-module-help"]').should('not.exist');

    // after a reload, the help of the same module
    cy.reload();
    cy.wait('@moduleHelp');
    cy.get('[data-cy="help-window-module"]').should('contain', 'Verona-Testeditor');
  });
});
