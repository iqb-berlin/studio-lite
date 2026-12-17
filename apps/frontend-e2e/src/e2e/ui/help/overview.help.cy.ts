import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { HELP_LANGUAGES, openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Das Studio im Überblick" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the header on the home page, logged in as the first user, who has the rights of
// the administration and so every button of the header.
describe('The help chapter on the studio at a glance', () => {
  before(() => {
    createGroupAdminBaseAPI({ users: [] });
  });

  HELP_LANGUAGES.forEach(({ language, prefix }) => {
    it(`shows the header (${language})`, () => {
      // narrower than the other scenes: the header spreads its buttons over the whole width
      cy.viewport(1000, 600);
      openIn(prefix, '/home');
      cy.get('[data-cy="goto-admin"]').should('be.visible');
      cy.get('[data-cy="goto-user-menu"]').should('be.visible');
      shoot(cy.get('header.header'), language, 'header');
    });
  });
});
