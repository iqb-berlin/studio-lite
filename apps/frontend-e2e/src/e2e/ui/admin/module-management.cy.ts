import {
  addFirstUser,
  addModules,
  deleteAllModules,
  clickIndexTabAdmin
} from '../../../support/helpers';
import { modules } from '../../../support/testData';

describe('Verona Module Management', () => {
  before(() => {
    addFirstUser();
  });

  it('uploads Verona modules successfully', () => {
    addModules(modules);

    // Verify modules are listed
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');

    cy.contains('mat-row', 'Schemer').should('exist');
    cy.contains('mat-row', 'Aspect').should('exist');
  });

  it('displays module metadata after upload', () => {
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');

    // Check that module rows contain version information
    cy.get('mat-row').should('have.length.greaterThan', 0);

    // Verify Schemer module
    cy.contains('mat-row', 'Schemer').within(() => {
      cy.contains('2.9.0').should('exist');
    });

    // Verify Aspect modules (editor and player)
    cy.contains('mat-row', 'Aspect').should('exist');
    cy.get('mat-row').filter(':contains("Aspect")').should('have.length', 2);

    // Verify Speedtest modules (editor and player)
    cy.contains('mat-row', 'Speedtest').should('exist');
    cy.get('mat-row').filter(':contains("Speedtest")').should('have.length', 2);

    // Verify Stars player module
    cy.contains('mat-row', 'Stars').within(() => {
      cy.contains('0.6.26').should('exist');
    });
  });

  it('prevents duplicate module uploads', () => {
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');

    const filename = modules[0];
    const path = `../frontend-e2e/src/fixtures/${filename}`;

    // Get initial count of modules
    cy.get('mat-row').then($rows => {
      const initialCount = $rows.length;

      // Try to upload the same module again
      cy.get('input[type=file]').selectFile(path, {
        action: 'select',
        force: true
      });

      // Wait a bit for potential upload
      cy.reload();

      // Count should remain the same (duplicate prevented or replaced)
      cy.get('mat-row').should('have.length', initialCount);
    });
  });

  it('allows selecting modules in the admin interface', () => {
    const selectedModule = 'IQB-Schemer';
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');

    // Select a module
    cy.selectModule(selectedModule);
    // Verify checkbox is checked by checking the aria-checked attribute
    cy.contains('mat-row', selectedModule)
      .find('mat-checkbox')
      .should('have.class', 'mat-mdc-checkbox-checked');
  });

  it('verifies all module types are available', () => {
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');

    // Verify we have 1 schemer
    cy.get('mat-row').filter(':contains("Schemer")').should('have.length', 1);

    // Verify we have 2 editors (Aspect, Speedtest)
    cy.get('mat-row').filter(':contains("Editor")').should('have.length.at.least', 2);

    // Verify we have 3 players (Aspect, Speedtest, Stars)
    cy.get('mat-row').filter(':contains("Player")').should('have.length.at.least', 3);
  });

  // The info box counts each kind, a single module in the singular, and the switch shows one kind at a
  // time. What was marked is let go on switching: "delete marked" never takes a module out of sight (#2497)
  it('counts the modules of each kind and shows one kind at a time', () => {
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');

    cy.translate(Cypress.expose('locale')).then(json => {
      const count = (key: string, n: number): string => json.modules[key].replace('{{count}}', String(n));
      cy.get('[data-cy="modules-count-info"]').should(
        'contain.text',
        json.modules['count-info']
          .replace('{{players}}', count('count-players', 3))
          .replace('{{editors}}', count('count-editors', 2))
          .replace('{{schemers}}', json.modules['count-schemers-one'])
      );
    });

    cy.get('mat-row').should('have.length', 6);
    cy.selectModule('IQB-Schemer');
    cy.get('[data-cy="delete-modules-button"]').should('be.enabled');

    cy.get('[data-cy="modules-type-SCHEMER"] button').click();
    cy.get('mat-row').should('have.length', 1).and('contain', 'Schemer');
    cy.contains('mat-row', 'Schemer').find('mat-checkbox').should('not.have.class', 'mat-mdc-checkbox-checked');
    cy.get('[data-cy="delete-modules-button"]').should('be.disabled');

    cy.get('[data-cy="modules-type-PLAYER"] button').click();
    cy.get('mat-row').should('have.length', 3);
  });

  // The row shows the address the server holds: the list is loaded again after the dialog (#2526)
  it('sets the address of a module\'s help, and removes it again', () => {
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');
    cy.intercept('PATCH', '**/api/verona-modules/*').as('setHelpUrl');

    cy.contains('mat-row', 'Schemer').find('[data-cy="module-help-not-set"]').should('exist');
    cy.contains('mat-row', 'Schemer').find('[data-cy="module-help-edit"]').click();
    cy.get('[data-cy="module-help-address"]')
      .type('https://example.org/help/{version}/{lang}/', { parseSpecialCharSequences: false })
      .type('{enter}');

    cy.wait('@setHelpUrl').its('response.statusCode').should('equal', 200);
    cy.contains('mat-row', 'Schemer').find('[data-cy="module-help-set"]').should('exist');

    cy.contains('mat-row', 'Schemer').find('[data-cy="module-help-edit"]').click();
    cy.get('[data-cy="module-help-address"]').should('have.value', 'https://example.org/help/{version}/{lang}/')
      .clear();
    cy.get('[data-cy="module-help-save"]').click();

    cy.wait('@setHelpUrl').its('response.statusCode').should('equal', 200);
    cy.contains('mat-row', 'Schemer').find('[data-cy="module-help-not-set"]').should('exist');
  });

  // After an upload the studio asks for the address of the module's help: what the module has, else the address it
  // knows for the aspect editor (#2526)
  it('asks for the address of the help after an upload, with the address it knows for the aspect editor', () => {
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');
    cy.intercept('POST', '**/api/verona-modules*').as('uploadModule');
    cy.intercept('PATCH', '**/api/verona-modules/*').as('setHelpUrl');
    cy.contains('mat-row', 'iqb-editor-aspect').find('[data-cy="module-help-not-set"]').should('exist');

    cy.loadModule('iqb-editor-aspect-3.1.0.html');

    cy.wait('@uploadModule');
    cy.get('[data-cy="module-help-address"]')
      .should('have.length', 1)
      .and('have.value', 'https://iqb-berlin.github.io/verona-modules-aspect/help/{version}/{lang}/');
    cy.get('[data-cy="module-help-save"]').click();
    cy.wait('@setHelpUrl').its('response.statusCode').should('equal', 200);
    cy.contains('mat-row', 'iqb-editor-aspect').find('[data-cy="module-help-set"]').should('exist');
  });

  it('deletes modules successfully', () => {
    deleteAllModules();

    // Verify modules are removed
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('v-modules');

    cy.contains('mat-row', 'Schemer').should('not.exist');
    cy.contains('mat-row', 'Aspect').should('not.exist');
    cy.contains('mat-row', 'Speedtest').should('not.exist');
    cy.contains('mat-row', 'Stars').should('not.exist');
  });

  // A file older than the version installed under its key is held back, and its row says why, without
  // the error box: a selection of many patch versions would fill the box with one message per file (#2268)
  describe('with a newer patch version installed', () => {
    const module = 'verona-test-player-2.0.0.html';
    let token = '';

    beforeEach(() => {
      cy.loginAPI(Cypress.expose('username'), Cypress.expose('password')).then(session => {
        expect(session.status, 'login for the API').to.equal(201);
        token = session.body.accessToken;
        cy.addModuleVersionAPI(module, '2.0.1', token).its('status').should('equal', 201);
      });
    });

    // Also after a failure: the reset before every spec keeps the modules, and a 2.0.1 left behind would
    // hold back the 2.0.0 of this fixture in every spec after this one.
    afterEach(() => {
      cy.deleteModulesAPI(['verona-test-player@2.0'], token).its('status').should('equal', 200);
    });

    it('keeps it and says so in the row of the older file', () => {
      cy.visit('/');
      cy.findAdminSettings().click();
      clickIndexTabAdmin('v-modules');
      cy.intercept('POST', '**/api/verona-modules*').as('uploadModule');

      cy.loadModule(module);

      cy.wait('@uploadModule');
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('iqb-files-upload', json.modules['newer-installed'].replace('{{version}}', '2.0.1'))
          .should('be.visible');
      });
      cy.get('.error-container').should('not.exist');
      cy.contains('mat-row', 'Verona-Testplayer').should('contain', '2.0.1');
    });
  });
});
