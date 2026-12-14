import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, primaryWorkspace } from '../../../support/testData';

import {
  clickIndexTabWsgAdmin,
  FIRST_WORKSPACE_REQUEST_TIMEOUT,
  goToWsMenu,
  openWorkspaceSettingsDialog,
  saveWorkspaceSettings,
  selectUnit,
  setRouteVisibility
} from '../../../support/helpers';
import { createGroupAdminBaseAPI, GroupAdminBase } from '../../../support/helpers/test-base';

/**
 * The cell of the group admin's table that names the routes the workspace hides. The row is found by the
 * name column: the drop box column holds names of workspaces as well (#2251).
 */
const hiddenRoutesOf = (workspace: string) => cy.contains('mat-cell.mat-column-name', workspace)
  .parent()
  .find('.mat-column-hiddenRoutes');

/** A unit of the primary workspace: its tabs are the ones the settings hide. */
const tabsUnit = { shortname: 'TABS1', name: 'Reiter', group: '' };

/** Enters the primary workspace and opens the unit, whose tabs show then; the workspace's overview has its own. */
const openUnitTabs = () => {
  cy.visitWs(primaryWorkspace);
  selectUnit(tabsUnit.shortname);
  cy.get('[data-cy="workspace-routes-properties"]').should('exist');
};

