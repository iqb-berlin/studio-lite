import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, selectUnit } from '../../../support/helpers';
import { createTestBaseAPI } from '../../../support/helpers/test-base';

// The metadata report of a workspace draws how the chosen units or their items are spread over the values of one or
// two fields of their metadata profiles, as bubbles, points, bars or a pie. What it shows stands in the address
// (#2530).
describe('Diagram of the metadata of a workspace', () => {
  const units: UnitData[] = [
    { shortname: 'DIA1', name: 'Würfel', group: '' },
    { shortname: 'DIA2', name: 'Uhrzeit', group: '' },
    { shortname: 'DIA3', name: 'Ohne Metadaten', group: '' }
  ];
  const profiles = { unit: 'https://w3id.org/iqb/p11/unit/', item: 'https://w3id.org/iqb/p11/item/' };
  // a term within Leitidee 1 and one within Leitidee 2
  const standard = (id: string) => ({ id: `https://w3id.org/iqb/v10/i1/${id}`, label: [] });
  let wsId = '';
  let save: (index: number, metadata: object) => void;

  const entry = (id: string, value: unknown) => ({
    id, label: [], value, valueAsText: []
  });
  const raw = (value: string) => ({ raw: value, asText: [] });
  const item = (id: string, ...entries: object[]) => ({
    id, profiles: [{ profileId: profiles.item, order: 0, entries }]
  });
  const unit = (entries: object[], items: object[]) => ({
    profiles: [{ profileId: profiles.unit, order: 0, entries }], items
  });

  const open = (query: string) => {
    cy.intercept('POST', `/api/workspaces/${wsId}/units/metadata`).as('loadMetadata');
    cy.visit(`/#/a/${wsId}/reports/metadata?view=diagram&${query}`);
    // a new page: a visit that only changes the hash would keep the diagram of the test before
    cy.reload();
    cy.wait('@loadMetadata', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
  };
  const labels = (dataCy: string, expected: string[]) => cy.get(`[data-cy="${dataCy}"]`)
    .should($marks => {
      expect($marks.toArray().map(mark => mark.getAttribute('aria-label'))).to.deep.equal(expected);
    });

  before(() => {
    createTestBaseAPI({ units }).then(base => {
      const { token, unitIds } = base;
      ({ wsId } = base);
      cy.updateWsSettingsAPI(wsId, {
        defaultEditor: '',
        defaultPlayer: '',
        defaultSchemer: '',
        unitGroups: [],
        stableModulesOnly: true,
        unitMDProfile: profiles.unit,
        itemMDProfile: profiles.item
      }, token).its('status').should('equal', 200);
      // the diagram reads the vocabularies from the database only; this stores them
      cy.getVocabularyMetadataAPI(profiles.unit, token).its('status').should('equal', 200);
      cy.getVocabularyMetadataAPI(profiles.item, token).its('status').should('equal', 200);
      save = (index, metadata) => {
        cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitIds[index]}/metadata`, token, metadata)
          .its('status').should('equal', 200);
      };
      save(0, unit(
        [entry('a1', raw('true')), entry('iqb_time_unit', raw('60'))],
        [
          item('01', entry('s7', [standard('q2r')])),
          item('02', entry('s7', [standard('q2r')]))
        ]
      ));
      save(1, unit(
        [entry('a1', raw('false')), entry('iqb_time_unit', raw('120'))],
        [item('01', entry('s7', [standard('y6q')]))]
      ));
    });
  });

  it('shows all units of the report at once, and then only those still chosen', () => {
    cy.visit(`/#/a/${wsId}`);
    cy.get('[data-cy="workspace-routes-reports"]', { timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT }).click();
    cy.get('[data-cy="metadata-report-view-diagram"]').click();

    cy.get('[data-cy="diagram-count"]').should('contain', '3 Aufgaben');
    cy.get('[data-cy="diagram-bubble"]').should('have.length', 3);

    cy.get('[data-cy="metadata-report-choice"]').click();
    cy.get('[data-cy="workspace-select-unit-list-checkbox-DIA1"]').click();
    cy.get('[data-cy="diagram-count"]').should('contain', '2 Aufgaben');
    cy.get('[data-cy="diagram-bubble"]').should('have.length', 2);

    // the table reports on the same units
    cy.get('[data-cy="metadata-report-view-table"]').click();
    cy.get('[data-cy="workspace-show-metadata-display"]').click();
    cy.get('[data-cy="metadata-table-view-count-units"]').should('contain', '2 von 2');
  });

  it('counts the items by a field of theirs and one of their unit, by area and by term', () => {
    open('show=items&x=item.s7&y=unit.a1');

    cy.get('[data-cy="diagram-count"]').should('contain', '3 Items');
    labels('diagram-bubble', [
      '2 Leitidee Größen und Messen, nein: 1', '1 Leitidee Zahl und Operation, ja: 2'
    ]);

    cy.get('[data-cy="diagram-x-terms"] input').click();
    labels('diagram-bubble', [
      '2.1 Über Größenvorstellungen verfügen, nein: 1',
      '1.1 Zahldarstellungen und Zahlbeziehungen verstehen, ja: 2'
    ]);
  });

  it('lists the units and items behind a bubble, each a link', () => {
    open('show=items&x=item.s7&y=unit.a1');

    cy.get('[data-cy="diagram-bubble"]').last().click();
    cy.get('mat-dialog-container')
      .should('contain', 'DIA1')
      .and('contain', '01, 02')
      .and('not.contain', 'DIA2');
    cy.contains('mat-dialog-container a', 'DIA1').click();
    cy.location('hash').should('contain', `/a/${wsId}/`).and('contain', 'properties');
  });

  it('shows the fields chosen again after another tab and after a unit', () => {
    open('show=units&x=unit.a1&y=none&type=bars');
    cy.get('[data-cy="diagram-x"]').click();
    cy.get('mat-option').contains('Aufgabenzeit').click();
    const timesShown = () => labels('diagram-bar-part', ['01:00: 1', '02:00: 1', 'ohne Angabe: 1']);
    timesShown();

    cy.get('[data-cy="workspace-routes-users"]').click();
    cy.get('[data-cy="workspace-user-list"]').should('be.visible');
    cy.get('[data-cy="workspace-routes-reports"]').click();
    timesShown();

    selectUnit('DIA1');
    cy.location('hash').should('contain', 'properties');
    cy.get('[data-cy="workspace-overview-row"]').click();
    cy.get('[data-cy="workspace-routes-reports"]').click();
    timesShown();
  });

  it('changes to points, bars and a pie, and shows the same again after a reload', () => {
    open('show=units&x=unit.iqb_time_unit&y=unit.a1');

    cy.get('[data-cy="diagram-type-points"]').click();
    labels('diagram-point', ['DIA1: 01:00, ja', 'DIA2: 02:00, nein']);
    cy.get('[data-cy="diagram-left-out"]').should('contain', '1');

    cy.get('[data-cy="diagram-type-bars"]').click();
    labels('diagram-bar-part', ['01:00, ja: 1', '02:00, nein: 1', 'ohne Angabe, ohne Angabe: 1']);

    // a pie shows one field: the second is given up
    cy.get('[data-cy="diagram-type-pie"]').click();
    cy.get('[data-cy="diagram-y"]').should('contain', 'Kein Feld');
    cy.get('[data-cy="diagram-pie-value"]').should('have.length', 3).first().should('contain', '33,3');
    cy.location('hash').should('contain', 'type=pie').and('contain', 'x=unit.iqb_time_unit');

    cy.reload();
    cy.get('[data-cy="diagram-pie-value"]', { timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT }).should('have.length', 3);
  });

  it('opens the help on the reports, not on the metadata of a unit', () => {
    open('show=units&x=unit.a1&y=none&type=bars');
    cy.get('[data-cy="app-help"]').click();
    cy.get('[data-cy="help-window-frame"]').its('0.contentDocument.location.href').should('contain', 'reports.html');
    cy.get('[data-cy="help-window-close"]').click();
  });

  // the last test, as it changes the metadata
  it('shows what others have changed meanwhile once the unit list is loaded anew', () => {
    open('show=units&x=unit.a1&y=none&type=bars');
    labels('diagram-bar-part', ['ja: 1', 'nein: 1', 'ohne Angabe: 1']);

    cy.then(() => save(2, unit([entry('a1', raw('true'))], [])));
    cy.get('[data-cy="workspace-update-units"]').click();

    labels('diagram-bar-part', ['ja: 2', 'nein: 1']);
  });
});
