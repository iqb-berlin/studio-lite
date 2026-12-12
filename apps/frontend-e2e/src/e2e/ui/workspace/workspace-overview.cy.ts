import { baseGroup, primaryWorkspace, UnitData } from '../../../support/testData';
import { clickIndexTabWorkspace, selectUnit, startEditing } from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';

const firstUnit: UnitData = { shortname: 'OVERVIEW1', name: 'Erste', group: '' };
const secondUnit: UnitData = { shortname: 'OVERVIEW2', name: 'Zweite', group: '' };

/**
 * The workspace's own tabs, reached by the row above the unit list. The workspace opens on its overview, and
 * leaving a unit for it is leaving the unit: unsaved changes are asked about, and the tabs of the unit rest
 * until the next one is opened.
 */
describe('Workspace overview', () => {
  let base: TestBase;
  const overviewRow = '[data-cy="workspace-overview-row"]';

  before(() => {
    createTestBaseAPI({ units: [firstUnit, secondUnit] }).then(created => {
      base = created;
    });
  });

  after(() => {
    // the settings outlast the reset before each spec: the next one starts with the default size levels (#2229)
    cy.patchSettingUnitValidationAPI(
      { sizeLevels: { mediumFromKb: 200, largeFromKb: 1024, veryLargeFromKb: 5120 } },
      base.token
    ).its('status').should('equal', 200);
    // the modules a test installs
    deleteTestBaseAPI();
  });

  it('opens the workspace on its overview', () => {
    cy.visitWs(primaryWorkspace);

    cy.url().should('match', new RegExp(`/a/${base.wsId}/overview$`));
    cy.get(overviewRow).should('have.class', 'selected');
    cy.get('[data-cy="workspace-routes-overview"]').should('have.attr', 'aria-selected', 'true');
    cy.get('[data-cy="workspace-routes-properties"]').should('not.exist');
    cy.get('[data-cy="workspace-overview-workspace-group"]').invoke('text').invoke('trim').should('equal', baseGroup);
    cy.get('[data-cy="workspace-overview-units"]').invoke('text').invoke('trim').should('equal', '2');
  });

  it('asks about unsaved changes when a unit is left for the overview', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(firstUnit.shortname);
    clickIndexTabWorkspace('properties');
    startEditing();
    cy.get('input[formControlName="name"]').clear().type('Geändert');

    cy.get(overviewRow).click();

    cy.get('mat-dialog-container').should('be.visible');
    cy.url().should('include', `/a/${base.wsId}/${base.unitIds[0]}/`);
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.contains('mat-dialog-container button', json.workspace['reject-changes-label']).click();
    });
    cy.url().should('match', new RegExp(`/a/${base.wsId}/overview$`));
    cy.get(overviewRow).should('have.class', 'selected');
    cy.get('[data-cy="workspace-routes-properties"]').should('not.exist');
    // left, the unit is no longer edited by this session
    cy.get('[data-cy="workspace-unit-end-edit-button"]').should('not.exist');
  });

  it('opens the next unit with the tab open before, and the one pinned beside it', () => {
    // Opening the second pane resizes both at once, which Chrome reports as an error.
    cy.on('uncaught:exception', err => !err.message.includes('ResizeObserver loop'));
    cy.visitWs(primaryWorkspace);
    selectUnit(firstUnit.shortname);
    clickIndexTabWorkspace('comments');
    cy.get('[data-cy="workspace-routes-metadata"] [mat-icon-button]').click();
    cy.url().should('include', `/a/${base.wsId}/${base.unitIds[0]}/(comments//secondary:metadata)`);

    cy.get(overviewRow).click();
    cy.url().should('match', new RegExp(`/a/${base.wsId}/overview$`));
    cy.get('studio-lite-unit-data-area').should('have.length', 1);

    selectUnit(secondUnit.shortname);
    cy.url().should('include', `/a/${base.wsId}/${base.unitIds[1]}/(comments//secondary:metadata)`);
    cy.get('[data-cy="workspace-routes-comments"]').should('have.attr', 'aria-selected', 'true');
    cy.get('studio-lite-unit-data-area').should('have.length', 2);
  });

  it('shows how the units are spread over the states of the workspace group', () => {
    cy.updateGroupSettingsAPI(base.groupId, {
      states: [{ id: 1, label: 'Initial', color: '#a51d2d' }, { id: 2, label: 'Finale', color: '#edb211' }]
    }, base.token).its('status').should('equal', 200);
    cy.updateUnitStateAPI(base.wsId, base.unitIds[0], '1', base.token).its('status').should('equal', 200);

    cy.visitWs(primaryWorkspace);

    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('[data-cy="workspace-overview-state"]').should(entries => {
        expect(Cypress._.map(entries.find('.state-label'), 'innerText'))
          .to.deep.equal(['Initial', json['workspace-overview']['no-state']]);
        expect(Cypress._.map(entries.find('.state-count'), 'innerText')).to.deep.equal(['1', '1']);
      });
    });
  });

  it('shows which units use an older version of a module than one installed, or one not installed', () => {
    const older: UnitData = {
      shortname: 'OVERVIEW3', name: 'Ältere', group: 'Block', player: 'verona-test-player@2.0'
    };
    const missing: UnitData = {
      shortname: 'OVERVIEW4', name: 'Fehlende', group: 'Block', player: 'verona-test-player@1.5'
    };
    let missingId = '';
    cy.addModuleAPI('verona-test-player-2.0.0.html', base.token).its('status').should('equal', 201);
    cy.addModuleAPI('verona-test-player-2.1.0.html', base.token).its('status').should('equal', 201);
    cy.createUnitAPI(base.wsId, older, base.token).its('status').should('equal', 201);
    cy.createUnitAPI(base.wsId, missing, base.token).then(resp => {
      expect(resp.status, missing.shortname).to.equal(201);
      missingId = String(resp.body);
    });

    cy.visitWs(primaryWorkspace);

    cy.translate(Cypress.expose('locale')).then(json => {
      const status = json['workspace-overview']['module-status'];
      cy.get('[data-cy="workspace-overview-module-status"]').should(found => {
        expect(Cypress._.map(found, element => element.innerText.trim())).to.deep.equal([status.missing, status.older]);
      });
    });
    cy.get('[data-cy="workspace-overview-modules"]').contains('tr', 'Block')
      .find('[data-cy="workspace-overview-unit-count"]').first()
      .click();
    cy.get('[data-cy="workspace-overview-modules"] [data-cy="workspace-overview-unit-list"] a')
      .should('have.text', missing.shortname)
      .click();
    cy.then(() => {
      cy.url().should('include', `/a/${base.wsId}/${missingId}/properties`);
    });
  });

  // where the levels begin, an administrator sets in the settings (#2229)
  it('shows how large the units are, by the levels set in the settings', () => {
    const sized: UnitData = { shortname: 'OVERVIEW5', name: 'Mit Inhalt', group: 'Medien' };
    let sizedId = '';
    let size = 0;
    cy.patchSettingUnitValidationAPI(
      { sizeLevels: { mediumFromKb: 1, largeFromKb: 1024, veryLargeFromKb: 5120 } },
      base.token
    ).its('status').should('equal', 200);
    cy.createUnitAPI(base.wsId, sized, base.token).then(resp => {
      expect(resp.status, sized.shortname).to.equal(201);
      sizedId = String(resp.body);
      cy.updateUnitDefinitionAPI(sizedId, base.wsId, base.token).its('status').should('equal', 200);
      cy.getUnitDefinitionSummaryAPI(sizedId, base.wsId, base.token).then(summary => {
        size = summary.body.size;
        expect(size).to.be.within(1024, 200 * 1024);
      });
    });

    cy.visitWs(primaryWorkspace);

    cy.translate(Cypress.expose('locale')).then(json => {
      const texts = json['workspace-overview'];
      cy.get('[data-cy="workspace-overview-sizes"] [data-cy="workspace-overview-size-level"]').should(found => {
        expect(Cypress._.map(found, element => element.innerText.trim())).to.deep.equal([
          texts['size-level'].small, texts['size-level'].medium, texts['size-level'].large,
          texts['size-level']['very-large'], texts['no-definition']
        ]);
      });
    });
    // more than 1 KB: medium, the second column
    cy.get('[data-cy="workspace-overview-sizes"]').contains('tr', 'Medien')
      .find('td')
      .eq(1)
      .find('[data-cy="workspace-overview-unit-count"]')
      .click();
    cy.then(() => cy.get('[data-cy="workspace-overview-sizes"] [data-cy="workspace-overview-unit-list"]')
      .invoke('text')
      .invoke('replace', /\s+/g, ' ')
      .invoke('trim')
      .should('equal', `${sized.shortname} · ${(size / 1024).toFixed(1)} KB`));
    cy.get('[data-cy="workspace-overview-sizes"] [data-cy="workspace-overview-unit-list"] a').click();
    cy.then(() => {
      cy.url().should('include', `/a/${base.wsId}/${sizedId}/properties`);
    });
  });
});
