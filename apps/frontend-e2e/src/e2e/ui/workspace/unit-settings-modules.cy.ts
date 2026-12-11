import {
  baseGroup,
  primaryWorkspace,
  secondaryWorkspace,
  UnitData
} from '../../../support/testData';
import {
  selectProfileForAreaFromGroup,
  selectProfileForGroup
} from '../../../support/metadata/metadata-util';
import { IqbProfile } from '../../../support/metadata/iqbProfile';
import {
  openWorkspaceSettingsDialog,
  saveWorkspaceSettings,
  selectUnit,
  setModuleWithoutVerification,
  setRouteVisibility,
  verifyModuleConfiguration
} from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

/** A unit of the primary workspace, whose tabs the settings show or hide. */
const notesUnit: UnitData = { shortname: 'NOTES1', name: 'Material', group: '' };

describe('Workspace Settings & Verona Modules', () => {
  let base: TestBase;

  before(() => {
    createTestBaseAPI().then(created => {
      base = created;
      // the tabs whose settings are checked are a unit's
      cy.createUnitAPI(base.wsId, notesUnit, base.token).its('status').should('equal', 201);
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('selects metadata profile from workspace settings', () => {
    selectProfileForGroup(baseGroup, IqbProfile.DEu);
    selectProfileForGroup(baseGroup, IqbProfile.DEi);
  });

  it('selects metadata profile from group settings and verifies in workspace settings', () => {
    selectProfileForAreaFromGroup([IqbProfile.DEu, IqbProfile.DEi], primaryWorkspace, baseGroup);
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
    cy.get('[data-cy="workspace-edit-unit-settings"]').click();
    cy.get('[data-cy="edit-workspace-settings-select-unit-profile"]').should(
      'contain.text',
      'Deu'
    );
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.clickDialogButton(json.cancel || json.close);
    });
  });

  it('displays available modules in dropdowns', () => {
    cy.visitWs(secondaryWorkspace);
    cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
    cy.get('[data-cy="workspace-edit-unit-settings"]').click();

    // Verify editor options
    cy.get('[data-cy="edit-workspace-settings-editor"]')
      .find('mat-select').click();
    cy.get('mat-option').should('have.length', 2);
    cy.get('body').type('{esc}');

    // Verify player options
    cy.get('[data-cy="edit-workspace-settings-player"]')
      .find('mat-select').click();
    cy.get('mat-option').should('have.length', 3);
    cy.get('body').type('{esc}');

    // Verify schemer options
    cy.get('[data-cy="edit-workspace-settings-schemer"]')
      .find('mat-select').click();
    cy.get('mat-option').should('have.length', 1);
    cy.get('body').type('{esc}');

    cy.translate(Cypress.expose('locale')).then(json => {
      cy.clickDialogButton(json.cancel || json.close);
    });
  });

  // the page loaded afresh, no workspace was open to load the modules (#2324)
  it('offers the modules when the settings are opened from the group administration', () => {
    openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);

    [{ moduleType: 'editor', count: 2 }, { moduleType: 'player', count: 3 }, { moduleType: 'schemer', count: 1 }]
      .forEach(({ moduleType, count }) => {
        cy.get(`[data-cy="edit-workspace-settings-${moduleType}"]`)
          .find('mat-select').click();
        cy.get('mat-option').should('have.length', count);
        cy.get('body').type('{esc}');
      });

    cy.translate(Cypress.expose('locale')).then(json => {
      cy.clickDialogButton(json.cancel || json.close);
    });
  });

  it('configures Verona modules for workspace', () => {
    setModuleWithoutVerification(primaryWorkspace, 'Aspect', 'Aspect', 'Schemer');
  });

  it('verifies module configuration persists after page reload', () => {
    cy.visit('/');
    cy.visitWs(primaryWorkspace);
    verifyModuleConfiguration(primaryWorkspace, 'Aspect', 'Aspect', 'Schemer');
  });

  it('validates module settings are workspace-specific', () => {
    verifyModuleConfiguration(primaryWorkspace, 'Aspect', 'Aspect', 'Schemer');

    cy.visitWs(secondaryWorkspace);
    cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
    cy.get('[data-cy="workspace-edit-unit-settings"]').click();

    cy.get('[data-cy="edit-workspace-settings-editor"]')
      .find('mat-select').should('have.class', 'mat-mdc-select-empty');
    cy.get('[data-cy="edit-workspace-settings-player"]')
      .find('mat-select').should('have.class', 'mat-mdc-select-empty');
    cy.get('[data-cy="edit-workspace-settings-schemer"]')
      .find('mat-select').should('have.class', 'mat-mdc-select-empty');

    cy.translate(Cypress.expose('locale')).then(json => {
      cy.clickDialogButton(json.cancel || json.close);
    });
  });

  it('configures workspace with alternative module combinations', () => {
    setModuleWithoutVerification(secondaryWorkspace, 'Aspect', 'Stars', 'Schemer');
    verifyModuleConfiguration(primaryWorkspace, 'Aspect', 'Aspect', 'Schemer');
  });

  // A new workspace starts with the notes route hidden, so it is shown first and hidden again. The tabs are a
  // unit's: the settings are changed while one is open.
  it('shows a route tab (Begleitmaterial / notes) when checked in settings', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(notesUnit.shortname);
    cy.get('[data-cy="workspace-routes-properties"]').should('exist');

    cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
    cy.get('[data-cy="workspace-edit-unit-settings"]').click();

    setRouteVisibility('notes', true);
    saveWorkspaceSettings();

    cy.get('[data-cy="workspace-routes-notes"]').should('be.visible');
  });

  it('hides the route tab again when unchecked in settings', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(notesUnit.shortname);
    cy.get('[data-cy="workspace-routes-notes"]').should('be.visible');

    cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
    cy.get('[data-cy="workspace-edit-unit-settings"]').click();

    setRouteVisibility('notes', false);
    saveWorkspaceSettings();

    cy.get('[data-cy="workspace-routes-notes"]').should('not.exist');
  });

  // The lists of the default modules offered betas even with the checkbox ticked (#2313). They follow it at once,
  // before the settings are saved. The base has no beta; the teardown removes this one with the other modules.
  it('offers a beta as default player only while the checkbox allows betas', () => {
    const stableOnly = '[data-cy="edit-workspace-settings-stable-only"] input';
    const openPlayers = () => {
      cy.get('[data-cy="edit-workspace-settings-player"]').find('mat-select').click();
      return cy.get('mat-option');
    };
    cy.addModuleVersionAPI('verona-test-player-2.1.0.html', '2.2.0-beta', base.token)
      .its('status').should('equal', 201);
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
    cy.get('[data-cy="workspace-edit-unit-settings"]').click();

    cy.get(stableOnly).check({ force: true });
    openPlayers().should('contain.text', 'IQB-Player (Aspect) 3.1.0')
      .and('not.contain.text', 'Verona-Testplayer 2.2.0-beta');
    cy.get('body').type('{esc}');

    cy.get(stableOnly).uncheck({ force: true });
    openPlayers().should('contain.text', 'Verona-Testplayer 2.2.0-beta');
    cy.get('body').type('{esc}');

    cy.translate(Cypress.expose('locale')).then(json => {
      cy.clickDialogButton(json.cancel || json.close);
    });
  });
});
