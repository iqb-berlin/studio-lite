import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Aufgabengruppen" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the dialog Aufgabengruppen verwalten with a group chosen, beside a group without
// units. The browser is logged in as the first user, an admin of the group with the Admin role. Workspaces and units
// are invented.
describe('The help chapter on unit groups', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: UnitData[];
    /** the group the scene chooses, and one that has no units */
    chosen: string;
    empty: string;
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      units: [
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: 'Brüche' },
        { shortname: 'BRUCH03', name: 'Brüche addieren', group: 'Brüche' },
        { shortname: 'DEZ01', name: 'Dezimalzahlen ordnen', group: 'Dezimalzahlen' },
        { shortname: 'DEZ02', name: 'Runden', group: 'Dezimalzahlen' }
      ],
      chosen: 'Brüche',
      empty: 'Geometrie'
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [
        { shortname: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: 'Fractions' },
        { shortname: 'FRAC03', name: 'Adding fractions', group: 'Fractions' },
        { shortname: 'DEC01', name: 'Ordering decimals', group: 'Decimals' },
        { shortname: 'DEC02', name: 'Rounding', group: 'Decimals' }
      ],
      chosen: 'Fractions',
      empty: 'Geometry'
    }
  ];
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};

  beforeEach(() => {
    cy.viewport(1280, 800);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const {
          language, workspace, units, empty
        } = scenes[i];
        ids[language] = { wsId, unitIds: [] };
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        units.forEach(unit => {
          cy.createUnitAPI(wsId, unit, token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            ids[language].unitIds.push(String(created.body));
          });
        });
        cy.updateWsSettingsAPI(wsId, {
          defaultEditor: '',
          defaultPlayer: '',
          defaultSchemer: '',
          unitGroups: [...new Set(units.map(unit => unit.group)), empty],
          stableModulesOnly: true
        }, token).its('status').should('equal', 200);
      });
    });
  });

  scenes.forEach(({
    language, prefix, units, chosen
  }) => {
    describe(language, () => {
      it('shows the unit groups with a group chosen', () => {
        const { wsId, unitIds } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        goToWsMenu();
        cy.get('[data-cy="workspace-edit-unit-manage-unit-groups"]').click();
        cy.contains('mat-dialog-container [data-cy="unit-set-item"]', chosen).click();
        cy.get(`mat-dialog-container [data-cy="workspace-select-unit-list-checkbox-${units[0].shortname}"] input`)
          .should('be.checked');
        shoot(cy.get('mat-dialog-container'), language, 'unit-groups');
        cy.get('body').type('{esc}');
        cy.get('mat-dialog-container').should('not.exist');
      });
    });
  });
});
