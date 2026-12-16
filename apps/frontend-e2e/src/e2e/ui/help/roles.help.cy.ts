import { baseGroup, UserData } from '../../../support/testData';
import { clickIndexTabWsgAdmin } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { HELP_LANGUAGES, openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Rollen und Rechte" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the table of the roles, which the group administration opens beside the access
// rights of a person. The person is invented.
describe('The help chapter on roles and rights', () => {
  const person: UserData = {
    username: 'mklein', password: '5678', firstName: 'Mara', lastName: 'Klein'
  };

  before(() => {
    createGroupAdminBaseAPI({ users: [{ user: person }] });
  });

  beforeEach(() => {
    cy.viewport(1600, 900);
  });

  HELP_LANGUAGES.forEach(({ language, prefix }) => {
    it(`shows the table of the roles (${language})`, () => {
      openIn(prefix, '/home');
      cy.get(`[data-cy="home-group-settings-${baseGroup}"]`).click();
      clickIndexTabWsgAdmin('users');
      cy.contains('mat-row', person.username).click();
      cy.get('studio-lite-roles-header').find('button.help').click();
      cy.get('mat-dialog-container studio-lite-roles-matrix table').should('be.visible');
      shoot(cy.get('mat-dialog-container'), language, 'roles-table');
      cy.get('mat-dialog-container mat-dialog-actions button').click();
      cy.get('mat-dialog-container').should('not.exist');
    });
  });
});
