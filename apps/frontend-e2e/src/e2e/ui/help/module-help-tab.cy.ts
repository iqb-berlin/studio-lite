import { AccessLevel } from '@studio-lite/shared-code';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The help in a tab of its own (#2588): the window's button leads to the studio's page for the help, at the module the
// window shows. There the same choice stands, and Back goes back to a choice made in it. A spec of its own, as it needs
// a test base of its own: the database is emptied before each spec, not before each test.
describe('The help in a tab of its own', () => {
  const editor = 'verona-test-editor@1.0';
  const player = 'verona-test-player@2.0';
  let token = '';

  afterEach(() => {
    cy.deleteModulesAPI([editor, player], token).its('status').should('equal', 200);
  });

  // Cypress follows no link into a new tab: the spec visits the address the button holds, and loads it anew, as a new
  // tab would: a visit that changes the hash alone does not load the page
  it('opens the help shown in a tab of its own, with the choice of a module', () => {
    cy.intercept('GET', 'https://help.example.org/**', {
      headers: { 'content-type': 'text/html' },
      body: '<!DOCTYPE html><html><body><h1>Hilfe zum Testeditor</h1></body></html>'
    }).as('moduleHelp');
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      token = base.token;
      cy.addModuleAPI('verona-test-editor-1.0.0.html', token).its('status').should('equal', 201);
      cy.addModuleAPI('verona-test-player-2.0.0.html', token).its('status').should('equal', 201);
      cy.setModuleHelpUrlAPI(editor, 'https://help.example.org/{version}/{lang}/', token)
        .its('status').should('equal', 200);
    });

    // on the start page, its chapter; outside a workspace, the first module of the list: the editor
    cy.get('[data-cy="app-help"]').click();
    cy.get('[data-cy="help-window-source-module"] button').click();
    cy.get('[data-cy="help-window-module"]').should('contain', 'Verona-Testeditor');
    cy.wait('@moduleHelp');
    cy.get('[data-cy="help-window-new-tab"]').should('have.attr', 'target', '_blank');
    cy.get('[data-cy="help-window-new-tab"]').invoke('attr', 'href').then(href => {
      const { hash } = new URL(String(href));
      expect(decodeURIComponent(hash), 'the address of the tab')
        .to.equal(`#/help?page=start-page.html&module=${editor}`);
      cy.visit(`/${hash}`);
    });
    cy.reload();

    // the help over the whole page, without the window and the button that opens it
    cy.get('[data-cy="help-page"]').should('be.visible');
    cy.get('[data-cy="help-window"]').should('not.exist');
    cy.get('[data-cy="app-help"]').should('not.exist');
    cy.wait('@moduleHelp').its('request.url').should('equal', 'https://help.example.org/1.0.0/de/');
    cy.get('[data-cy="help-window-module"]').should('contain', 'Verona-Testeditor');
    cy.get('[data-cy="help-window-module-frame"]').should('be.visible');

    // a module without a help, then the studio's help, each a step of its own
    cy.get('[data-cy="help-window-module"]').click();
    cy.get('mat-option').contains('Verona-Testplayer').click();
    cy.get('[data-cy="help-window-no-module-help"]').should('be.visible');
    cy.get('[data-cy="help-window-source-studio"] button').click();
    cy.get('[data-cy="help-window-frame"]').should('have.attr', 'src').and('contain', '/help/de/start-page.html');
    cy.location('hash').should('equal', '#/help?page=start-page.html');

    // Back is carried out after cy.go has returned: the address is waited for, not read once
    cy.go('back');
    cy.location('hash').should(hash => expect(decodeURIComponent(hash)).to.equal(
      `#/help?page=start-page.html&module=${player}`
    ));
    cy.get('[data-cy="help-window-no-module-help"]').should('be.visible');
    cy.go('back');
    cy.location('hash').should(hash => expect(decodeURIComponent(hash)).to.equal(
      `#/help?page=start-page.html&module=${editor}`
    ));
    cy.get('[data-cy="help-window-module"]').should('contain', 'Verona-Testeditor');
    cy.get('[data-cy="help-window-module-frame"]').should('be.visible');
  });
});
