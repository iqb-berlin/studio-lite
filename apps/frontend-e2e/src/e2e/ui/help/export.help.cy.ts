import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, goToWsMenu, selectListUnits } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { nameFirstUser, openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Export für das Testcenter" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the dialog Aufgabe(n) als Datei herunterladen with two units chosen, which have a
// coding scheme and a comment but no player. The browser is logged in as the first user, an admin of the group with
// the Admin role. Workspaces and units are invented.
describe('The help chapter on the export', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: UnitData[];
    comment: string;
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
      comment: 'Die Abbildung könnte größer sein.'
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
      comment: 'The figure could be larger.'
    }
  ];
  const scheme = {
    version: '3.0',
    variableCodings: [{
      id: 'answer',
      alias: 'answer',
      label: '',
      sourceType: 'BASE',
      manualInstruction: '',
      codeModel: 'RULES_ONLY',
      codes: [
        {
          id: 1,
          type: 'FULL_CREDIT',
          label: '3/4',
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
  };
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};

  beforeEach(() => {
    cy.viewport(1280, 1000);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      nameFirstUser(token);
      cy.getUserIdAPI(token).then(me => {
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
          cy.then(() => {
            const [first, second] = ids[language].unitIds;
            [first, second].forEach(unitId => {
              cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitId}/scheme`, token, {
                scheme: JSON.stringify(scheme), schemeType: 'iqb@3.0'
              }).its('status').should('equal', 200);
            });
            cy.postCommentAPI(wsId, first, {
              body: `<p>${scenes[i].comment}</p>`,
              userName: 'Jonas Berger',
              userId: me.body.userId,
              unitId: Number(first)
            }, token).its('status').should('equal', 201);
          });
        });
      });
    });
  });

  scenes.forEach(({ language, prefix, units }) => {
    describe(language, () => {
      it('shows the dialog for the export', () => {
        const { wsId, unitIds } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        goToWsMenu();
        cy.get('[data-cy="workspace-edit-unit-download-unit"]').click();
        // the unit open is chosen already
        selectListUnits([units[1].shortname]);
        cy.get('[data-cy="export-file-addCodingScheme"] input').should('be.checked');
        cy.get('[data-cy="export-file-addComments"] input').should('be.checked');
        // the click scrolled the unit to the top of the dialog
        cy.get('mat-dialog-container mat-dialog-content').scrollTo('top');
        shoot(cy.get('mat-dialog-container'), language, 'export');
        cy.get('body').type('{esc}');
        cy.get('mat-dialog-container').should('not.exist');
      });
    });
  });
});
