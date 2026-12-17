import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu, selectListUnits } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Berichte" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the metadata report of four units, narrowed by a filter on a field of the unit
// profile. The browser is logged in as the first user, an admin of the group with the Admin role. Workspaces and
// units are invented; the profile and its vocabulary are the test profiles the database reset stores.
describe('The help chapter on reports', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: UnitData[];
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      units: [
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: 'Brüche' },
        { shortname: 'UMFR01', name: 'Freude an Mathematik', group: 'Fragebogen' },
        { shortname: 'UMFR02', name: 'Hausaufgaben', group: 'Fragebogen' }
      ]
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [
        { shortname: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: 'Fractions' },
        { shortname: 'SURV01', name: 'Enjoying mathematics', group: 'Questionnaire' },
        { shortname: 'SURV02', name: 'Homework', group: 'Questionnaire' }
      ]
    }
  ];
  const profile = 'https://w3id.org/iqb/p80/unit/';
  const vocabulary = 'https://w3id.org/iqb/v85/dt/';
  // the profile names its field in German only, and the studio shows that name in every language
  const fieldName = 'Art der Daten';
  const skills = { id: `${vocabulary}1`, de: 'Kompetenz- und Leistungsdaten', en: 'Skills Measurement' };
  const survey = { id: `${vocabulary}3`, de: 'Umfrage- und Aggregatedaten', en: 'Survey Data' };
  // of each unit, in order: the term of the field
  const termOfUnit = [skills, skills, survey, survey];
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};

  // as the form stores a term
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

  beforeEach(() => {
    cy.viewport(1280, 800);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      // the report reads profile and vocabulary from the database only; this stores both
      cy.getVocabularyMetadataAPI(profile, token).its('status').should('equal', 200);
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, units } = scenes[i];
        ids[language] = { wsId, unitIds: [] };
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        cy.updateWsSettingsAPI(wsId, {
          defaultEditor: '',
          defaultPlayer: '',
          defaultSchemer: '',
          unitGroups: [],
          stableModulesOnly: true,
          unitMDProfile: profile,
          itemMDProfile: ''
        }, token).its('status').should('equal', 200);
        units.forEach((unit, u) => {
          cy.createUnitAPI(wsId, unit, token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            ids[language].unitIds.push(String(created.body));
            cy.requestWorkspaceAPI(
              'PATCH',
              `${wsId}/units/${created.body}/metadata`,
              token,
              metadataWith(termOfUnit[u])
            ).its('status').should('equal', 200);
          });
        });
      });
    });
  });

  scenes.forEach(({ language, prefix, units }) => {
    describe(language, () => {
      it('shows the metadata report with a filter', () => {
        const { wsId, unitIds } = ids[language];
        const term = language === 'de' ? skills.de : skills.en;
        const table = 'mat-dialog-container .mat-mdc-tab-body-active';
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        cy.intercept('POST', `/api/workspaces/${wsId}/units/metadata`).as('loadReport');
        openIn(prefix, `/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        goToWsMenu();
        cy.get('[data-cy="workspace-edit-unit-reports"]').click();
        cy.get('[data-cy="workspace-edit-unit-show-metadata"]').click();
        // the unit open is chosen already
        selectListUnits(units.slice(1).map(unit => unit.shortname));
        cy.get('[data-cy="workspace-show-metadata-display"]').click();
        cy.wait('@loadReport');
        cy.get(`${table} [data-cy="metadata-filters-add"]`).click();
        cy.get('[data-cy="metadata-filter-column"]').click();
        cy.contains('mat-option', fieldName).click();
        cy.get('[data-cy="metadata-filter-options"]').contains('mat-checkbox', term).click();
        cy.get('[data-cy="metadata-filter-apply"]').click();
        cy.get('[data-cy="metadata-table-view-count-units"]').should('contain.text', '2');
        cy.get(`${table} tr.mat-mdc-row`).should('have.length', 2);
        shoot(cy.get('mat-dialog-container'), language, 'report-metadata');
        cy.get('[data-cy="metadata-table-view-close"]').click();
        cy.get('mat-dialog-container').should('not.exist');
      });
    });
  });
});
