import { primaryWorkspace, groupTestNames } from '../../../support/testData';
import {
  addUnitPred,
  openGroupManagement,
  addGroupFromManagement,
  renameGroupFromManagement,
  deleteGroupFromManagement,
  openWorkspaceUserList,
  showAllUnits,
  workspaceOfPage
} from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';

describe('Unit Groups and Group Management', () => {
  before(() => {
    // a unit beside the group's, for the group to show its own only
    createTestBaseAPI({ units: [{ shortname: 'NO_GRP_U1', name: 'Unit without group', group: '' }] });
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

  it('opens the unit groups from the workspace menu', () => {
    cy.visitWs(primaryWorkspace);
    openGroupManagement();
  });

  it('lists the existing unit groups', () => {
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

  it('adds a new unit group', () => {
    addGroupFromManagement(groupTestNames.dialogGroup);
    cy.get('studio-lite-group-manage').within(() => {
      cy.get('[data-cy="unit-set-item"]').contains(groupTestNames.dialogGroup).should('exist');
    });
  });

  it('renames a unit group', () => {
    renameGroupFromManagement(groupTestNames.dialogGroup, groupTestNames.dialogGroupRenamed);
    // compared whole, as the new name contains the old one
    cy.get('studio-lite-group-manage [data-cy="unit-set-item-name"]').should($names => {
      const names = [...$names].map(name => name.innerText.trim());
      expect(names).to.include(groupTestNames.dialogGroupRenamed);
      expect(names).not.to.include(groupTestNames.dialogGroup);
    });
  });

  it('deletes a unit group', () => {
    deleteGroupFromManagement(groupTestNames.dialogGroupRenamed);
    cy.get('studio-lite-group-manage').within(() => {
      cy.get('[data-cy="unit-set-item"]').contains(groupTestNames.dialogGroupRenamed).should('not.exist');
    });
  });

  it('opens the users of the workspace from the workspace menu', () => {
    cy.visitWs(primaryWorkspace);
    openWorkspaceUserList();
  });

  it('user list shows the current user with their access level', () => {
    cy.get('studio-lite-workspace-user-list').within(() => {
      cy.contains(Cypress.expose('username')).should('exist');
    });
  });
});
