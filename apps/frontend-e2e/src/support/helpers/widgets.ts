import { clickIndexTabAdmin } from './navigation';

export function addWidgets(files: string | string[]) {
  cy.visit('/');
  cy.findAdminSettings().click();
  clickIndexTabAdmin('widgets');

  const filenames = Array.isArray(files) ? files : [files];
  filenames.forEach(filename => {
    cy.intercept('POST', '**/api/verona-modules?type=WIDGET').as('uploadWidget');
    cy.loadModule(filename);
    cy.wait('@uploadWidget');
    // the question for the address of its help, which follows every upload of a widget (#2526), left without one
    cy.get('[data-cy="module-help-cancel"]').click();
  });
}
