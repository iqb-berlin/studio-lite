import {
  baseGroup,
  primaryWorkspace,
  propertiesUnits,
  propertiesTestNames
} from '../../../support/testData';
import {
  clickIndexTabWsgAdmin,
  clickUnitPropertiesSaveButton,
  editUnitPropertiesAndVerify,
  goToWsMenu,
  openUnitProperties,
  saveWorkspaceSettingsTab,
  selectUnit,
  startEditing,
  waitForSuccess
} from '../../../support/helpers';
import { addState } from '../../../support/helpers/group-admin';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe('Unit Properties Panel', () => {
  let base: TestBase;

  before(() => {
    createTestBaseAPI({ units: [propertiesUnits.propUnit1, propertiesUnits.propUnit2] }).then(created => {
      base = created;
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  it('adds a custom state to the group for state-field tests', () => {
    cy.findAdminGroupSettings(baseGroup).click();
    clickIndexTabWsgAdmin('settings');
    addState(propertiesTestNames.stateName);
  });

  // -------------------------------------------------------------------------
  // 1. Display – a unit as loaded has nothing to save
  // -------------------------------------------------------------------------

  describe('Properties panel rendering', () => {
    before(() => {
      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();
    });

    it('save button is disabled when no changes have been made', () => {
      cy.get('[data-cy="workspace-unit-save-button"]').should('be.disabled');
    });
  });

  // -------------------------------------------------------------------------
  // 2. Unit key (short name) – edit, save, persist
  // -------------------------------------------------------------------------

  describe('Unit key – edit and persist', () => {
    const updatedKey = 'PROP_U1_NEW';

    it('saves updated key and it persists after reload', () => {
      editUnitPropertiesAndVerify(
        primaryWorkspace,
        propertiesUnits.propUnit1.shortname,
        () => cy.get('input[formControlName="key"]').clear().type(updatedKey),
        () => cy.get('input[formControlName="key"]').should('have.value', updatedKey)
      );
    });

    it('restores original key', () => {
      startEditing();
      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
      cy.get('input[formControlName="key"]').clear().type(propertiesUnits.propUnit1.shortname);
      clickUnitPropertiesSaveButton();
    });
  });

  // -------------------------------------------------------------------------
  // 3. Unit description – edit, save, persist
  // -------------------------------------------------------------------------

  describe('Unit description – edit and persist', () => {
    const description = 'This is a test description for the unit.';

    it('saves description and it persists after reload', () => {
      editUnitPropertiesAndVerify(
        primaryWorkspace,
        propertiesUnits.propUnit1.shortname,
        () => cy.get('textarea[formControlName="description"]').clear().type(description),
        () => cy.get('textarea[formControlName="description"]').should('have.value', description)
      );
    });

    it('clearing description persists empty value after reload', () => {
      startEditing();
      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
      cy.get('textarea[formControlName="description"]').clear();
      clickUnitPropertiesSaveButton();

      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();
      cy.get('textarea[formControlName="description"]').should('have.value', '');
    });
  });

  // -------------------------------------------------------------------------
  // 4. Unit state – select and persist
  // -------------------------------------------------------------------------

  describe('Unit state – select and persist', () => {
    it('saves state selection and it persists after reload', () => {
      editUnitPropertiesAndVerify(
        primaryWorkspace,
        propertiesUnits.propUnit1.shortname,
        () => {
          cy.get('mat-select[formControlName="state"]').click();
          cy.get(`mat-option:contains("${propertiesTestNames.stateName}")`).click();
        },
        () => cy.get('mat-select[formControlName="state"]')
          .should('contain.text', propertiesTestNames.stateName)
      );
    });

    it('clearing state (back to empty) persists after reload', () => {
      startEditing();
      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
      cy.get('mat-select[formControlName="state"]').click();
      cy.get('mat-option').first().click();
      clickUnitPropertiesSaveButton();

      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();
      cy.get('mat-select[formControlName="state"]')
        .should('not.contain.text', propertiesTestNames.stateName);
    });
  });

  // -------------------------------------------------------------------------
  // 5. Unit group – create via + button and persist
  // -------------------------------------------------------------------------

  describe('Unit group – create and persist', () => {
    it('creates a new group via the + button and it persists after reload', () => {
      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();
      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');

      cy.get('studio-lite-new-group-button button[mat-icon-button]').click();

      cy.get('mat-dialog-content input[formControlName="text"]')
        .type(propertiesTestNames.groupName);
      cy.get('mat-dialog-actions button[type="submit"]').click();

      cy.get('mat-select[formControlName="group"]')
        .should('contain.text', propertiesTestNames.groupName);
      cy.get('[data-cy="workspace-unit-save-button"]').should('not.be.disabled');
      clickUnitPropertiesSaveButton();

      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();
      cy.get('mat-select[formControlName="group"]')
        .should('contain.text', propertiesTestNames.groupName);
    });

    it('can assign another unit to the existing group via dropdown', () => {
      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit2.shortname);
      startEditing();
      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');

      cy.get('mat-select[formControlName="group"]').click();
      cy.get(`mat-option:contains("${propertiesTestNames.groupName}")`).click();
      clickUnitPropertiesSaveButton();

      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit2.shortname);
      startEditing();
      cy.get('mat-select[formControlName="group"]')
        .should('contain.text', propertiesTestNames.groupName);
    });
  });

  // -------------------------------------------------------------------------
  // 6. Save-or-discard dialog – Save path
  // -------------------------------------------------------------------------

  describe('Save-or-discard dialog – Save path', () => {
    const tempName = 'Temp Edited Name';

    it('saves via dialog Save button and persists', () => {
      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();

      cy.get('input[formControlName="name"]').clear().type(tempName);

      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('dialogSave');
      selectUnit(propertiesUnits.propUnit2.shortname);

      cy.get('studio-lite-save-or-discard, mat-dialog-container').should('be.visible');

      cy.translate(Cypress.expose('locale')).then(json => {
        cy.get('studio-lite-save-or-discard button, mat-dialog-actions button')
          .contains(json.workspace?.save || json.save)
          .click();
      });
      waitForSuccess('@dialogSave');

      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();
      cy.get('input[formControlName="name"]').should('have.value', tempName);
    });
  });

  // -------------------------------------------------------------------------
  // 7. Invalid key – validation
  // -------------------------------------------------------------------------

  describe('Unit key – validation', () => {
    it('shows validation error for forbidden key and clears error once key is valid', () => {
      const validKey = 'PROP_U1_VALID';
      cy.visitWs(primaryWorkspace);
      openUnitProperties(propertiesUnits.propUnit1.shortname);
      startEditing();

      cy.get('input[formControlName="key"]').clear().type('invalid key!').blur();
      cy.get('mat-error').should('be.visible');
      cy.get('input[formControlName="key"]').should('have.class', 'ng-invalid');

      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
      cy.get('input[formControlName="key"]').clear().type(validKey);
      cy.get('mat-error').should('not.exist');
      cy.get('input[formControlName="key"]').should('have.class', 'ng-valid');
      clickUnitPropertiesSaveButton();
    });
  });

  // -------------------------------------------------------------------------
  // 8. Multiple fields changed in one save
  // -------------------------------------------------------------------------

  describe('Multiple fields changed simultaneously', () => {
    const multiName = 'Multi Edit Name';
    const multiDesc = 'Multi edit description text';

    it('saves name and description changed together, both persist after reload', () => {
      editUnitPropertiesAndVerify(
        primaryWorkspace,
        propertiesUnits.propUnit2.shortname,
        () => {
          cy.get('input[formControlName="name"]').clear().type(multiName);
          cy.get('textarea[formControlName="description"]').clear().type(multiDesc);
        },
        () => {
          cy.get('input[formControlName="name"]').should('have.value', multiName);
          cy.get('textarea[formControlName="description"]').should('have.value', multiDesc);
        }
      );
    });
  });

  // -------------------------------------------------------------------------
  // 9. Modules – the newest versions first, all on request (#2289)
  // -------------------------------------------------------------------------

  describe('Module selection – short list', () => {
    const unit = {
      shortname: 'PROP_MODULES', name: 'Module', group: '', player: 'verona-test-player@2.1'
    };
    const unitForSettings = {
      shortname: 'PROP_STABLE', name: 'Module und Einstellungen', group: '', player: 'verona-test-player@2.1'
    };
    const unitNotInstalled = {
      shortname: 'PROP_MISSING', name: 'Player nicht installiert', group: '', player: 'verona-test-player@2.3'
    };
    const player = '[data-cy="unit-properties-player"]';
    const options = '.mat-mdc-select-panel mat-option';
    const showAll = '[data-cy="select-module-show-all-versions"]';
    const expandModules = () => cy.translate(Cypress.expose('locale')).then(json => {
      cy.contains('mat-expansion-panel-header', json['unit-properties'].modules).click();
    });

    before(() => {
      cy.addModuleAPI('verona-test-player-2.0.0.html', base.token).its('status').should('equal', 201);
      cy.addModuleAPI('verona-test-player-2.1.0.html', base.token).its('status').should('equal', 201);
      cy.createUnitAPI(base.wsId, unit, base.token).its('status').should('equal', 201);
      cy.createUnitAPI(base.wsId, unitForSettings, base.token).its('status').should('equal', 201);
      cy.createUnitAPI(base.wsId, unitNotInstalled, base.token).its('status').should('equal', 201);
      cy.visitWs(primaryWorkspace);
      openUnitProperties(unit.shortname);
      startEditing();
    });

    it('offers the newest version, shows all on request and saves an older one', () => {
      expandModules();
      // the list is opened once the unit's player is in the field, as in the test of #2328
      cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.1.0');
      cy.get(player).find('mat-select').click();
      cy.get(options).should('contain.text', 'Verona-Testplayer 2.1.0')
        .and('not.contain.text', 'Verona-Testplayer 2.0.0');

      // no choice: the list opens again with all versions, and the unit keeps its player
      cy.get(showAll).click();
      cy.get(options).should('contain.text', 'Verona-Testplayer 2.0.0');
      cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.1.0');
      cy.get('[data-cy="workspace-unit-save-button"]').should('be.disabled');

      cy.contains(options, 'Verona-Testplayer 2.0.0').click();
      cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.0.0');
      // the version chosen and the unit's stay offered, so nothing is left out
      cy.get(player).find('mat-select').click();
      cy.get(options).should('contain.text', 'Verona-Testplayer 2.0.0')
        .and('contain.text', 'Verona-Testplayer 2.1.0');
      cy.get(showAll).should('not.exist');
      cy.get('.cdk-overlay-transparent-backdrop').click();

      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
      clickUnitPropertiesSaveButton();
      cy.reload();
      expandModules();
      cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.0.0');
    });

    // The settings saved while a version was chosen and not yet saved: the field went back to the unit's version
    // (#2328). The settings are a tab of the workspace now: the way there leaves the unit, which asks first.
    it('keeps the version chosen when the workspace settings are opened from the unit', () => {
      openUnitProperties(unitForSettings.shortname);
      // The form of the unit before stays until this one has loaded, and its modules panel may still be open:
      // reloaded once this unit is shown, the panel is closed. The list is opened once the unit's player is set.
      cy.get('input[formControlName="key"]').should('have.value', unitForSettings.shortname);
      // only now: until this unit is shown, the bar is that of the unit before, which is edited
      startEditing();
      cy.reload();
      expandModules();
      cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.1.0');
      cy.get(player).find('mat-select').click();
      cy.get(showAll).click();
      cy.contains(options, 'Verona-Testplayer 2.0.0').click();
      cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.0.0');

      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
      goToWsMenu();
      cy.get('[data-cy="workspace-edit-unit-settings"]').click();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('mat-dialog-container button', json.workspace.save).click();
      });
      waitForSuccess('@saveProps');
      // a new workspace offers stable modules only; both test players are stable: switched off, what is offered
      // stays the same
      cy.get('[data-cy="workspace-routes-settings"]').should('have.attr', 'aria-selected', 'true');
      cy.get('[data-cy="edit-workspace-settings-stable-only"] input').should('be.checked').uncheck({ force: true });
      saveWorkspaceSettingsTab();

      openUnitProperties(unitForSettings.shortname);
      expandModules();
      cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.0.0');
    });

    // The hint is about the version in the field: after a choice it stood on until the unit was opened again (#2336)
    it('no longer calls the player invalid once a version is chosen', () => {
      openUnitProperties(unitNotInstalled.shortname);
      // as above: reloaded once this unit is shown, with the modules panel closed
      cy.get('input[formControlName="key"]').should('have.value', unitNotInstalled.shortname);
      startEditing();
      cy.reload();
      expandModules();
      cy.translate(Cypress.expose('locale')).then(json => {
        const hint = json.modules['not-valid-module-type'].replace('{{ module }}', json.modules['player-name']);
        cy.get(player).should('contain.text', hint);
        cy.get(player).find('mat-select').click();
        cy.contains(options, 'Verona-Testplayer 2.1.0').click();
        cy.get(player).find('.mat-mdc-select-value').should('contain.text', 'Verona-Testplayer 2.1.0');
        cy.get(player).should('not.contain.text', hint);
      });
    });
  });
});
