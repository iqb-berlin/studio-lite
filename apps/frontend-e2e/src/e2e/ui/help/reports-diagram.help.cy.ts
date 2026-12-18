import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the section "Verteilung der Metadaten" in the help chapter "Berichte" (#2530), in every language of the
// help (see support/helpers/help-scenes.ts): the items of six units as bubbles, by two fields of the item profile.
// The browser is logged in as the first user, an admin of the group with the Admin role. Workspaces, units and items
// are invented; the profile and its vocabularies are the test profiles the database reset stores.
describe('The help section on the distribution of the metadata', () => {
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
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: '' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: '' },
        { shortname: 'DATEN01', name: 'Klassenfest', group: '' },
        { shortname: 'FORM01', name: 'Würfelnetze', group: '' },
        { shortname: 'ZEIT01', name: 'Fahrplan', group: '' },
        { shortname: 'ZEIT02', name: 'Sanduhr', group: '' }
      ]
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [
        { shortname: 'DATA01', name: 'Class party', group: '' },
        { shortname: 'FRAC01', name: 'Comparing fractions', group: '' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: '' },
        { shortname: 'SHAPE01', name: 'Nets of cubes', group: '' },
        { shortname: 'TIME01', name: 'Timetable', group: '' },
        { shortname: 'TIME02', name: 'Hourglass', group: '' }
      ]
    }
  ];
  const profile = 'https://w3id.org/iqb/p11/item/';
  // the profile and its vocabularies are in German only, and the studio shows them so in every language
  const area = { field: 's7', name: 'Inhaltsbezogener Bildungsstandard primär' };
  const demand = { field: 's4', name: 'Anforderungsbereich' };
  const terms = {
    numbers: 'https://w3id.org/iqb/v10/i1/q2r',
    measures: 'https://w3id.org/iqb/v10/i1/y6q',
    shapes: 'https://w3id.org/iqb/v10/i1/g2v',
    data: 'https://w3id.org/iqb/v10/i1/e3b',
    demand1: 'https://w3id.org/iqb/v10/a1/f3q',
    demand2: 'https://w3id.org/iqb/v10/a1/v9q',
    demand3: 'https://w3id.org/iqb/v10/a1/r5c'
  };
  type Term = keyof typeof terms;
  // of each unit, in order: the two terms of each of its items
  const itemsOfUnit: [Term, Term][][] = [
    [['numbers', 'demand1'], ['numbers', 'demand1'], ['numbers', 'demand2']],
    [['numbers', 'demand1'], ['numbers', 'demand2'], ['numbers', 'demand3']],
    [['data', 'demand1'], ['data', 'demand2'], ['data', 'demand2']],
    [['shapes', 'demand2'], ['shapes', 'demand3']],
    [['measures', 'demand1'], ['measures', 'demand2'], ['measures', 'demand2']],
    [['measures', 'demand2'], ['measures', 'demand3']]
  ];
  const itemCount = itemsOfUnit.flat().length;
  const bubbleCount = new Set(itemsOfUnit.flat().map(item => item.join())).size;
  const wsIds: Record<string, string> = {};

  const metadataWith = (items: [Term, Term][]) => ({
    profiles: [],
    items: items.map(([areaTerm, demandTerm], i) => ({
      id: `0${i + 1}`,
      profiles: [{
        profileId: profile,
        order: 0,
        entries: [[area.field, areaTerm], [demand.field, demandTerm]].map(([id, term]) => ({
          id, label: [], value: [{ id: terms[term as Term], label: [] }], valueAsText: []
        }))
      }]
    }))
  });

  const chooseField = (axis: 'x' | 'y', name: string) => {
    cy.get(`[data-cy="diagram-${axis}"]`).click();
    cy.contains('mat-option', name).click();
    cy.get('mat-option').should('not.exist');
    cy.get(`[data-cy="diagram-${axis}"]`).should('contain', name);
  };

  beforeEach(() => {
    cy.viewport(1440, 790);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      // the diagram reads profile and vocabularies from the database only; this stores them
      cy.getVocabularyMetadataAPI(profile, token).its('status').should('equal', 200);
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, units } = scenes[i];
        wsIds[language] = wsId;
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        cy.updateWsSettingsAPI(wsId, {
          defaultEditor: '',
          defaultPlayer: '',
          defaultSchemer: '',
          unitGroups: [],
          stableModulesOnly: true,
          unitMDProfile: '',
          itemMDProfile: profile
        }, token).its('status').should('equal', 200);
        units.forEach((unit, u) => {
          cy.createUnitAPI(wsId, unit, token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            cy.requestWorkspaceAPI(
              'PATCH',
              `${wsId}/units/${created.body}/metadata`,
              token,
              metadataWith(itemsOfUnit[u])
            ).its('status').should('equal', 200);
          });
        });
      });
    });
  });

  scenes.forEach(({ language, prefix }) => {
    describe(language, () => {
      it('shows the items as bubbles by two fields', () => {
        openIn(prefix, `/a/${wsIds[language]}`);
        cy.get('[data-cy="workspace-overview-row"]', { timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT }).click();
        cy.get('[data-cy="workspace-routes-reports"]').click();
        cy.get('[data-cy="workspace-reports-metadata"]').click();
        cy.get('[data-cy="metadata-report-view-diagram"]').click();
        cy.get('[data-cy="diagram-level-items"]').click();
        chooseField('x', demand.name);
        chooseField('y', area.name);
        cy.get('[data-cy="diagram-count"]').should('contain', itemCount);
        cy.get('[data-cy="diagram-bubble"]').should('have.length', bubbleCount);
        shoot(cy.get('[data-cy="metadata-report"]'), language, 'report-diagram');
      });
    });
  });
});