// ===========================================================================
describe('Workspace Settings – hiddenRoutes', () => {
  let base: GroupAdminBase;

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(created => {
      base = created;
      cy.createUnitAPI(base.wsId, tabsUnit, base.token).its('status').should('equal', 201);
    });
  });

  /**
   * Loads the page anew at this address of the unit, as a bookmark does, not by the router of the page open, which
   * would keep the unit list and the settings it has.
   */
  const openAnew = (unitId: string, address: string) => {
    cy.window().then(win => win.history.replaceState(null, '', `#/a/${base.wsId}/${unitId}/${address}`));
    cy.reload();
  };

  // -------------------------------------------------------------------------
  describe('Hiding the Editor tab', () => {
    it('hides the Editor tab when the route is added to hiddenRoutes', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('editor', false);
      saveWorkspaceSettings();
      openUnitTabs();
      cy.get('[data-cy="workspace-routes-editor"]').should('not.exist');
    });

    it('shows the remaining workspace tabs (properties, preview, schemer, comments)', () => {
      cy.get('[data-cy="workspace-routes-properties"]').should('exist');
      cy.get('[data-cy="workspace-routes-preview"]').should('exist');
      cy.get('[data-cy="workspace-routes-schemer"]').should('exist');
      cy.get('[data-cy="workspace-routes-comments"]').should('exist');
    });

    it('names the Editor in the column of hidden routes when the route is hidden', () => {
      cy.visit('/');
      cy.findAdminGroupSettings(baseGroup).click();
      clickIndexTabWsgAdmin('workspaces');

      cy.translate(Cypress.expose('locale')).then(json => {
        hiddenRoutesOf(primaryWorkspace).should('contain', json.workspace.routes.editor);
      });
    });

    it('restores the Editor tab when the route is removed from hiddenRoutes', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('editor', true);
      saveWorkspaceSettings();

      openUnitTabs();
      cy.get('[data-cy="workspace-routes-editor"]').should('exist');
    });

    it('names only what a new workspace hides once the Editor is made visible again', () => {
      cy.visit('/');
      cy.findAdminGroupSettings(baseGroup).click();
      clickIndexTabWsgAdmin('workspaces');

      // a new workspace starts with the supplementary material hidden (WorkspaceService.create)
      cy.translate(Cypress.expose('locale')).then(json => {
        hiddenRoutesOf(primaryWorkspace)
          .should($cell => expect($cell.text().trim()).to.equal(json.workspace.routes.notes));
      });
    });
  });

  // -------------------------------------------------------------------------
  describe('Hiding the Preview tab', () => {
    it('hides the Preview tab when the route is added to hiddenRoutes', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('preview', false);
      saveWorkspaceSettings();

      openUnitTabs();
      cy.get('[data-cy="workspace-routes-preview"]').should('not.exist');
    });

    it('shows all other tabs (properties, editor, schemer, comments)', () => {
      cy.get('[data-cy="workspace-routes-properties"]').should('exist');
      cy.get('[data-cy="workspace-routes-editor"]').should('exist');
      cy.get('[data-cy="workspace-routes-schemer"]').should('exist');
      cy.get('[data-cy="workspace-routes-comments"]').should('exist');
    });

    it('restores the Preview tab when the route is removed from hiddenRoutes', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('preview', true);
      saveWorkspaceSettings();

      openUnitTabs();
      cy.get('[data-cy="workspace-routes-preview"]').should('exist');
    });
  });

  // -------------------------------------------------------------------------
  // a tab of its own since #2200
  describe('Hiding the Metadata tab', () => {
    it('hides the Metadata tab and shows it hidden in the overview of the workspaces', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('metadata', false);
      saveWorkspaceSettings();

      openUnitTabs();
      cy.get('[data-cy="workspace-routes-metadata"]').should('not.exist');
      cy.get('[data-cy="workspace-routes-properties"]').should('exist');

      cy.visit('/');
      cy.findAdminGroupSettings(baseGroup).click();
      clickIndexTabWsgAdmin('workspaces');
      cy.translate(Cypress.expose('locale')).then(json => {
        hiddenRoutesOf(primaryWorkspace).should('contain', json.workspace.routes.metadata);
      });
    });

    it('restores the Metadata tab when the route is removed from hiddenRoutes', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('metadata', true);
      saveWorkspaceSettings();

      openUnitTabs();
      cy.get('[data-cy="workspace-routes-metadata"]').should('exist');
    });
  });

  // -------------------------------------------------------------------------
  describe('Hiding multiple tabs at once', () => {
    it('hides both Schemer and Comments tabs simultaneously', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('schemer', false);
      setRouteVisibility('comments', false);
      saveWorkspaceSettings();

      openUnitTabs();
      cy.get('[data-cy="workspace-routes-schemer"]').should('not.exist');
      cy.get('[data-cy="workspace-routes-comments"]').should('not.exist');
    });

    it('keeps Editor and Preview tabs visible while Schemer and Comments are hidden', () => {
      cy.get('[data-cy="workspace-routes-editor"]').should('exist');
      cy.get('[data-cy="workspace-routes-preview"]').should('exist');
    });

    // a workspace that hides the coding tab codes nowhere in the studio: there is no coding report to show
    it('leaves out the coding report while the Schemer is hidden', () => {
      cy.get('[data-cy="workspace-overview-row"]').click();
      cy.get('[data-cy="workspace-routes-reports"]').click();
      cy.get('[data-cy="workspace-reports-metadata"]').should('exist');
      cy.get('[data-cy="workspace-reports-coding"]').should('not.exist');

      goToWsMenu();
      cy.get('[data-cy="workspace-edit-unit-reports"]').click();
      cy.get('[data-cy="workspace-edit-unit-show-metadata"]').should('be.visible');
      cy.get('[data-cy="workspace-edit-unit-show-coding-report"]').should('not.exist');
      cy.get('body').type('{esc}{esc}');
    });

    it('restores Schemer and Comments tabs when routes are removed from hiddenRoutes', () => {
      openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
      setRouteVisibility('schemer', true);
      setRouteVisibility('comments', true);
      saveWorkspaceSettings();

      openUnitTabs();
      cy.get('[data-cy="workspace-routes-schemer"]').should('exist');
      cy.get('[data-cy="workspace-routes-comments"]').should('exist');
    });
  });

  // -------------------------------------------------------------------------
  // Opened with its address, by a reload or a bookmark, a hidden tab showed: the workspace had not
  // loaded its settings when the router let the view through (#2223).
  describe('Opening a hidden tab by its address', () => {
    let unitId = '';

    before(() => {
      cy.createUnitAPI(base.wsId, { shortname: 'HIDDEN1', name: 'Ausgeblendet', group: '' }, base.token)
        .then(created => {
          expect(created.status, 'unit').to.equal(201);
          unitId = String(created.body);
        });
      cy.updateWsSettingsAPI(base.wsId, { hiddenRoutes: ['notes', 'editor'] }, base.token)
        .its('status').should('equal', 200);
    });

    it('leads to the properties instead of a hidden tab', () => {
      openAnew(unitId, 'notes');

      cy.url({ timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT })
        .should('match', new RegExp(`/a/${base.wsId}/${unitId}/properties$`));
      cy.get('[data-cy="workspace-routes-properties"]').should('exist');
      cy.get('studio-lite-unit-rich-notes').should('not.exist');
    });

    it('unpins a hidden tab pinned beside another', () => {
      openAnew(unitId, '(properties//secondary:editor)');

      cy.url({ timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT })
        .should('match', new RegExp(`/a/${base.wsId}/${unitId}/properties$`));
      cy.get('[data-cy="workspace-routes-properties"]').should('exist');
      cy.get('studio-lite-unit-editor').should('not.exist');
    });
  });

  // -------------------------------------------------------------------------
  // With a tab hidden before the one chosen, the next unit opened one tab further left: the place of the tab
  // among those shown was looked up among all tabs (#2518).
  describe('Opening another unit with a tab hidden before the one chosen', () => {
    const unitIds: string[] = [];

    before(() => {
      ['SWITCH1', 'SWITCH2'].forEach(shortname => {
        cy.createUnitAPI(base.wsId, { shortname, name: shortname, group: '' }, base.token)
          .then(created => {
            expect(created.status, 'unit').to.equal(201);
            unitIds.push(String(created.body));
          });
      });
      cy.updateWsSettingsAPI(base.wsId, { hiddenRoutes: ['notes', 'metadata'] }, base.token)
        .its('status').should('equal', 200);
    });

    // from the editor, one tab further left was the hidden metadata, which led to the properties
    ['preview', 'editor'].forEach(tab => {
      it(`opens the next unit in the ${tab} as well`, () => {
        openAnew(unitIds[0], 'properties');
        cy.get(`[data-cy="workspace-routes-${tab}"]`, { timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT }).click();
        cy.url().should('match', new RegExp(`/a/${base.wsId}/${unitIds[0]}/${tab}$`));

        selectUnit('SWITCH2');

        cy.url().should('match', new RegExp(`/a/${base.wsId}/${unitIds[1]}/${tab}$`));
      });
    });
  });

  // -------------------------------------------------------------------------
  // Another metadata profile leaves the open unit. Built anew then, the workspace asked for its settings while
  // they were being saved and got the ones before: a tab just hidden showed again, and the dialog, saved once
  // more, wrote the old profile back (#2243). Now the unit is left for the workspace's overview, and the
  // workspace stays: what is checked is the outcome, the tab hidden and the profile saved.
  describe('Saving another metadata profile from within the workspace', () => {
    let unitId = '';

    const openSettings = () => {
      cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
      cy.get('[data-cy="workspace-edit-unit-settings"]').click();
    };

    before(() => {
      cy.createUnitAPI(base.secondaryWsId, { shortname: 'PROFILE1', name: 'Profil', group: '' }, base.token)
        .then(created => {
          expect(created.status, 'unit').to.equal(201);
          unitId = String(created.body);
        });
      cy.updateWsSettingsAPI(
        base.secondaryWsId,
        { unitMDProfile: 'https://example.org/unit-profile.json', hiddenRoutes: [] },
        base.token
      ).its('status').should('equal', 200);
    });

    it('shows the settings saved, in the tabs and in the dialog opened again', () => {
      cy.visit(`/#/a/${base.secondaryWsId}/${unitId}/properties`);
      cy.get('[data-cy="workspace-routes-notes"]', { timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT }).should('exist');
      // held back on its way to the server, so that a workspace asking for the settings meanwhile is answered first
      cy.intercept('PATCH', `/api/workspaces/${base.secondaryWsId}/settings`, () => Cypress.Promise.delay(1000))
        .as('saveSettings');

      openSettings();
      cy.get('[data-cy="edit-workspace-settings-select-unit-profile"]').click();
      // the empty option: no profile
      cy.get('mat-option').first().click();
      setRouteVisibility('notes', false);
      cy.get('[data-cy="edit-workspace-settings-submit-button"]').click();
      cy.wait('@saveSettings');

      cy.url().should('match', new RegExp(`/a/${base.secondaryWsId}/overview$`));
      selectUnit('PROFILE1');
      cy.get('[data-cy="workspace-routes-properties"]').should('exist');
      cy.get('[data-cy="workspace-routes-notes"]').should('not.exist');
      openSettings();
      cy.get('[data-cy="edit-workspace-settings-select-unit-profile"]').should('exist');
      cy.get('[data-cy="edit-workspace-settings-unit-profile-not-in-group"]').should('not.exist');
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('studio-lite-edit-workspace-settings mat-checkbox', json.workspace.routes.notes)
          .find('input[type="checkbox"]')
          .should('not.be.checked');
      });
    });
  });
});
