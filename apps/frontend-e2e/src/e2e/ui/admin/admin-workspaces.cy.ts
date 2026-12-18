import { addFirstUser, clickIndexTabAdmin } from '../../../support/helpers';

describe('Admin Workspaces Management', () => {
  const mockWorkspaces = [
    {
      id: 1,
      name: 'Workspace Alpha',
      groupId: 101,
      groupName: 'Group A',
      // as the settings dialog saved them: not in the order of the dialog
      hiddenRoutes: ['schemer', 'editor']
    },
    {
      id: 2,
      name: 'Workspace Beta',
      groupId: 102,
      groupName: 'Group B',
      hiddenRoutes: []
    }
  ];

  /** A workspace of the report, with two units on a player not installed where it has units */
  const reported = (
    workspace: { id: number, name: string, groupId: number, groupName: string, hiddenRoutes?: string[] },
    units: number
  ) => ({
    groupId: workspace.groupId,
    groupName: workspace.groupName,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    lastChange: null,
    unitCount: units,
    hiddenRoutes: workspace.hiddenRoutes ?? [],
    editors: units ? { '': units } : {},
    players: units ? { 'iqb-player-none@9.9': units } : {},
    schemers: units ? { '': units } : {}
  });

  /** Opens the tab on the report given: Alpha with two units, Beta without, unless another is given */
  const visitWorkspaces = (
    report = mockWorkspaces.map(workspace => reported(workspace, workspace.id === 1 ? 2 : 0))
  ): void => {
    cy.intercept('GET', '/api/workspace-groups/report', report).as('report');
    cy.visit('/');
    cy.findAdminSettings().click();
    clickIndexTabAdmin('workspaces');
    cy.wait('@report');
  };

  before(() => {
    addFirstUser();
  });

  const rows = '[data-cy="admin-workspaces-module-row"]';
  /** each row as its id, name and group id */
  const rowTexts = (found: JQuery<HTMLElement>): string[][] => Cypress._.map(found, row => [
    (row.querySelector('[data-cy="admin-workspaces-module-id"]') as HTMLElement).innerText.trim(),
    (row.querySelector('[data-cy="admin-workspaces-module-name"]') as HTMLElement).innerText.trim(),
    (row.querySelector('[data-cy="admin-workspaces-module-group-id"]') as HTMLElement).innerText.trim()
  ]);

  // The table of the workspaces gave way to the table of their modules: id, name and group id are in its rows
  it('should list each workspace with its id and its group id, also without units', () => {
    visitWorkspaces();

    cy.get(rows).should(found => {
      expect(rowTexts(found)).to.deep.equal([['1', 'Workspace Alpha', '101'], ['2', 'Workspace Beta', '102']]);
    });
    cy.contains(rows, 'Workspace Alpha').find('[data-cy="admin-workspaces-module-count"]').should('have.text', '2');
    cy.contains(rows, 'Workspace Beta').find('[data-cy="admin-workspaces-module-count"]').should('not.exist');
  });

  // The hidden routes by name, in the order of the settings dialog (#2251)
  it('should name the routes each workspace hides', () => {
    visitWorkspaces();
    const normalized = (text: string): string => text.replace(/\s+/g, ' ').trim();

    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('[data-cy="admin-workspaces-module-hidden-routes"]').should(cells => {
        expect(Cypress._.map(cells, cell => normalized(cell.innerText))).to.deep.equal([
          `${json.workspace.routes.editor}, ${json.workspace.routes.schemer}`,
          '–'
        ]);
      });
    });
  });

  it('should filter the workspaces by name', () => {
    visitWorkspaces();
    cy.get('[data-cy="search-filter-input"]').type('Alpha');

    cy.get(rows).should(found => {
      expect(rowTexts(found)).to.deep.equal([['1', 'Workspace Alpha', '101']]);
    });
  });

  it('should sort the workspaces by the head clicked', () => {
    const groupA = { groupId: 101, groupName: 'Group A' };
    visitWorkspaces([
      reported({ id: 1, name: 'Workspace Alpha', ...groupA }, 2),
      reported({ id: 3, name: 'Workspace Gamma', ...groupA }, 0),
      reported({
        id: 2, name: 'Workspace Beta', groupId: 102, groupName: 'Group B'
      }, 0)
    ]);
    cy.get(rows).should(found => {
      expect(rowTexts(found).map(([id]) => id)).to.deep.equal(['1', '3', '2']);
    });

    // twice: descending, over all groups
    cy.get('th.mat-column-name').click();
    cy.get('th.mat-column-name').click();

    cy.get(rows).should(found => {
      expect(rowTexts(found).map(([id]) => id)).to.deep.equal(['3', '2', '1']);
    });
  });

  it('should page the workspaces', () => {
    visitWorkspaces(Array.from({ length: 12 }, (_, index) => reported({
      id: index + 1, name: `Workspace ${String(index + 1).padStart(2, '0')}`, groupId: 101, groupName: 'Group A'
    }, 1)));
    cy.get(rows).should('have.length', 10);

    cy.get('[data-cy="admin-workspaces-paginator"] .mat-mdc-paginator-navigation-next').click();

    cy.get(rows).should(found => {
      expect(rowTexts(found).map(([id]) => id)).to.deep.equal(['11', '12']);
    });
  });

  // The browser builds the file from the figures the API sends, loading exceljs only now (#2181).
  it('should save the report as an Excel file', () => {
    visitWorkspaces();
    cy.intercept('GET', '/api/workspace-groups/report').as('download');
    cy.get('[data-cy="admin-workspaces-menu-download"]').click();
    cy.wait('@download').its('response.statusCode').should('equal', 200);
    cy.translate(Cypress.expose('locale')).then(json => {
      const day = new Date().toLocaleDateString('sv-SE'); // yyyy-MM-dd, the date in the file name
      const file = `${Cypress.config('downloadsFolder')}/${day} ${json['wsg-admin']['report-workspaces']}.xlsx`;
      // An xlsx file is a zip archive
      cy.readFile(file, 'binary').should(content => expect(content.slice(0, 2)).to.equal('PK'));
    });
  });

  it('should show info count', () => {
    visitWorkspaces();
    cy.translate(Cypress.expose('locale')).then(json => {
      const expectedText = json.admin['issue-count-info']
        .replace('{{count}}', '2')
        .replace('{{issue}}', json.admin.workspaces);
      cy.get('.info').should('contain', expectedText);
    });
  });
});
