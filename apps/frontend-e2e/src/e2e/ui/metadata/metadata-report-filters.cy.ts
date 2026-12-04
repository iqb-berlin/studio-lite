import { primaryWorkspace, UnitData } from '../../../support/testData';
import {
  FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu, selectListUnits
} from '../../../support/helpers';
import { createTestBaseAPI } from '../../../support/helpers/test-base';

// The metadata report narrows the selected units by filters on its columns: several terms of one
// column with OR, the columns with AND, each filter a chip that can be removed (#677).
describe('Column filters of the metadata report', () => {
  const units: UnitData[] = [
    { shortname: 'MDF1', name: 'Leistung', group: '' },
    { shortname: 'MDF2', name: 'Umfrage', group: '' },
    { shortname: 'MDF3', name: 'Ohne Metadaten', group: '' }
  ];
  const profile = 'https://w3id.org/iqb/p80/unit/';
  const vocabulary = 'https://w3id.org/iqb/v85/dt/';
  const fieldName = 'Art der Daten';
  const skills = { id: `${vocabulary}1`, de: 'Kompetenz- und Leistungsdaten' };
  const survey = { id: `${vocabulary}3`, de: 'Umfrage- und Aggregatedaten' };
  let token = '';
  let wsId = '';
  let unitIds: string[] = [];

  const metadataWith = (term: { id: string; de: string }) => ({
    profiles: [{
      profileId: profile,
      order: 0,
      entries: [{
        id: 'e2',
        label: [{ lang: 'de', value: fieldName }],
        value: [{ id: term.id, label: [{ lang: 'de', value: term.de }] }],
        valueAsText: [{ lang: 'de', value: term.de }]
      }]
    }]
  });

  const table = 'mat-dialog-container .mat-mdc-tab-body-active';
  const shown = (count: string, keys: string[]) => {
    cy.get('[data-cy="metadata-table-view-count-units"]').should('contain.text', count);
    cy.get(`${table} tr.mat-mdc-row`).should('have.length', keys.length);
    keys.forEach(key => cy.get(`${table} tr.mat-mdc-row`).should('contain.text', key));
  };

  before(() => {
    createTestBaseAPI({ units }).then(base => {
      ({ token, wsId, unitIds } = base);
    });
    cy.then(() => {
      cy.updateWsSettingsAPI(wsId, {
        defaultEditor: '',
        defaultPlayer: '',
        defaultSchemer: '',
        unitGroups: [],
        stableModulesOnly: true,
        unitMDProfile: profile,
        itemMDProfile: ''
      }, token).its('status').should('equal', 200);
      // the report reads profile and vocabulary from the database only; this stores both
      cy.getVocabularyMetadataAPI(profile, token).its('status').should('equal', 200);
      cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitIds[0]}/metadata`, token, metadataWith(skills))
        .its('status').should('equal', 200);
      cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitIds[1]}/metadata`, token, metadataWith(survey))
        .its('status').should('equal', 200);
    });
  });

  it('narrows the units by the terms of a column and by the key, and lets the filters go again', () => {
    cy.intercept('POST', `/api/workspaces/${wsId}/units/metadata`).as('loadReport');
    cy.intercept('GET', '**/workspaces/*/units*').as('loadUnits');
    cy.visit(`/index.html#/a/${wsId}`);
    // the menu opens the report only once the workspace has its units (see metadata-views-language.cy.ts)
    cy.wait('@loadUnits', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
    cy.get('[data-cy="workspace-unit-selection-filter-units"]').should('be.visible');
    cy.title().should('contain', primaryWorkspace);
    goToWsMenu();
    cy.get('[data-cy="workspace-edit-unit-reports"]').click();
    cy.get('[data-cy="workspace-edit-unit-show-metadata"]').click();
    selectListUnits(units.map(unit => unit.shortname));
    cy.get('[data-cy="workspace-show-metadata-display"]').click();
    cy.wait('@loadReport');
    shown('3 von 3', ['MDF1', 'MDF2', 'MDF3']);

    // a vocabulary column offers its terms; the first condition is "is one of"
    cy.get(`${table} [data-cy="metadata-filters-add"]`).click();
    cy.get('[data-cy="metadata-filter-column"]').click();
    cy.contains('mat-option', fieldName).click();
    cy.get('[data-cy="metadata-filter-options"]').contains('mat-checkbox', skills.de).click();
    cy.get('[data-cy="metadata-filter-options"]').contains('mat-checkbox', survey.de).click();
    cy.get('[data-cy="metadata-filter-apply"]').click();
    shown('2 von 3', ['MDF1', 'MDF2']);

    // the unit key is text; the first condition is "contains"
    cy.get(`${table} [data-cy="metadata-filters-add"]`).click();
    cy.get('[data-cy="metadata-filter-column"]').click();
    cy.contains('mat-option', /^\s*Aufgaben Kurzname\s*$/).click();
    cy.get('[data-cy="metadata-filter-value"]').type('mdf2');
    cy.get('[data-cy="metadata-filter-apply"]').click();
    cy.get(`${table} [data-cy="metadata-filters-chip"]`).should('have.length', 2);
    shown('1 von 3', ['MDF2']);

    cy.get(`${table} [data-cy="metadata-filters-chip"]`).first().find('[data-cy="metadata-filters-remove"]').click();
    cy.get(`${table} [data-cy="metadata-filters-chip"]`).should('have.length', 1);
    shown('1 von 3', ['MDF2']);

    cy.get(`${table} [data-cy="metadata-filters-reset"]`).click();
    cy.get(`${table} [data-cy="metadata-filters-chip"]`).should('not.exist');
    shown('3 von 3', ['MDF1', 'MDF2', 'MDF3']);
    cy.get('[data-cy="metadata-table-view-close"]').click();
  });
});
