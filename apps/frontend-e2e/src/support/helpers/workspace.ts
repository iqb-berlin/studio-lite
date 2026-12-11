/**
 * Workspace and unit management helper functions for Cypress E2E tests
 * Contains functions for creating, deleting, and managing units
 */

import type { UnitLockDto, WorkspaceGroupInListDto } from '@studio-lite-lib/api-dto';
import { UnitData } from '../testData';
import { clickIndexTabWorkspace, goToWsMenu } from './navigation';
import { waitForSuccess } from './common';

/**
 * Selects a unit by name, in the unit list: the band below the header names the unit opened by its key, and may
 * still name the one before while the next opens (#2467)
 * @param unitName - Unit name to select
 * @example
 * selectUnit('Unit 1');
 */
export function selectUnit(unitName: string): void {
  cy.contains('.unit-row', unitName).should('exist').click({ force: true });
}

/**
 * Deletes a unit by shortname
 * @param shortname - Unit shortname
 * @example
 * deleteUnit('M6_AK0011');
 */
export function deleteUnit(shortname: string): void {
  cy.intercept('DELETE', '**/workspaces/*/units*').as('deleteUnits');
  cy.get('[data-cy="workspace-delete-unit-button"]').click();
  cy.get('[data-cy="workspace-select-unit-list-filter-units"]')
    .should('exist')
    .click()
    .type(shortname);
  cy.get(`[data-cy="workspace-select-unit-list-checkbox-${shortname}"]`).then($cb => {
    const isChecked = $cb.hasClass('mat-mdc-checkbox-checked') ||
      $cb.hasClass('mat-checkbox-checked') ||
      $cb.find('input[type="checkbox"]').prop('checked');
    if (!isChecked) {
      cy.wrap($cb).click();
    }
  });
  cy.get('[data-cy="workspace-select-unit-button"]').click();
  cy.get('studio-lite-delete-dialog').should('exist');
  cy.get('studio-lite-delete-dialog button[color="primary"]').should('be.visible').click();
  cy.wait('@deleteUnits');
  cy.get('studio-lite-delete-dialog').should('not.exist');
}

/**
 * Adds a simple unit with just a key
 * @param kurzname - Unit key/shortname
 * @example
 * addUnit('M1_001');
 */
export function addUnit(kurzname: string): void {
  cy.get('[data-cy="workspace-add-units"]').click();
  cy.get('[data-cy="workspace-add-unit-new-empty-unit"]').click();
  cy.get('[data-cy="workspace-new-unit-unit-key"]').type(kurzname);
  cy.clickDataCyWithResponseCheck(
    '[data-cy="workspace-new-unit-submit-button"]',
    [201],
    '/api/workspaces/*/units',
    'POST',
    'addUnit'
  );
}

/**
 * Adds a unit with full details (key, name, group)
 * @param unit - Unit data object
 * @example
 * addUnitPred({
 *   shortname: 'M1_001',
 *   name: 'Math Unit 1',
 *   group: 'Group A'
 * });
 */
export function addUnitPred(unit: UnitData): void {
  cy.get('[data-cy="workspace-add-units"]').click();
  cy.get('[data-cy="workspace-add-unit-new-empty-unit"]').click();
  cy.get('[data-cy="workspace-new-unit-unit-key"]').type(unit.shortname);
  cy.get('[data-cy="workspace-new-unit-unit-name"]').type(unit.name);
  if (unit.group) selectNewUnitGroup(unit.group);
  cy.clickDataCyWithResponseCheck('[data-cy="workspace-new-unit-submit-button"]',
    [201],
    '/api/workspaces/*/units',
    'POST',
    'addUnit');
}

/**
 * The workspace the page shows, by its id, and the token of the user logged in -- what the API
 * commands ask for. The id from the address (`#/a/<id>`), waited for until the router has set it.
 * @example
 * workspaceOfPage().then(({ wsId, token }) => cy.getUnitsByWsAPI(wsId, token));
 */
