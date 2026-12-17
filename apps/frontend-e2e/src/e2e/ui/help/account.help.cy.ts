import { UserData } from '../../../support/testData';
import { logout } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scenes of the help chapter "Anmelden, Sitzung und Konto" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the login, the menu of the account and the dialog that changes the password. The
// menu names its person, so each language has a person of its own; the people are invented. Logging out goes
// through the German page, whose button the helper knows.
describe('The help chapter on logging in, the session and the account', () => {
  const scenes: { language: string; prefix: string; person: UserData }[] = [
    {
      language: 'de',
      prefix: '',
      person: {
        username: 'mklein', password: '5678', firstName: 'Mara', lastName: 'Klein'
      }
    },
    {
      language: 'en',
      prefix: '/en',
      person: {
        username: 'staylor', password: '5678', firstName: 'Sam', lastName: 'Taylor'
      }
    }
  ];

  before(() => {
    createGroupAdminBaseAPI({ users: scenes.map(({ person }) => ({ user: person })) });
    logout();
  });

  beforeEach(() => {
    cy.viewport(1000, 700);
  });

  scenes.forEach(({ language, prefix, person }) => {
    it(`shows the login, the menu of the account and the change of the password (${language})`, () => {
      openIn(prefix, '/home');
      cy.login(person.username, person.password);
      shoot(cy.get('studio-lite-login'), language, 'login');

      cy.get('[data-cy="home-submit-button"]').click();
      cy.get('[data-cy="goto-user-menu"]').click();
      cy.get('[data-cy="user-menu-change-password"]').should('be.visible');
      shoot(cy.get('.mat-mdc-menu-panel'), language, 'user-menu');

      cy.get('[data-cy="user-menu-change-password"]').click();
      cy.get('[data-cy="change-password-password"]').should('be.visible');
      shoot(cy.get('mat-dialog-container'), language, 'change-password');
      cy.translate(language).then(json => cy.clickDialogButton(json.cancel));
      cy.get('mat-dialog-container').should('not.exist');

      openIn('', '/home');
      logout();
    });
  });
});
