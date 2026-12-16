import { AccessLevel } from '@studio-lite/shared-code';
import {
  baseGroup,
  standardUser,
  groupAdminUser,
  primaryWorkspace,
  secondaryWorkspace
} from '../../../support/testData';
import {
  login,
  logout,
  clickIndexTabWsgAdmin,
  submitUnits,
  returnSubmittedUnits
} from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import {
  addState,
  configureDropBox,
  deleteState,
  grantRemovePrivilegeAtUser,
  grantRemovePrivilegeAtWs
} from '../../../support/helpers/group-admin';

describe('Workspace Group Administration', () => {
  before(() => {
    createGroupAdminBaseAPI({
      users: [
        { user: standardUser, access: AccessLevel.Commenter },
        { user: groupAdminUser, access: AccessLevel.Super, groupAdmin: true }
      ],
      firstUserAccess: AccessLevel.Super,
      zip: 'test_studio_units_download.zip'
    });
  });

  it('displays all admin tabs (users, workspaces, units, settings)', () => {
    cy.findAdminGroupSettings(baseGroup).click();
    cy.get('[data-cy="wsg-admin-routes-users"]').should('exist');
    cy.get('[data-cy="wsg-admin-routes-workspaces"]').should('exist');
    cy.get('[data-cy="wsg-admin-routes-units"]').should('exist');
    cy.get('[data-cy="wsg-admin-routes-settings"]').should('exist');
  });

  // "Move" without a group chosen closed the dialog, and nothing was moved (#2533)
  it('enables moving a workspace only once a target group is chosen', () => {
    const targetGroup = 'Zielgruppe';
    cy.window().then(win => {
      cy.createGroupAPI({ id: '', name: targetGroup }, win.localStorage.getItem('id_token') || '')
        .its('status').should('equal', 201);
    });
    clickIndexTabWsgAdmin('workspaces');
    cy.contains('mat-cell.mat-column-name', primaryWorkspace).click();
    cy.get('[data-cy="wsg-admin-workspace-menu-move"]').click();
    cy.get('[data-cy="move-workspace-confirm"]').should('be.disabled');
    cy.get('mat-dialog-container mat-select').click();
    cy.contains('mat-option', targetGroup).click();
    cy.get('[data-cy="move-workspace-confirm"]').should('be.enabled');
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.clickDialogButton(json.cancel);
    });
    cy.get('mat-dialog-container').should('not.exist');
  });

  it('hides group admin settings for normal users', () => {
    logout();
    login(standardUser.username, standardUser.password);
    cy.findAdminGroupSettings(baseGroup).should('not.exist');
  });

  it('checks that workspace primaryWorkspace is read-only for user', () => {
    cy.contains(primaryWorkspace).click();
    // the same place says "Nur lesen" to whoever may write but is not editing (#87)
    cy.get('[data-cy="units-area-no-access-level"]').should('contain.text', 'Schreibgeschützt');
    cy.get('studio-lite-add-unit-button>button')
      .should('have.attr', 'disabled');
  });

  it('displays group settings button for group admins', () => {
    logout();
    login(groupAdminUser.username, groupAdminUser.password);
    cy.findAdminGroupSettings(baseGroup).should('exist');
  });

  it('configures secondaryWorkspace as a drop-box for primaryWorkspace', () => {
    cy.findAdminGroupSettings(baseGroup).click();
    configureDropBox(primaryWorkspace, secondaryWorkspace);
  });

  it('submits a unit from primaryWorkspace to its drop-box secondaryWorkspace', () => {
    cy.visitWs(primaryWorkspace);
    submitUnits(['M6_AK0011']);
    // Verify successful submission
    cy.get('mat-row')
      .contains('M6_AK0011', { timeout: 10000 })
      .should('not.exist');

    // Verify it arrived in secondaryWorkspace
    cy.visitWs(secondaryWorkspace);
    cy.get('mat-row').contains('M6_AK0011').should('exist');
  });

  it('returns a unit from the drop-box secondaryWorkspace back to primaryWorkspace', () => {
    cy.visitWs(secondaryWorkspace);
    returnSubmittedUnits(['M6_AK0011']);
    // Verify successful return (removed from drop-box)
    cy.contains('mat-row', 'M6_AK0011').should('not.exist');

    // Verify it is back in primaryWorkspace
    cy.visitWs(primaryWorkspace);
    cy.get('mat-row').contains('M6_AK0011').should('exist');
  });

  it('allows group admin to manage workspace privileges', () => {
    cy.findAdminGroupSettings(baseGroup).click();
    cy.get('[data-cy="wsg-admin-routes-workspaces"]').click();
    grantRemovePrivilegeAtWs(
      [standardUser.username],
      primaryWorkspace,
      [AccessLevel.Super]
    );
  });

  it('allows group admin to manage user privileges from users tab', () => {
    cy.findAdminGroupSettings(baseGroup).click();
    cy.get('[data-cy="wsg-admin-routes-users"]').click();
    grantRemovePrivilegeAtUser(standardUser.username,
      [primaryWorkspace, secondaryWorkspace],
      [AccessLevel.Commenter, AccessLevel.Developer]);
  });

  it('displays the units table and filters by name', () => {
    cy.findAdminGroupSettings(baseGroup).click();
    clickIndexTabWsgAdmin('units');
    cy.get('table').should('be.visible');
    cy.get('studio-lite-search-filter').should('exist');
  });

  it('displays the unit items table and filters by name', () => {
    clickIndexTabWsgAdmin('unit-items');
    cy.get('table').should('be.visible');
    cy.get('studio-lite-search-filter').should('exist');
  });

  it('displays the roles matrix dialog from the users tab', () => {
    clickIndexTabWsgAdmin('users');
    // Select a user first to show the right panel and roles header
    cy.get('mat-row').contains(standardUser.username).click();
    cy.get('studio-lite-roles-header').should('be.visible');
    cy.get('studio-lite-roles-header').find('button.help').click();
    cy.get('mat-dialog-container').should('be.visible');

    cy.get('mat-dialog-container').find('studio-lite-roles-matrix').should('exist');
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-container').find('button').contains(json.dialogs.close).click();
    });
  });

  it('displays the settings tab', () => {
    clickIndexTabWsgAdmin('settings');
    cy.get('studio-lite-unit-rich-note-tags-config').should('exist');
  });

  it('adds and deletes a state', () => {
    clickIndexTabWsgAdmin('settings');
    addState('Test Delete State');
    deleteState('Test Delete State');
  });

  it('enables workspace editing for group admins', () => {
    cy.visitWs(primaryWorkspace);
    // the workspace opens without a unit, which the bar says, not that one is only read; nor does it say that
    // the user may not write (#2485)
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('[data-cy="units-area-no-unit"]').should('have.text', json.workspace['no-unit-open']);
    });
    cy.get('[data-cy="units-area-no-access-level"]').should('not.exist');
    cy.get('studio-lite-add-unit-button>button')
      .should('not.have.attr', 'disabled');
  });
});