export function workspaceOfPage(): Cypress.Chainable<{ wsId: string; token: string }> {
  return cy.location('hash')
    .should('match', /^#\/a\/\d+/)
    .then(hash => {
      const [, wsId] = hash.match(/^#\/a\/(\d+)/) || [];
      return cy.window().then(win => ({ wsId, token: win.localStorage.getItem('id_token') || '' }));
    });
}

/**
 * Puts the new unit of the open dialog into a group, and creates the group if the dialog does not
 * offer it (#1789, #1826).
 *
 * The dialog offers a select of the workspace's groups, or only an input when it knows none -- which
 * groups it knows depends on which of two requests answered first, so a group the workspace has may
 * be missing. Whichever control the dialog shows is waited for; it keeps it until the button for a
 * new group is clicked. In the select, the options are read once its own panel is open and has
 * them: the panel renders all of the dialog's groups at once, and they do not change while the
 * dialog is open. A group not among them is typed in as a new one, as into the input. Nothing is
 * decided before the state it is decided by is there.
 * @param group - Name of the group
 */
function selectNewUnitGroup(group: string): void {
  cy.get('[data-cy="workspace-new-unit-group"], [data-cy="workspace-new-unit-new-group"]')
    .then($groupControl => {
      if ($groupControl.is('[data-cy="workspace-new-unit-group"]')) {
        cy.wrap($groupControl).click();
        // The select names its panel while it is open -- not any listbox of the page
        cy.wrap($groupControl).should('have.attr', 'aria-controls').then(panelId => {
          cy.get(`#${panelId}`)
            .should($panel => expect($panel.find('mat-option')).to.have.length.greaterThan(0))
            .then($panel => {
              const $option = $panel.find('mat-option').filter((_, option) => option.textContent?.trim() === group);
              if ($option.length > 0) {
                cy.wrap($option).click();
                cy.wrap($groupControl).should('contain.text', group);
              } else {
                // The topmost backdrop is the one of this panel; its centre may lie under the panel
                cy.get('.cdk-overlay-transparent-backdrop').last().click({ force: true });
                cy.get(`#${panelId}`).should('not.exist');
                cy.get('[data-cy="workspace-new-unit-add-new-group"]').click();
                cy.get('[data-cy="workspace-new-unit-new-group"]').clear().type(group);
              }
            });
        });
      } else {
        cy.wrap($groupControl).clear().type(group);
      }
    });
}

/**
 * Creates a unit from an existing unit
 * @param ws - Source workspace (format: "Group: Workspace")
 * @param unit1 - Source unit to copy from
 * @param newUnit - New unit data. Its group is picked, or created if the dialog does not offer it;
 * without a group, the unit gets none.
 * @example
 * addUnitFromExisting('Math: Workspace 1', sourceUnit, newUnit);
 */
export function addUnitFromExisting(ws: string, unit1: UnitData, newUnit: UnitData): void {
  cy.get('[data-cy="workspace-add-units"]').click();
  cy.get('[data-cy="workspace-add-unit-from-existing"]').click();
  cy.get('mat-select').click();
  cy.get(`mat-option:contains("${ws}")`).click();
  cy.get(`[data-cy="workspace-select-unit-list-checkbox-${unit1.shortname}"]`).click();
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.clickDialogButton(json.continue);
  });
  cy.get('[data-cy="workspace-new-unit-unit-key"]').clear().type(newUnit.shortname);
  cy.get('[data-cy="workspace-new-unit-unit-name"]').clear().type(newUnit.name);
  if (newUnit.group) selectNewUnitGroup(newUnit.group);
  cy.clickDataCyWithResponseCheck('[data-cy="workspace-new-unit-submit-button"]',
    [201],
    '/api/workspaces/*/units',
    'POST',
    'createUnitFromExisting');
}

/**
 * Moves a unit from one workspace to another
 * @param wsorigin - Source workspace name
 * @param wsdestination - Destination workspace name
 * @param unit - Unit to move
 * @example
 * moveUnit('Workspace 1', 'Workspace 2', unit);
 */
export function moveUnit(wsorigin: string, wsdestination: string, unit: UnitData): void {
  cy.visit('/');
  cy.visitWs(wsorigin);
  goToWsMenu();
  cy.get('[data-cy="workspace-edit-unit-move-unit"]').click();
  cy.get('mat-select').click();
  cy.get(`mat-option:contains("${wsdestination}")`).click();
  cy.get(`[data-cy="workspace-select-unit-list-checkbox-${unit.shortname}"]`).click();
  cy.clickDataCyWithResponseCheck(
    '[data-cy="workspace-move-unit-button"]',
    [200],
    '/api/workspaces/*/units/workspace-id',
    'PATCH',
    'createUnitFromExisting'
  );
}

