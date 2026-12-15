import { AccessLevel } from '@studio-lite/shared-code';
import {
  primaryWorkspace, groupTestNames, standardUser, UnitData
} from '../../../support/testData';
import {
  addUnitPred,
  openGroupManagementDialog,
  addGroupFromManagement,
  renameGroupFromManagement,
  deleteGroupFromManagement,
  closeGroupManagementDialog,
  openWorkspaceUserListDialog,
  closeWorkspaceUserListDialog,
  showAllUnits,
  workspaceOfPage,
  openUnitProperties,
  startEditing,
  clickUnitPropertiesSaveButton,
  login,
  logout
} from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

describe('Unit Groups and Group Management', () => {
  let base: TestBase;

  before(() => {
    // a unit beside the group's, for the group to show its own only
    createTestBaseAPI({ units: [{ shortname: 'NO_GRP_U1', name: 'Unit without group', group: '' }] })
      .then(created => {
        base = created;
      });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('creates a new unit group via the add-unit dialog', () => {
    cy.visitWs(primaryWorkspace);
    // The group is new: the workspace knows it after the unit is created, not before. Asked of the API,
    // not read from the page; the dialog is filled by addUnitPred, which picks or creates the group (#1863)
    workspaceOfPage().then(({ wsId, token }) => {
      cy.getGroupsOfWsAPI(wsId, token).then(groups => {
        expect(groups.status, 'status of the groups before').to.equal(200);
        expect(groups.body).not.to.include(groupTestNames.newGroup);
      });
      addUnitPred({ shortname: 'GRP_U1', name: 'Group Test Unit 1', group: groupTestNames.newGroup });
      cy.getGroupsOfWsAPI(wsId, token).then(groups => {
        expect(groups.status, 'status of the groups after').to.equal(200);
        expect(groups.body).to.include(groupTestNames.newGroup);
      });
      cy.getUnitsByWsAPI(wsId, token).then(response => {
        expect(response.status, 'status of the unit list').to.equal(200);
        const units: { key: string; groupName?: string }[] = response.body;
        expect(units.find(unit => unit.key === 'GRP_U1')?.groupName).to.equal(groupTestNames.newGroup);
      });
    });
  });

  it('groups are visible in the unit list sidebar', () => {
    cy.visitWs(primaryWorkspace);
    cy.get('studio-lite-unit-groups').should('exist');
    cy.get('studio-lite-unit-group').should('have.length.greaterThan', 0);
  });

  it('opens the group management dialog from the workspace menu', () => {
    cy.visitWs(primaryWorkspace);
    openGroupManagementDialog();
  });

  it('group management dialog lists existing groups', () => {
    cy.get('studio-lite-group-manage').within(() => {
      cy.get('[data-cy="unit-set-item"]').should('have.length.greaterThan', 0);
    });
  });

  // A group of a hundred units showed all of the workspace's beside its own
  it('shows the units of the group chosen only, and all of them once switched', () => {
    cy.contains('studio-lite-group-manage [data-cy="unit-set-item"]', groupTestNames.newGroup).click();
    cy.get('[data-cy="workspace-select-unit-list-checkbox-GRP_U1"]').should('exist');
    cy.get('[data-cy="workspace-select-unit-list-checkbox-NO_GRP_U1"]').should('not.exist');

    showAllUnits();

    cy.get('[data-cy="workspace-select-unit-list-checkbox-NO_GRP_U1"]').should('exist');
  });

  it('adds a new unit group from the group management dialog', () => {
    addGroupFromManagement(groupTestNames.dialogGroup);
    cy.get('studio-lite-group-manage').within(() => {
      cy.get('[data-cy="unit-set-item"]').contains(groupTestNames.dialogGroup).should('exist');
    });
  });

  it('renames a unit group from the group management dialog', () => {
    renameGroupFromManagement(groupTestNames.dialogGroup, groupTestNames.dialogGroupRenamed);
    // compared whole, as the new name contains the old one
    cy.get('studio-lite-group-manage [data-cy="unit-set-item-name"]').should($names => {
      const names = [...$names].map(name => name.innerText.trim());
      expect(names).to.include(groupTestNames.dialogGroupRenamed);
      expect(names).not.to.include(groupTestNames.dialogGroup);
    });
  });

  it('deletes a unit group from the group management dialog', () => {
    deleteGroupFromManagement(groupTestNames.dialogGroupRenamed);
    cy.get('studio-lite-group-manage').within(() => {
      cy.get('[data-cy="unit-set-item"]').contains(groupTestNames.dialogGroupRenamed).should('not.exist');
    });
  });

  // Enter in the name field saved nothing: only the button did (#2536). A name of one character was refused
  // with "could not save" (#2534).
  it('saves a new unit group of one character with Enter', () => {
    cy.get('[data-cy="workspace-group-add"]').click();
    cy.get('mat-dialog-container input[formControlName="text"]').type(`${groupTestNames.enterGroup}{enter}`);
    cy.get('studio-lite-input-text').should('not.exist');
    // compared whole, so that no other name containing it counts
    cy.get('studio-lite-group-manage [data-cy="unit-set-item-name"]').should($names => {
      expect([...$names].map(name => name.innerText.trim())).to.include(groupTestNames.enterGroup);
    });
  });

  it('closes the group management dialog', () => {
    closeGroupManagementDialog();
  });

  it('opens the user list dialog from the workspace menu', () => {
    cy.visitWs(primaryWorkspace);
    openWorkspaceUserListDialog();
  });

  it('user list shows the current user with their access level', () => {
    cy.get('studio-lite-workspace-user-list').within(() => {
      cy.contains(Cypress.expose('username')).should('exist');
    });
  });

  it('closes the user list dialog', () => {
    closeWorkspaceUserListDialog();
  });

  // Esc, a click beside the dialog, another group and the browser's back dropped the units ticked for a group
  // without a word (#2501)
  it('asks before the units ticked for a group and not saved are dropped', () => {
    const tickedUnit = '[data-cy="workspace-select-unit-list-checkbox-ASK_B"] input';
    const groupItem = '[data-cy="group-manage"] [data-cy="unit-set-item"]';
    const keepChanges = (): void => {
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('mat-dialog-container', json.workspace['reject-group-continue'])
          .should('be.visible')
          .within(() => {
            cy.contains('button', json.workspace.cancel).click();
          });
        // until it is gone, the next question would be found in the one still closing
        cy.contains('mat-dialog-container', json.workspace['reject-group-continue']).should('not.exist');
      });
      cy.get('studio-lite-group-manage').should('exist');
      cy.contains(groupItem, 'Ask A').should('have.attr', 'aria-current', 'true');
      cy.get(tickedUnit).should('be.checked');
    };

    cy.visitWs(primaryWorkspace);
    workspaceOfPage().then(({ wsId, token }) => {
      cy.createUnitAPI(wsId, { shortname: 'ASK_A', name: 'Ask A', group: 'Ask A' }, token)
        .its('status').should('equal', 201);
      cy.createUnitAPI(wsId, { shortname: 'ASK_B', name: 'Ask B', group: 'Ask B' }, token)
        .its('status').should('equal', 201);
    });
    openGroupManagementDialog();
    cy.contains(groupItem, 'Ask A').click();
    showAllUnits();
    cy.get(tickedUnit).should('not.be.checked').check({ force: true });

    cy.get('body').type('{esc}');
    keepChanges();
    // the question's own backdrop may still be fading out
    cy.get('.cdk-overlay-backdrop').should('have.length', 1).click({ force: true });
    keepChanges();
    cy.contains(groupItem, 'Ask B').click();
    keepChanges();
    cy.go('back');
    keepChanges();
    cy.location('hash').should('match', /^#\/a\/\d+\/overview$/);

    cy.get('body').type('{esc}');
    cy.translate(Cypress.expose('locale')).then(json => {
      // the question's button: the group dialog's own one to discard is labelled alike
      cy.contains('mat-dialog-container', json.workspace['reject-group-continue'])
        .should('be.visible')
        .within(() => {
          cy.contains('button', json.workspace.reject).click();
        });
    });
    cy.get('studio-lite-group-manage').should('not.exist');
  });

  // Last, as the browser logs in as the standard user. Making a group was offered to whoever may change a unit:
  // a developer made one when creating a unit, and an admin of the workspace who is no group admin got a 403
  // from the plus in the properties. Only who manages the groups makes one (#2566).
  describe('who may make a unit group (#2566)', () => {
    const unit: UnitData = { shortname: 'GRP_2566', name: 'Gruppenrecht', group: '' };
    const adminsGroup = 'Gruppe der Admin';

    before(() => {
      cy.createUnitAPI(base.wsId, unit, base.token).its('status').should('equal', 201);
      logout();
      login(standardUser.username, standardUser.password);
    });

    it('offers a developer no new group, neither in the properties nor in the new unit dialog', () => {
      cy.visitWs(primaryWorkspace);
      openUnitProperties(unit.shortname);
      startEditing();
      cy.get('mat-select[formControlName="group"]').should('be.visible');
      cy.get('studio-lite-new-group-button').should('exist').find('button').should('not.exist');

      // a developer is offered the empty unit alone, without a menu
      cy.get('studio-lite-add-unit-button > button').click();
      cy.get('[data-cy="workspace-new-unit-unit-key"]').should('be.visible');
      cy.get('[data-cy="workspace-new-unit-add-new-group"]').should('not.exist');
      cy.get('[data-cy="workspace-new-unit-new-group"]').should('not.exist');
      cy.get('body').type('{esc}');
      cy.get('mat-dialog-container').should('not.exist');
    });

    it('lets an admin of the workspace who is neither administrator nor group admin make a group', () => {
      cy.getUsersAPI(base.token).then(users => {
        expect(users.status, 'users').to.equal(200);
        const user = (users.body as { id: number, name: string }[]).find(({ name }) => name === standardUser.username);
        expect(user, standardUser.username).not.to.equal(undefined);
        cy.setUsersOfWsAPI(base.wsId, [
          { id: base.userId, access: AccessLevel.Super },
          { id: String(user?.id), access: AccessLevel.Super }
        ], base.token).its('status').should('equal', 200);
      });

      cy.visitWs(primaryWorkspace);
      openUnitProperties(unit.shortname);
      startEditing();
      cy.intercept('PATCH', '/api/workspaces/*/units/*/properties').as('saveProps');
      cy.get('studio-lite-new-group-button button[mat-icon-button]').click();
      cy.get('mat-dialog-content input[formControlName="text"]').type(adminsGroup);
      cy.get('mat-dialog-actions button[type="submit"]').click();
      cy.get('mat-select[formControlName="group"]').should('contain.text', adminsGroup);
      // the group is the workspace's before the unit is saved with it
      cy.getGroupsOfWsAPI(base.wsId, base.token).then(groups => {
        expect(groups.status, 'groups of the workspace').to.equal(200);
        expect(groups.body).to.include(adminsGroup);
      });
      clickUnitPropertiesSaveButton();

      cy.visitWs(primaryWorkspace);
      openUnitProperties(unit.shortname);
      cy.get('mat-select[formControlName="group"]').should('contain.text', adminsGroup);
    });
  });
});
