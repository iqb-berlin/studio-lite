import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, UnitData, UserData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { atSceneTime, openIn, shoot } from '../../../support/helpers/help-scenes';

// The scenes of the help chapter "Der Arbeitsbereich" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): a workspace with two unit groups, statuses, a unit someone else edits and one
// with a new comment; a pinned tab; the menu "Weitere Funktionen"; an empty workspace. The browser is logged in as
// the first user, an admin of the group with the Admin role; the other person edits and comments through the API.
// People, workspaces and units are invented.
describe('The help chapter on the workspace', () => {
  const otherPerson: UserData = {
    username: 'mklein', password: '5678', firstName: 'Mara', lastName: 'Klein'
  };
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    emptyWorkspace: string;
    /** opened, edited by the other person, with a new comment, then two more */
    units: UnitData[];
    comment: string;
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      emptyWorkspace: 'Mathematik 6',
      units: [
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: 'Brüche' },
        { shortname: 'BRUCH03', name: 'Brüche addieren', group: 'Brüche' },
        { shortname: 'DEZ01', name: 'Dezimalzahlen ordnen', group: 'Dezimalzahlen' },
        { shortname: 'DEZ02', name: 'Runden', group: 'Dezimalzahlen' }
      ],
      comment: 'Die Abbildung könnte größer sein.'
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      emptyWorkspace: 'Mathematics 6',
      units: [
        { shortname: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: 'Fractions' },
        { shortname: 'FRAC03', name: 'Adding fractions', group: 'Fractions' },
        { shortname: 'DEC01', name: 'Ordering decimals', group: 'Decimals' },
        { shortname: 'DEC02', name: 'Rounding', group: 'Decimals' }
      ],
      comment: 'The figure could be larger.'
    }
  ];
  // the statuses of the group, and which unit has which: not the units opened, whose field would show the German name
  const states = [
    { id: 1, color: '#edb211', label: 'In Arbeit' },
    { id: 2, color: '#2e7d32', label: 'Fertig' }
  ];
  const unitStates: [number, string][] = [[1, '1'], [3, '2'], [4, '1']];
  // of each language: the workspace, the empty one, and the units in their order
  const ids: Record<string, { wsId: string; emptyWsId: string; unitIds: string[] }> = {};

  // tabs: the address's part for the tabs, `(properties//secondary:comments)` with one pinned
  const openUnit = ({ language, prefix }: Scene, unit: number, tabs = 'properties') => {
    const { wsId, unitIds } = ids[language];
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[unit]}/properties`).as('loadProps');
    openIn(prefix, `/a/${wsId}/${unitIds[unit]}/${tabs}`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
  };

  beforeEach(() => {
    cy.viewport(1280, 720);
    atSceneTime();
  });

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: otherPerson, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      const { token } = base;
      cy.getUserIdAPI(token).then(me => {
        const firstUserId = String(me.body.userId);
        cy.getWsGroupsAPI(token).then(groups => {
          const groupId = String((groups.body as { id: number; name: string }[])
            .find(group => group.name === baseGroup)?.id);
          cy.updateGroupSettingsAPI(groupId, { states }, token).its('status').should('equal', 200);
          [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
            const {
              language, workspace, emptyWorkspace, units
            } = scenes[i];
            ids[language] = { wsId, emptyWsId: '', unitIds: [] };
            cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
            units.forEach(unit => {
              cy.createUnitAPI(wsId, unit, token).then(created => {
                expect(created.status, unit.shortname).to.equal(201);
                ids[language].unitIds.push(String(created.body));
              });
            });
            cy.then(() => {
              const { unitIds } = ids[language];
              unitStates.forEach(([unit, state]) => {
                cy.updateUnitStateAPI(wsId, unitIds[unit], state, token).its('status').should('equal', 200);
              });
              // seen now: the comment that follows is new
              cy.updateCommentTimeAPI(wsId, unitIds[2], { userId: Number(firstUserId) }, token)
                .its('status').should('equal', 200);
            });
            cy.createWsAPI(groupId, { id: '', name: emptyWorkspace }, token).then(ws => {
              expect(ws.status, emptyWorkspace).to.equal(201);
              ids[language].emptyWsId = String(ws.body);
              cy.setUsersOfWsAPI(String(ws.body), [{ id: firstUserId, access: AccessLevel.Super }], token)
                .its('status').should('equal', 200);
            });
          });
        });
      });
    });
    cy.loginAPI(otherPerson.username, otherPerson.password).then(session => {
      expect(session.status, 'login of the other person').to.equal(201);
      const token: string = session.body.accessToken;
      cy.getUserIdAPI(token).then(other => {
        scenes.forEach(({ language, comment }) => {
          const { wsId, unitIds } = ids[language];
          cy.requestWorkspaceAPI('POST', `${wsId}/units/${unitIds[1]}/lock`, token).its('status').should('equal', 201);
          cy.postCommentAPI(wsId, unitIds[2], {
            body: `<p>${comment}</p>`,
            userName: `${otherPerson.firstName} ${otherPerson.lastName}`,
            userId: other.body.userId,
            unitId: Number(unitIds[2])
          }, token).its('status').should('equal', 201);
        });
      });
    });
  });

  scenes.forEach(scene => {
    const { language, prefix, units } = scene;
    describe(language, () => {
      it('shows the workspace with groups, statuses, a lock and a new comment', () => {
        openUnit(scene, 0);
        cy.contains('studio-lite-unit-table mat-row', units[1].shortname)
          .find('[data-cy="unit-table-lock"]').should('be.visible');
        cy.contains('studio-lite-unit-table mat-row', units[2].shortname)
          .find('.new-comments').should('have.css', 'opacity', '1');
        cy.get('[data-cy="workspace-unit-edit-button"]').should('be.visible');
        shoot(cy.get('studio-lite-workspace .authoring-body'), language, 'workspace');
      });

      it('shows the comments pinned beside the properties', () => {
        // the third column resizes the splitter while it lays out, as in preview-page-navigation.cy.ts
        cy.on('uncaught:exception', err => !err.message.includes('ResizeObserver loop'));
        openUnit(scene, 2, '(properties//secondary:comments)');
        cy.contains('studio-lite-workspace', scene.comment).should('be.visible');
        shoot(cy.get('studio-lite-workspace .authoring-body'), language, 'pinned');
      });

      it('shows the menu "Weitere Funktionen"', () => {
        openUnit(scene, 0);
        cy.get('[data-cy="workspace-edit-unit-menu"]').click();
        cy.get('[data-cy="workspace-edit-unit-move-unit"]').should('be.visible');
        shoot(cy.get('.mat-mdc-menu-panel'), language, 'more-functions');
        cy.get('body').type('{esc}');
      });

      it('shows an empty workspace', () => {
        openIn(prefix, `/a/${ids[language].emptyWsId}`);
        cy.get('[data-cy="units-area-no-unit"]').should('be.visible');
        shoot(cy.get('studio-lite-workspace .authoring-body'), language, 'empty-workspace');
      });
    });
  });
});
