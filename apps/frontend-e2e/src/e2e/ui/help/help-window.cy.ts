import { AccessLevel } from '@studio-lite/shared-code';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The help window (#2525): the studio's help beside the page, opened from the header and from the band below it. What
// the help pages say is not checked here (help-files.spec.ts), only that the window shows the page asked for.
describe('The help window', () => {
  // the page the window shows, with its title, once the frame has loaded it
  const shows = (path: string, title: string) => cy.get('[data-cy="help-window-frame"]').should(frame => {
    const page = frame[0] as HTMLIFrameElement;
    expect(`${page.contentWindow?.location.pathname}${page.contentWindow?.location.hash}`).to.equal(path);
    expect(page.contentDocument?.querySelector('h1')?.textContent).to.equal(title);
  });

  it('opens at the chapter on the login before the login, and is open again in another language', () => {
    cy.visit('/');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/account.html#login', 'Anmelden, Sitzung und Konto');

    // a change of language reloads the studio, as the language menu does
    cy.window().then(win => {
      win.history.replaceState(null, '', '#/en/');
      win.location.reload();
    });
    shows('/help/en/account.html#login', 'Logging in, session and account');

    cy.get('[data-cy="help-window-close"]').click();
    cy.get('[data-cy="help-window"]').should('not.exist');
  });

  it('opens where the help tells more about the band, and stays open in the studio, which stays usable', () => {
    const unitIds: string[] = [];
    let workspace = '';
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(({ wsId, token }) => {
      workspace = wsId;
      ['BRUCH01', 'BRUCH02'].forEach(shortname => {
        cy.createUnitAPI(wsId, { shortname, name: shortname, group: '' }, token).then(created => {
          expect(created.status, shortname).to.equal(201);
          unitIds.push(String(created.body));
        });
      });
      cy.then(() => {
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        cy.visit(`/#/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
      });
    });

    // a unit opened to read by someone who may edit it
    cy.get('[data-cy="unit-lock-notice-help"]').click();
    shows('/help/de/unit-lock.html#read-only', 'Bearbeitungssperre');
    // the window opens below the band, whose close button stays free
    cy.get('[data-cy="unit-lock-notice-close"]').should(close => {
      const box = close[0].getBoundingClientRect();
      const middle = close[0].ownerDocument.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      expect(close[0].contains(middle), 'the close button at its middle').to.equal(true);
    });

    // the page behind it is used while the window is open
    cy.contains('studio-lite-unit-table mat-row', 'BRUCH02').click();
    cy.location('hash').should(hash => expect(hash).to.contain(`/${unitIds[1]}/`));
    cy.get('[data-cy="help-window"]').should('be.visible');

    cy.reload();
    shows('/help/de/unit-lock.html#read-only', 'Bearbeitungssperre');

    cy.visit('/#/home');
    cy.get('[data-cy="help-window"]').should('be.visible');
    cy.get('[data-cy="app-help"]').click();
    cy.get('[data-cy="help-window"]').should('not.exist');

    // the header opens the chapter of the page it is on (#2524)
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/start-page.html', 'Startseite');
    cy.get('[data-cy="help-window-close"]').click();
    cy.then(() => cy.visit(`/#/a/${workspace}`));
    cy.contains('studio-lite-unit-table mat-row', 'BRUCH01').should('be.visible');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/workspace.html', 'Der Arbeitsbereich');

    // with a unit open, its tab decides the chapter
    cy.get('[data-cy="help-window-close"]').click();
    cy.then(() => cy.visit(`/#/a/${workspace}/${unitIds[0]}/preview`));
    cy.get('[data-cy="unit-preview-iframe"]').should('exist');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/modules.html#preview', 'Editor, Vorschau und Kodierung');
  });
});
