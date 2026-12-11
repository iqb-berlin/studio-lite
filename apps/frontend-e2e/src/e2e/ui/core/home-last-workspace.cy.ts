import { AccessLevel } from '@studio-lite/shared-code';
import { login } from '../../../support/helpers';

// Back on the start page from a workspace, its list stands at that workspace, not at the first group.
describe('Start page after a workspace', () => {
  // more than the list shows at once, so that the last of them lies below its fold
  const groups = [1, 2, 3].map(g => ({
    name: `Gruppe ${g}`,
    workspaces: Array.from({ length: 10 }, (_, w) => `Bereich ${g}.${w + 1}`)
  }));
  // the name as it is, every character that means something in a pattern escaped
  const literally = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const linkTo = (workspace: string) => cy
    .contains('a.issue-item', new RegExp(`^\\s*${literally(workspace)}\\s*$`));

  // into the workspace from the start page and back over the logo, "Gehe zur Startseite", as a user goes
  const comeBackFrom = (workspace: string): void => {
    linkTo(workspace).click();
    cy.get('[data-cy="workspace-unit-selection-filter-units"]').should('be.visible');
    // the end of the title, exactly: "Bereich 1.1" is the start of "Bereich 1.10" as well
    cy.title().should('match', new RegExp(`${literally(workspace)}$`));
    // The start page asks for the settings and the login again a moment after it is shown. Only once
    // they have come is it settled; a click into the next workspace before that went nowhere at times.
    cy.intercept('GET', '**/api/settings/config').as('homeConfig');
    cy.intercept('GET', '**/api/auth-data').as('homeAuthData');
    cy.get('.logo a').click();
    cy.location('hash').should('eq', '#/home');
    cy.wait(['@homeConfig', '@homeAuthData']);
  };

  // in the visible part of the list and of the window
  const expectInViewOfList = (workspace: string): void => {
    linkTo(workspace)
      .should(link => {
        // measured on every retry: the page may still be laying itself out
        const list = link[0].closest('.area-container')!.getBoundingClientRect();
        const box = link[0].getBoundingClientRect();
        expect(box.top, 'top of the link').to.be.at.least(list.top);
        expect(box.bottom, 'bottom of the link').to.be.at.most(
          Math.min(list.bottom, link[0].ownerDocument.defaultView?.innerHeight ?? list.bottom)
        );
      });
  };

  let token = '';
  // the settings outlast the reset between specs: what this one changes, it puts back. Unread, they
  // stay as they are: writing back nothing would empty them for every spec after this one.
  let config: object | undefined;

  before(() => {
    const username = Cypress.expose('username');
    const password = Cypress.expose('password');
    cy.addFirstUserAPI(username, password).then(init => {
      expect(init.status, 'first user').to.equal(201);
      token = init.body.accessToken;
      cy.getSettingConfigAPI(token).then(answer => {
        expect(answer.status, 'settings').to.equal(200);
        config = answer.body;
      });
      cy.getUserIdAPI(token).then(authData => {
        const userId = String(authData.body.userId);
        groups.forEach(group => {
          cy.createGroupAPI({ id: '', name: group.name }, token).then(created => {
            expect(created.status, group.name).to.equal(201);
            group.workspaces.forEach(name => {
              cy.createWsAPI(String(created.body), { id: '', name }, token).then(ws => {
                expect(ws.status, name).to.equal(201);
                cy.setUsersOfWsAPI(String(ws.body), [{ id: userId, access: AccessLevel.Developer }], token)
                  .its('status').should('equal', 200);
              });
            });
          });
        });
      });
    });
    login(username, password);
  });

  after(() => {
    if (!config) return;
    cy.patchSettingConfigAPI(config, token).its('status').should('equal', 200);
  });

  it('scrolls to the workspace left', () => {
    comeBackFrom('Bereich 3.10');

    expectInViewOfList('Bereich 3.10');
  });

  // in the first screen, though far enough down that centring it would move the list
  it('leaves the list at the top when the workspace left is in view already', () => {
    comeBackFrom('Bereich 1.10');

    linkTo('Bereich 1.10').should('be.visible').then(link => {
      // below the middle of the list: centring it would move the list, so the test sees whether it stays
      const list = link[0].closest('.area-container')!.getBoundingClientRect();
      const box = link[0].getBoundingClientRect();
      expect(box.top + box.height / 2, 'middle of the link').to.be.greaterThan(list.top + list.height / 2);
    });
    cy.get('studio-lite-user-workspaces-area .area-container').its('0.scrollTop').should('equal', 0);
    cy.get('.home-body').its('0.scrollTop').should('equal', 0);
  });

  // the warning stands above the list, not in it: scrolled to a workspace far down, it stays in view
  it('keeps the global warning in view when the list is scrolled to the workspace left', () => {
    cy.then(() => cy.patchSettingConfigAPI({
      ...config,
      globalWarningText: { de: 'Achtung' },
      // until tomorrow
      globalWarningExpiredDay: new Date(Date.now() + 24 * 60 * 60 * 1000),
      globalWarningExpiredHour: '0'
    }, token).its('status').should('equal', 200));
    // once to the start page, which reads the settings: a warning that only arrives after the scroll
    // pushes the list down once (#2468), and that is not what this case is about
    comeBackFrom('Bereich 1.1');
    cy.contains('studio-lite-user-workspaces-area .warning', 'Achtung').should('be.visible');

    comeBackFrom('Bereich 3.10');

    cy.contains('studio-lite-user-workspaces-area .warning', 'Achtung').should('be.visible');
    expectInViewOfList('Bereich 3.10');
  });

  // a warning longer than the window is high takes no more than half the box: the list keeps the rest.
  // Narrow, too: the boxes stand one below the other and the page scrolls, but only the list is moved.
  it('keeps the list usable and the page still beside a long warning in a small window', () => {
    cy.viewport(600, 600);
    cy.then(() => cy.patchSettingConfigAPI({
      ...config,
      globalWarningText: { de: `Achtung: ${'Wartungsarbeiten am Studio. '.repeat(80)}` },
      globalWarningExpiredDay: new Date(Date.now() + 24 * 60 * 60 * 1000),
      globalWarningExpiredHour: '0'
    }, token).its('status').should('equal', 200));
    comeBackFrom('Bereich 1.1');
    cy.contains('studio-lite-user-workspaces-area .warning', 'Wartungsarbeiten').should('exist');

    comeBackFrom('Bereich 3.10');

    expectInViewOfList('Bereich 3.10');
    cy.get('.home-body').its('0.scrollTop').should('equal', 0);
    cy.contains('studio-lite-user-workspaces-area .warning', 'Wartungsarbeiten').should('be.visible');
  });
});
