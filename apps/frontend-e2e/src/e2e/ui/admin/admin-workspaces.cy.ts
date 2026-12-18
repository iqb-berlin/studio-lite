import { addFirstUser, clickIndexTabAdmin } from '../../../support/helpers';

describe('Admin Workspaces Management', () => {
  const mockWorkspaces = [
    {
      id: 1,
      name: 'Workspace Alpha',
      groupId: 101,
      groupName: 'Group A'
    },
    {
      id: 2,
      name: 'Workspace Beta',
      groupId: 102,
      groupName: 'Group B'
    }
  ];

  before(() => {
    addFirstUser();
  });

  beforeEach(() => {
    cy.intercept({ method: 'GET', pathname: '/api/workspaces' }, mockWorkspaces).as('getAllWorkspaces');
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('workspaces');
    cy.wait('@getAllWorkspaces');
  });

  /** Opens the module panel on the report of the two workspaces, Alpha with two units on a player not installed */
  const openModules = (): void => {
    const report = mockWorkspaces.map(workspace => ({
      groupId: workspace.groupId,
      groupName: workspace.groupName,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      lastChange: null,
      unitCount: workspace.id === 1 ? 2 : 0,
      editors: workspace.id === 1 ? { '': 2 } : {},
      players: workspace.id === 1 ? { 'iqb-player-none@9.9': 2 } : {},
      schemers: workspace.id === 1 ? { '': 2 } : {}
    }));
    cy.intercept('GET', '/api/workspace-groups/report', report).as('report');
    cy.get('[data-cy="admin-workspaces-modules-panel"]').click();
    cy.wait('@report');
  };
  const rows = '[data-cy="admin-workspaces-module-row"]';
  /** each row as its id, name and group id */
  const rowTexts = (found: JQuery<HTMLElement>): string[][] => Cypress._.map(found, row => [
    (row.querySelector('[data-cy="admin-workspaces-module-id"]') as HTMLElement).innerText.trim(),
    (row.querySelector('a') as HTMLElement).innerText.trim(),
    (row.querySelector('[data-cy="admin-workspaces-module-group-id"]') as HTMLElement).innerText.trim()
  ]);

  // The table of the workspaces gave way to the panel of their modules: id, name and group id are in its rows
  it('should list each workspace with its id and its group id under its group, also without units', () => {
    openModules();

    cy.get('[data-cy="admin-workspaces-module-group"]').should(groups => {
      expect(Cypress._.map(groups, group => group.innerText.trim())).to.deep.equal(['Group A', 'Group B']);
    });
    cy.get(rows).should(found => {
      expect(rowTexts(found)).to.deep.equal([['1', 'Workspace Alpha', '101'], ['2', 'Workspace Beta', '102']]);
    });
    cy.contains(rows, 'Workspace Alpha').find('[data-cy="admin-workspaces-module-count"]').should('have.text', '2');
    cy.contains(rows, 'Workspace Beta').find('[data-cy="admin-workspaces-module-count"]').should('not.exist');
  });

  it('should filter the workspaces of the panel by name', () => {
    openModules();
    cy.get('[data-cy="search-filter-input"]').type('Alpha');

    cy.get(rows).should(found => {
      expect(rowTexts(found)).to.deep.equal([['1', 'Workspace Alpha', '101']]);
    });
    cy.get('[data-cy="admin-workspaces-module-group"]').should('have.length', 1);
  });

  // The browser builds the file from the figures the API sends, loading exceljs only now (#2181).
  it('should save the report as an Excel file', () => {
    cy.intercept('GET', '/api/workspace-groups/report').as('report');
    cy.get('[data-cy="admin-workspaces-menu-download"]').click();
    cy.wait('@report').its('response.statusCode').should('equal', 200);
    cy.translate(Cypress.expose('locale')).then(json => {
      const day = new Date().toLocaleDateString('sv-SE'); // yyyy-MM-dd, the date in the file name
      const file = `${Cypress.config('downloadsFolder')}/${day} ${json['wsg-admin']['report-workspaces']}.xlsx`;
      // An xlsx file is a zip archive
      cy.readFile(file, 'binary').should(content => expect(content.slice(0, 2)).to.equal('PK'));
    });
  });

  it('should show info count', () => {
    cy.translate(Cypress.expose('locale')).then(json => {
      const expectedText = json.admin['issue-count-info']
        .replace('{{count}}', '2')
        .replace('{{issue}}', json.admin.workspaces);
      cy.get('.info').should('contain', expectedText);
    });
  });
});
