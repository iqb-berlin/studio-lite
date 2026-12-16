import { AccessLevel } from '@studio-lite/shared-code';
import {
  standardUser,
  resource,
  adminGroup,
  adminMathWorkspace
} from '../../../support/testData';
import {
  addFirstUser,
  addResourcePackage,
  clickIndexTabAdmin,
  createGroup,
  createNewUser,
  deleteGroup,
  deleteResource,
  deleteUser
} from '../../../support/helpers';
import {
  createWs,
  grantRemovePrivilegeAtWs
} from '../../../support/helpers/group-admin';

describe('UI Administration Management', () => {
  const group1 = adminGroup;
  const ws1 = adminMathWorkspace;
  before(() => {
    addFirstUser();
  });

  it('displays admin settings button for admin users', () => {
    cy.findAdminSettings().should('exist');
  });

  it('creates a new user', () => {
    createNewUser(standardUser);
  });

  it('deletes a user', () => {
    deleteUser(standardUser.username);
  });

  it('creates a workspace group', () => {
    createGroup(group1);
  });

  it('creates a workspace within a group', () => {
    createWs(ws1, group1);
    grantRemovePrivilegeAtWs([Cypress.expose('username')], 'Mathematik I', [AccessLevel.Commenter]);
  });

  it('uploads a resource package',
    { defaultCommandTimeout: 200000 },
    () => {
      addResourcePackage(resource);
    });

  it('deletes a resource package', () => {
    deleteResource();
  });

  // The question named the group only, not the workspaces and units deleted with it (#2532)
  it('names the workspaces and units deleted with a workspace group', () => {
    const group = 'Gruppe zum Löschen';
    cy.window().then(win => {
      const token = win.localStorage.getItem('id_token') || '';
      cy.createGroupAPI({ id: '', name: group }, token).then(created => {
        expect(created.status, group).to.equal(201);
        cy.createWsAPI(String(created.body), { id: '', name: 'Bereich zum Löschen' }, token).then(ws => {
          expect(ws.status, 'workspace').to.equal(201);
          // Creating a unit takes write access to the workspace, which an admin is not given by being one.
          cy.getUserIdAPI(token).then(authData => {
            const developer = { id: String(authData.body.userId), access: AccessLevel.Developer };
            cy.setUsersOfWsAPI(String(ws.body), [developer], token).its('status').should('equal', 200);
          });
          cy.createUnitAPI(String(ws.body), { shortname: 'DEL_1', name: 'Aufgabe zum Löschen', group: '' }, token)
            .its('status').should('equal', 201);
        });
      });
    });
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('workspace-groups');
    cy.contains('mat-row', group)
      .find('[data-cy="admin-workspace-groups-delete-group"]')
      .click();
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-dialog-content')
        .should('contain.text', json.admin['delete-group-one-workspace-one-unit'])
        .and('contain.text', json.admin['delete-group-irreversible']);
      cy.clickDialogButton(json.workspace.cancel);
    });
    cy.get('mat-dialog-container').should('not.exist');
  });

  it('deletes a workspace group', () => {
    deleteGroup(group1);
  });
});
