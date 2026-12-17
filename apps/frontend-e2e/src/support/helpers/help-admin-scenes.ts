/**
 * The invented people, workspace groups, workspaces and units of the scenes of the help's chapters on the two
 * administrations (#2524), one set for each language of the help. The administrations list every account and every
 * group of the studio: a scene creates the set of its language before its screenshots and removes it afterwards, so
 * that no picture shows the people of the other language.
 */

import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData, UserData } from '../testData';
import { nameFirstUser } from './help-scenes';
import { login } from './user';

export interface AdminScene {
  language: string;
  /** of the studio's addresses in the language */
  prefix: string;
  /** the first is the person the pictures select, and an admin of the group */
  people: UserData[];
  /** the group the pictures show */
  group: string;
  /** its workspaces; the last is the drop box of the others */
  workspaces: string[];
  /** of each workspace */
  units: UnitData[][];
  /** of each person in each workspace, or none */
  roles: (AccessLevel | undefined)[][];
  /** the states of the group */
  states: string[];
  /** a second group with one workspace, so that the list of groups shows more than one */
  otherGroup: { name: string; workspace: string };
  /** of the first user, in place of the note its creation gives it */
  firstUserNote: string;
}

/** What a scene needs of its set to reach it by its address, and to remove it */
export interface AdminSceneIds {
  groupId: string;
  otherGroupId: string;
  userIds: string[];
}

const unit = (shortname: string, name: string): UnitData => ({ shortname, name, group: '' });
const invented = (username: string, firstName: string, lastName: string): UserData => ({
  username, password: '5678', firstName, lastName
});

export const ADMIN_SCENES: readonly AdminScene[] = [
  {
    language: 'de',
    prefix: '',
    people: [
      invented('mklein', 'Mara', 'Klein'),
      invented('lhoffmann', 'Lea', 'Hoffmann'),
      invented('twagner', 'Tom', 'Wagner')
    ],
    group: 'Mathematik',
    workspaces: ['Mathematik 4', 'Mathematik 6', 'Abgabe Mathematik'],
    units: [
      [
        unit('BRUCH01', 'Brüche vergleichen'),
        unit('BRUCH02', 'Brüche kürzen'),
        unit('BRUCH03', 'Dezimalzahlen ordnen')
      ],
      [unit('GEO01', 'Winkel messen'), unit('GEO02', 'Flächen berechnen')],
      [unit('BRUCH04', 'Brüche addieren')]
    ],
    roles: [
      [AccessLevel.Super, AccessLevel.Developer, undefined],
      [AccessLevel.Developer, undefined, undefined],
      [undefined, undefined, AccessLevel.Commenter]
    ],
    states: ['In Arbeit', 'Zur Durchsicht', 'Fertig'],
    otherGroup: { name: 'Deutsch', workspace: 'Deutsch 5' },
    firstUserNote: 'Technik'
  },
  {
    language: 'en',
    prefix: '/en',
    people: [
      invented('staylor', 'Sam', 'Taylor'),
      invented('jclark', 'Jamie', 'Clark'),
      invented('rhughes', 'Robin', 'Hughes')
    ],
    group: 'Mathematics',
    workspaces: ['Mathematics 4', 'Mathematics 6', 'Drop box Mathematics'],
    units: [
      [
        unit('FRAC01', 'Comparing fractions'),
        unit('FRAC02', 'Reducing fractions'),
        unit('FRAC03', 'Ordering decimals')
      ],
      [unit('GEO01', 'Measuring angles'), unit('GEO02', 'Calculating areas')],
      [unit('FRAC04', 'Adding fractions')]
    ],
    roles: [
      [AccessLevel.Super, AccessLevel.Developer, undefined],
      [AccessLevel.Developer, undefined, undefined],
      [undefined, undefined, AccessLevel.Commenter]
    ],
    states: ['In progress', 'For review', 'Done'],
    otherGroup: { name: 'English', workspace: 'English 5' },
    firstUserNote: 'IT support'
  }
];

/**
 * The first user, an account of the administration, as whom the browser is logged in. Its login name stands in the
 * lists of accounts, so it is invented too, unlike that of the test bases.
 */