/**
 * Imports units from a zip file
 * @param filename - Zip filename in fixtures folder
 * @example
 * importExercise('test_units.zip');
 */
export function importExercise(filename: string): void {
  const path: string = `../frontend-e2e/src/fixtures/${filename}`;
  cy.get('[data-cy="workspace-add-units"]').click();
  cy.get('input[type=file]')
    .selectFile(path, {
      action: 'select',
      force: true
    });
}

/**
 * Selects multiple units from the unit list
 * @param unitNames - Array of unit names to select
 * @example
 * selectListUnits(['Unit 1', 'Unit 2']);
 */
export function selectListUnits(unitNames: string[]): void {
  cy.get('[data-cy="workspace-select-unit-list-key"]').should('exist');
  unitNames.forEach(name => {
    cy.get(`[data-cy="workspace-select-unit-list-checkbox-${name}"]`).click();
  });
}

/**
 * Creates a new rich note
 * @param content - Text content of the rich note
 * @param optionIndex - The index of the tag to select (default: -1 for last)
 * @param linkItemName - Optional item to link to
 * @example
 * createRichNote('Erste Rich Note', 0);
 * createRichNote('Note linked to 01', -1, '01');
 */
export function createRichNote(content: string, optionIndex: number = -1, linkItemName?: string): void {
  cy.get('[data-cy="rich-note-add"]').first().click({ force: true });
  cy.get('mat-select[formControlName="tagId"]').click();
  if (optionIndex === -1) {
    cy.get('mat-option').last().click();
  } else if (optionIndex === 0) {
    cy.get('mat-option').first().click();
  } else {
    cy.get('mat-option').eq(optionIndex).click();
  }
  cy.get('tiptap-editor .ProseMirror').type(content);
  if (linkItemName) {
    cy.get('[data-cy="comment-editor-link-to-item"]').click();
    cy.contains('mat-option', linkItemName).click();
  }
  cy.get('[data-cy="rich-note-dialog-save"]').click({ force: true });
}

/**
 * Edits the last rich note
 * @param addedContent - Text content to append to the rich note
 * @example
 * editRichNote(' (bearbeitet)');
 */
export function editRichNote(addedContent: string): void {
  cy.get('[data-cy="rich-note-edit"]').last().click({ force: true });
  // Once open, the dialog moves the focus to its first field; what is typed before goes there
  cy.get('mat-dialog-container')
    .should('have.class', 'mdc-dialog--open')
    .and('not.have.class', 'mdc-dialog--opening');
  cy.get('tiptap-editor .ProseMirror').click().type(`{moveToEnd}${addedContent}`);
  cy.get('[data-cy="rich-note-dialog-save"]').click({ force: true });
}

/**
 * Submits selected units to the configured drop-box
 * @param unitNames - Array of unit names to submit
 * @example
 * submitUnits(['Unit 1', 'Unit 2']);
 */
export function submitUnits(unitNames: string[]): void {
  cy.intercept('PATCH', '**/workspaces/*/units/drop-box-history').as('submitUnitsReq');
  cy.get('[data-cy="workspace-edit-unit-menu"]').click();
  cy.get('[data-cy="workspace-edit-unit-submit-units"]').click();
  cy.get('mat-mdc-dialog-container, mat-dialog-container').should('be.visible');
  selectListUnits(unitNames);
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.get('[data-cy="workspace-select-unit-button"]')
      .contains(json.workspace['submit-units'])
      .click();
  });
  waitForSuccess('@submitUnitsReq');
}

/**
 * Returns units from the drop-box back to the original workspace
 * @param unitNames - Array of unit names to return
 * @example
 * returnSubmittedUnits(['Unit 1', 'Unit 2']);
 */
export function returnSubmittedUnits(unitNames: string[]): void {
  cy.intercept('PATCH', '**/workspaces/*/units/drop-box-history').as('returnUnitsReq');
  cy.get('[data-cy="workspace-edit-unit-menu"]').click();
  cy.get('[data-cy="workspace-edit-unit-return-submitted-units"]').click();
  cy.get('mat-mdc-dialog-container, mat-dialog-container').should('be.visible');
  selectListUnits(unitNames);
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.get('[data-cy="workspace-select-unit-button"]')
      .contains(json.workspace['return-submitted-units'])
      .click();
  });
  // Wait for backend reponse
  waitForSuccess('@returnUnitsReq');
}

