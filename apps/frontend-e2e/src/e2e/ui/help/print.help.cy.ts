import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu, selectListUnits } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import {
  atSceneTime, nameFirstUser, openIn, shoot
} from '../../../support/helpers/help-scenes';

// The scenes of the help chapter "Drucken" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the dialog Druckvorschau von Aufgaben erstellen with two units chosen, and the
// beginning of the first of them on the print page, with a status, metadata and a coding scheme. The print page
// opens in a new tab; here it opens in the same one, as in unit-print.cy.ts. The browser is logged in as the first
// user, an admin of the group with the Admin role. Workspaces and units are invented; the profile and its vocabulary
// are the test profiles the database reset stores.
describe('The help chapter on printing', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: UnitData[];
    description: string;
    /** the variable of the coding scheme */
    variable: string;
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      units: [
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: 'Brüche' },
        { shortname: 'BRUCH03', name: 'Brüche addieren', group: 'Brüche' }
      ],
      description: 'Zwei Brüche mit verschiedenen Nennern werden verglichen.',
      variable: 'vergleich'
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [
        { shortname: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: 'Fractions' },
        { shortname: 'FRAC03', name: 'Adding fractions', group: 'Fractions' }
      ],
      description: 'Two fractions with different denominators are compared.',
      variable: 'comparison'
    }
  ];
  const states = [{ id: 1, color: '#edb211', label: 'In Arbeit' }];
  const profile = 'https://w3id.org/iqb/p80/unit/';
  // the profile names its field in German only, and the studio shows that name in every language
  const fieldName = 'Art der Daten';
  const skills = { id: 'https://w3id.org/iqb/v85/dt/1', de: 'Kompetenz- und Leistungsdaten' };
  const metadata = {
    profiles: [{
      profileId: profile,
      order: 0,
      entries: [{
        id: 'e2',
        label: [{ lang: 'de', value: fieldName }],
        value: [{ id: skills.id, label: [{ lang: 'de', value: skills.de }] }],
        valueAsText: [{ lang: 'de', value: skills.de }]
      }]
    }]
  };
  // the print page names the codes by their type, in German (coding-components)
  const schemeOf = ({ variable }: Scene) => ({
    version: '3.0',
    variableCodings: [{
      id: variable,
      alias: variable,
      label: '',
      sourceType: 'BASE',
      manualInstruction: '',
      codeModel: 'RULES_ONLY',
      codes: [
        {
          id: 1,
          type: 'FULL_CREDIT',
          label: '',
          score: 1,
          manualInstruction: '',
          ruleSetOperatorAnd: false,
          ruleSets: [{ ruleOperatorAnd: false, rules: [{ method: 'MATCH', parameters: ['3/4'] }] }]
        },
        {
          id: 0, type: 'RESIDUAL_AUTO', label: '', score: 0, manualInstruction: '', ruleSets: []
        }
      ]
    }]
  });
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};
  // the printed page of the unit, as wide as the print page: the unit's own element is inline and measures its
  // first line only
  const unitOnPage = (element: HTMLElement): Cypress.ScreenshotOptions['clip'] => {
    const page = (element.closest('.padding-container') ?? element).getBoundingClientRect();
    const unit = (element.parentElement ?? element).getBoundingClientRect();
    return {
      x: page.left, y: unit.top, width: page.width, height: unit.height
    };
  };

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      nameFirstUser(token);
      // the print page reads profile and vocabulary from the database only; this stores both
      cy.getVocabularyMetadataAPI(profile, token).its('status').should('equal', 200);
      cy.getWsGroupsAPI(token).then(groups => {
        const groupId = String((groups.body as { id: number }[])[0].id);
        cy.updateGroupSettingsAPI(groupId, { states }, token).its('status').should('equal', 200);
      });
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const scene = scenes[i];
        const { language, workspace, units } = scene;
        ids[language] = { wsId, unitIds: [] };
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        // the print page shows the metadata of the profile the workspace names
        cy.updateWsSettingsAPI(wsId, {
          defaultEditor: '',
          defaultPlayer: '',
          defaultSchemer: '',
          unitGroups: [],
          stableModulesOnly: true,
          unitMDProfile: profile,
          itemMDProfile: ''
        }, token).its('status').should('equal', 200);
        units.forEach(unit => {
          cy.createUnitAPI(wsId, unit, token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            ids[language].unitIds.push(String(created.body));
          });
        });
        cy.then(() => {
          const unitId = ids[language].unitIds[0];
          cy.updateUnitStateAPI(wsId, unitId, '1', token).its('status').should('equal', 200);
          cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitId}/properties`, token, {
            id: Number(unitId), description: scene.description
          }).its('status').should('equal', 200);
          cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitId}/metadata`, token, metadata)
            .its('status').should('equal', 200);
          cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitId}/scheme`, token, {
            scheme: JSON.stringify(schemeOf(scene)), schemeType: 'iqb@3.0'
          }).its('status').should('equal', 200);
        });
      });
    });
  });

  scenes.forEach(scene => {
    const { language, prefix, units } = scene;
    describe(language, () => {
      it('shows the dialog for printing units, and the print page', () => {
        const { wsId, unitIds } = ids[language];
        cy.viewport(1280, 800);
        atSceneTime();
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        goToWsMenu();
        cy.get('[data-cy="workspace-edit-unit-preview-units"]').click();
        // the unit open is chosen already
        selectListUnits([units[1].shortname]);
        cy.get('mat-dialog-container [type="submit"]').should('not.be.disabled');
        shoot(cy.get('mat-dialog-container'), language, 'print-units');

        cy.window().then(win => {
          cy.stub(win, 'open').callsFake((url: string) => {
            win.location.hash = url.replace(/^#/, '');
          });
        });
        cy.get('mat-dialog-container [type="submit"]').click();
        cy.viewport(1280, 1400);
        cy.get('studio-lite-unit-print-layout').should('have.length', 2);
        cy.get('studio-lite-unit-print-layout').first()
          .should('contain.text', scene.description)
          .and('contain.text', scene.variable)
          .and('contain.text', fieldName);
        shoot(cy.get('studio-lite-unit-print-layout').first(), language, 'print-page', unitOnPage);
      });
    });
  });
});