export const ADMIN_SCENE_FIRST_USER: UserData = { username: 'jberger', password: '1357' };

/**
 * Creates the first user, gives it its invented name and logs the browser in as it. Needs an empty database, as the
 * reset before every spec leaves it. Answers the token of a session of its own, for the API.
 */
export function startAdminScenes(): Cypress.Chainable<string> {
  const { username, password } = ADMIN_SCENE_FIRST_USER;
  let token = '';
  cy.addFirstUserAPI(username, password).then(init => {
    expect(init.status, 'first user').to.equal(201);
    token = init.body.accessToken;
    nameFirstUser(token);
  });
  login(username, password);
  return cy.then(() => token);
}

const STATE_COLOURS = ['#f6d55c', '#7fb3d5', '#82c785'];

/**
 * Creates the set of a scene with the token of the first user: its people, its group with the first of them as its
 * admin and with the roles, drop boxes, units and states, and the other group; and the note of the first user.
 */
export function createAdminScene(scene: AdminScene, token: string): Cypress.Chainable<AdminSceneIds> {
  const ids: AdminSceneIds = { groupId: '', otherGroupId: '', userIds: [] };
  let firstUserId = '';
  cy.getUserIdAPI(token).then(me => {
    expect(me.status, 'id of the first user').to.equal(200);
    firstUserId = String(me.body.userId);
    // an empty note leaves the one it has
    cy.updateMyData(token, {
      id: firstUserId, description: scene.firstUserNote, email: '', firstName: 'Jonas', lastName: 'Berger'
    }).its('status').should('be.oneOf', [200, 204]);
  });
  scene.people.forEach((person, i) => {
    cy.createUserAPI(person, token).then(created => {
      expect(created.status, person.username).to.equal(201);
      ids.userIds[i] = String(created.body);
    });
  });
  cy.createGroupAPI({ id: '', name: scene.group }, token, {
    states: scene.states.map((label, i) => ({ id: i + 1, label, color: STATE_COLOURS[i] })),
    lastStateId: scene.states.length
  }).then(group => {
    expect(group.status, scene.group).to.equal(201);
    ids.groupId = String(group.body);
    cy.setAdminsOfGroupAPI([ids.userIds[0]], ids.groupId, token).its('status').should('equal', 200);
    const wsIds: string[] = [];
    scene.workspaces.forEach((name, w) => {
      cy.createWsAPI(ids.groupId, { id: '', name }, token).then(ws => {
        expect(ws.status, name).to.equal(201);
        wsIds[w] = String(ws.body);
        const access = ids.userIds.flatMap((id, p) => {
          const level = scene.roles[p][w];
          return level ? [{ id, access: level }] : [];
        });
        // units are created with a role in the workspace, which the first user has only for that
        cy.setUsersOfWsAPI(wsIds[w], [...access, { id: firstUserId, access: AccessLevel.Super }], token)
          .its('status').should('equal', 200);
        scene.units[w].forEach(data => {
          cy.createUnitAPI(wsIds[w], data, token).its('status').should('equal', 201);
        });
        cy.setUsersOfWsAPI(wsIds[w], access, token).its('status').should('equal', 200);
      });
    });
    cy.then(() => {
      const dropBox = wsIds[wsIds.length - 1];
      wsIds.slice(0, -1).forEach(wsId => {
        cy.dropboxWsAPI(wsId, dropBox, token).its('status').should('equal', 200);
      });
    });
  });
  cy.createGroupAPI({ id: '', name: scene.otherGroup.name }, token).then(group => {
    expect(group.status, scene.otherGroup.name).to.equal(201);
    ids.otherGroupId = String(group.body);
    cy.createWsAPI(ids.otherGroupId, { id: '', name: scene.otherGroup.workspace }, token)
      .its('status').should('equal', 201);
  });
  return cy.then(() => ids);
}

/** Removes the set of a scene: its people and its groups, with their workspaces and units. */
export function removeAdminScene(ids: AdminSceneIds, token: string): void {
  cy.deleteUsersAPI(ids.userIds, token).its('status').should('equal', 200);
  cy.deleteGroupsAPI([ids.groupId, ids.otherGroupId], token).its('status').should('equal', 200);
}