/**
 * Opens the unit groups of the workspace, a tab of its own, from the workspace menu
 * @example
 * openGroupManagement();
 */
export function openGroupManagement(): void {
  goToWsMenu();
  cy.get('[data-cy="workspace-edit-unit-manage-unit-groups"]').click();
  cy.get('[data-cy="workspace-routes-groups"]').should('have.attr', 'aria-selected', 'true');
  cy.get('studio-lite-group-manage').should('exist');
}

/**
 * Opens the settings of the workspace, a tab of its own for an admin of its group, from the workspace menu.
 * An open unit is left for it.
 * @example
 * openWorkspaceSettings();
 */
export function openWorkspaceSettings(): void {
  goToWsMenu();
  cy.get('[data-cy="workspace-edit-unit-settings"]').click();
  cy.get('[data-cy="workspace-routes-settings"]').should('have.attr', 'aria-selected', 'true');
  cy.get('[data-cy="workspace-settings"] studio-lite-workspace-settings-form').should('exist');
}

/**
 * Saves the settings tab of the workspace and waits for the API: a reload right after the click would cancel
 * the request (#1743)
 * @example
 * saveWorkspaceSettingsTab();
 */
export function saveWorkspaceSettingsTab(): void {
  cy.intercept('PATCH', '/api/workspaces/*/settings').as('saveWsSettingsTab');
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.contains('[data-cy="workspace-settings"] studio-lite-save-changes button', json.workspace.save).click();
  });
  waitForSuccess('@saveWsSettingsTab');
}

/**
 * Adds a new group on the unit groups tab
 * @param groupName - Name of the new group
 * @example
 * addGroupFromManagement('New Group');
 */
export function addGroupFromManagement(groupName: string): void {
  cy.get('studio-lite-group-menu').find('mat-icon').contains('add').click();
  cy.get('mat-dialog-container input[formControlName="text"]').type(groupName);
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.clickDialogButton(json.save);
  });
}

/**
 * Renames a group on the unit groups tab
 * @param oldGroupName - The name of the group to select and rename
 * @param newGroupName - The new name of the group
 * @example
 * renameGroupFromManagement('Old Name', 'New Name');
 */
export function renameGroupFromManagement(oldGroupName: string, newGroupName: string): void {
  cy.get('studio-lite-group-manage .group-row').contains(oldGroupName).click();
  cy.get('studio-lite-group-menu').find('mat-icon').contains('edit').click();
  cy.get('mat-dialog-container input[formControlName="text"]').clear().type(newGroupName);
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.clickDialogButton(json.save);
  });
}

/**
 * Deletes a group on the unit groups tab
 * @param groupName - The name of the group to select and delete
 * @example
 * deleteGroupFromManagement('Group to Delete');
 */
export function deleteGroupFromManagement(groupName: string): void {
  cy.get('studio-lite-group-manage .group-row').contains(groupName).click();
  cy.get('studio-lite-group-menu').find('mat-icon').contains('delete').click();
  cy.translate(Cypress.expose('locale')).then(json => {
    cy.clickDialogButton(json.delete);
  });
}

/**
 * Opens the users of the workspace, a tab of its own, from the workspace menu
 * @example
 * openWorkspaceUserList();
 */
export function openWorkspaceUserList(): void {
  goToWsMenu();
  cy.get('[data-cy="workspace-edit-unit-user-list"]').click();
  cy.get('[data-cy="workspace-routes-users"]').should('have.attr', 'aria-selected', 'true');
  cy.get('studio-lite-workspace-user-list').should('exist');
}

/**
 * Selects a unit and navigates to its properties tab
 * @param shortname - Unit shortname or key
 * @example
 * openUnitProperties('UNIT_1');
 */
export function openUnitProperties(shortname: string): void {
  selectUnit(shortname);
  clickIndexTabWorkspace('properties');
  cy.get('input[formControlName="key"]').should('be.visible');
}

