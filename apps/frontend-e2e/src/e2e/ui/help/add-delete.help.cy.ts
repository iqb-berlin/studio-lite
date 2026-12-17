import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, selectListUnits } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scenes of the help chapter "Aufgaben anlegen, importieren, löschen" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the dialog Neue Aufgabe with a key, and the selection of units in the dialog
// Aufgabe(n) löschen, with a search that hides one of the units chosen. The browser is logged in as the first user,
// an admin of the group with the Admin role. Workspaces and units are invented.
describe('The help chapter on adding, importing and deleting units', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: UnitData[];
    /** the key of the new unit: the fields name what they hold only while they are empty */
    newKey: string;
    search: string;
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
      newKey: 'BRUCH04',
      search: 'Brüche'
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
      newKey: 'FRAC04',
      search: 'fractions'
    }
  ];
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};

  const openWorkspace = ({ language, prefix }: Scene) => {
    const { wsId, unitIds } = ids[language];
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
    openIn(prefix, `/a/${wsId}/${unitIds[0]}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
  };

  beforeEach(() => {
    cy.viewport(1280, 800);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, units } = scenes[i];
        ids[language] = { wsId, unitIds: [] };
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        units.forEach(unit => {
          cy.createUnitAPI(wsId, unit, token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            ids[language].unitIds.push(String(created.body));
          });
        });
      });
    });
  });

  scenes.forEach(scene => {
    const {
      language, units, newKey, search
    } = scene;
    describe(language, () => {
      it('shows the dialog for a new unit with a key', () => {
        openWorkspace(scene);
        cy.get('[data-cy="workspace-add-units"]').click();
        cy.get('[data-cy="workspace-add-unit-new-empty-unit"]').click();
        cy.get('[data-cy="workspace-new-unit-unit-key"]').type(newKey);
        cy.get('mat-dialog-container [type="submit"]').should('not.be.disabled');
        shoot(cy.get('mat-dialog-container'), language, 'new-unit');
        cy.get('body').type('{esc}');
        cy.get('mat-dialog-container').should('not.exist');
      });

      it('shows the selection of units, with a search that hides a unit chosen', () => {
        openWorkspace(scene);
        cy.get('[data-cy="workspace-delete-unit-button"]').click();
        // the unit open is chosen already
        selectListUnits([units[1].shortname, units[3].shortname]);
        cy.get('[data-cy="workspace-select-unit-list-filter-units"] input').type(search);
        cy.get('[data-cy="selection-scope-hidden"]')
          .should('not.have.class', 'hidden-part-placeholder')
          .and('contain.text', '1');
        shoot(cy.get('mat-dialog-container'), language, 'select-units');
        cy.get('body').type('{esc}');
        cy.get('mat-dialog-container').should('not.exist');
      });
    });
  });
});
