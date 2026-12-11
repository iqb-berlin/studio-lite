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
  const linkTo = (workspace: string) => cy
    .contains('a.issue-item', new RegExp(`^\\s*${workspace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`));

  // into the workspace from the start page and back over the logo, "Gehe zur Startseite", as a user goes
  const comeBackFrom = (workspace: string): void => {
    linkTo(workspace).click();
    cy.get('[data-cy="workspace-unit-selection-filter-units"]').should('be.visible');
    cy.title().should('contain', workspace);
    cy.get('.logo a').click();
  };

  before(() => {
    const username = Cypress.expose('username');
    const password = Cypress.expose('password');
    cy.addFirstUserAPI(username, password).then(init => {
      expect(init.status, 'first user').to.equal(201);
      const token: string = init.body.accessToken;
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

  it('scrolls to the workspace left', () => {
    comeBackFrom('Bereich 3.10');

    linkTo('Bereich 3.10')
      .should(link => {
        // measured on every retry: the page may still be laying itself out
        const list = link[0].closest('.area-container')!.getBoundingClientRect();
        const box = link[0].getBoundingClientRect();
        expect(box.top, 'top of the link').to.be.at.least(list.top);
        expect(box.bottom, 'bottom of the link').to.be.at.most(
          Math.min(list.bottom, link[0].ownerDocument.defaultView?.innerHeight ?? list.bottom)
        );
      });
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
});