/**
 * Starts editing the open unit, as the button "Bearbeiten" does: a unit opens for reading, and only the
 * session that holds its lock may change it (#87). Waits until the lock is granted and the unit is shown
 * anew for editing. A unit the session edits already -- opened again after a visit -- is left as it is:
 * the bar offers either button only once it knows the unit's locks. Called right after another unit
 * was edited, it has to wait until the new one is shown: until then, the bar is that of the one before.
 * @example
 * openUnitProperties('UNIT_1');
 * startEditing();
 */
export function startEditing(): void {
  const editButton = '[data-cy="workspace-unit-edit-button"]';
  const endButton = '[data-cy="workspace-unit-end-edit-button"]';
  cy.get(`${editButton}, ${endButton}`).then(button => {
    if (button.is(endButton)) return;
    cy.intercept('POST', '/api/workspaces/*/units/*/lock').as('lockUnit');
    // asked for anew: the bar may be drawn again meanwhile
    cy.get(editButton).click();
    cy.wait('@lockUnit').its('response.statusCode').should('equal', 201);
    cy.get(endButton).should('exist');
  });
}

/**
 * Lets the session of the browser hold the edit lock of a unit, as "Bearbeiten" does (#87). Taken before
 * the unit is opened, the unit opens for editing at once, without being shown anew.
 * @example
 * holdUnitLockAPI(wsId, unitId);
 * cy.visit(`/#/a/${wsId}/${unitId}/properties`);
 */
export function holdUnitLockAPI(wsId: string, unitId: string): void {
  cy.window().then(win => {
    cy.requestWorkspaceAPI('POST', `${wsId}/units/${unitId}/lock`, win.localStorage.getItem('id_token') || '')
      .its('status').should('equal', 201);
  });
}

/**
 * Takes the edit lock of a unit from whoever holds it, as the group admin does in the units table (#2416): reads
 * the lock from the group's list first, since only the lock taken at the time sent is taken.
 * @param groupName - The group of the unit's workspace
 * @param token - A token of the group's admin
 * @example
 * revokeUnitLockAPI(baseGroup, unitId, adminToken);
 */
export function revokeUnitLockAPI(groupName: string, unitId: string, token: string): void {
  const headers = { 'app-version': Cypress.expose('version'), authorization: `bearer ${token}` };
  cy.getWsGroupsAPI(token).then(resp => {
    const group = (resp.body as WorkspaceGroupInListDto[]).find(({ name }) => name === groupName);
    expect(group?.id, `group ${groupName}`).to.be.a('number');
    cy.request({ method: 'GET', url: `/api/workspace-groups/${group?.id}/unit-locks`, headers }).then(locks => {
      const lock = (locks.body as UnitLockDto[]).find(({ unitId: id }) => String(id) === unitId);
      expect(lock?.acquiredAt, `lock of unit ${unitId}`).to.be.a('string');
      cy.request({
        method: 'DELETE',
        url: `/api/workspace-groups/${group?.id}/unit-locks/${unitId}`,
        qs: { acquiredAt: lock?.acquiredAt },
        headers
      }).its('status').should('equal', 200);
    });
  });
}

/**
 * Clicks the unit properties save button and waits for the PATCH API response
 * @example
 * clickUnitPropertiesSaveButton();
 */
export function clickUnitPropertiesSaveButton(): void {
  cy.get('[data-cy="workspace-unit-save-button"]').should('not.be.disabled').click();
  waitForSuccess('@saveProps');
}

/**
 * Navigates to unit properties, registers PATCH intercept, executes modify action, saves,
 * reloads, and runs verification
 * @param ws - Workspace name
 * @param shortname - Unit shortname
 * @param modify - Function performing form edits
 * @param verify - Function performing assertions after reload
 * @example
 * editUnitPropertiesAndVerify(ws1, 'U1', () => cy.get(...).type('New'), () => cy.get(...).should('have.value', 'New'));
 */
export function editUnitPropertiesAndVerify(
  ws: string,
  shortname: string,
  modify: () => void,
  verify: () => void
): void {
  cy.visitWs(ws);
  openUnitProperties(shortname);
  startEditing();
  cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
  modify();
  clickUnitPropertiesSaveButton();
  cy.visitWs(ws);
  openUnitProperties(shortname);
  verify();
}
