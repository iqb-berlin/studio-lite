// @ts-check
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../../global.d.ts" />
import { AccessLevel } from '@studio-lite/shared-code';
import {
  UserData,
  GroupData,
  WsData,
  UnitData,
  AccessUser,
  CommentData,
  ReviewData,
  MyData,
  DefinitionUnit, CopyUnit, WsSettings,
  UnitExport
} from './testData';
import { buildQueryParameters, buildQueryParametersComplex } from './api';
import { requestUnderUnitLock } from './unit-lock-api';

// 1
Cypress.Commands.add('addFirstUserAPI', (username: string, password: string) => {
  cy.request({
    method: 'POST',
    url: '/api/init-login',
    headers: {
      'app-version': Cypress.expose('version')
    },
    body: {
      username: username,
      password: password
    },
    failOnStatusCode: false
  });
});

// 2
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
// newSessionId: the id the session a login opens should get, as the browser chooses it (#2151).
Cypress.Commands.add('loginAPI', (username: string, password:string, newSessionId?: string) => {
  cy.request({
    method: 'POST',
    url: '/api/login',
    headers: {
      'app-version': Cypress.expose('version')
    },
    body: {
      username: `${username}`,
      password: `${password}`,
      ...(newSessionId ? { newSessionId } : {})
    },
    failOnStatusCode: false
  });
});

// 2a: token rotation. The session goes on under a new pair, the old refresh token is spent. This
// is what makes a session "resumable" -- the property the session status is read from (#1615).
Cypress.Commands.add('refreshTokenAPI', (refreshToken: string) => {
  cy.request({
    method: 'POST',
    url: '/api/refresh',
    headers: {
      'app-version': Cypress.expose('version')
    },
    body: { refreshToken },
    failOnStatusCode: false
  });
});

// 2b: ends the one session the refresh token belongs to, not every session of the user.
Cypress.Commands.add('logoutAPI', (token: string, refreshToken: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'POST',
    url: '/api/logout',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: { refreshToken },
    failOnStatusCode: false
  });
});

// 2c: the logout of a browser whose access token has expired, with nothing but its refresh token.
Cypress.Commands.add('logoutSilentAPI', (refreshToken: string) => {
  cy.request({
    method: 'POST',
    url: '/api/logout-silent',
    headers: {
      'app-version': Cypress.expose('version')
    },
    body: { refreshToken },
    failOnStatusCode: false
  });
});

// 3
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getUserIdAPI', (token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/auth-data',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 4
Cypress.Commands.add('updatePasswordAPI', (token: string, oldPass: string, newPass:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: '/api/password',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      oldPassword: oldPass,
      newPassword: newPass
    },
    failOnStatusCode: false
  });
});

// 5
Cypress.Commands.add('loginWithKeycloakAPI', (user:UserData) => {
  cy.request({
    method: 'POST',
    url: '/api/keycloak-login',
    headers: {
      'app-version': Cypress.expose('version')
    },
    body: {
      description: '',
      email: `${user.username}@hu-berlin.com`,
      firstName: `${user.username}`,
      identity: `${user.username}`,
      isAdmin: `${user.isAdmin}`,
      issuer: 'https://www.iqb-login.de/realms/iqb',
      lastName: `${user.username}`,
      name: `${user.username}`,
      password: ''
    },
    failOnStatusCode: false
  });
});

// 6
Cypress.Commands.add('createUserAPI', (userData:UserData, token:string) => {
  const authorization = `bearer ${token}`;
  const isAdmin = userData.isAdmin;
  cy.request({
    method: 'POST',
    url: '/api/users',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      name: `${userData.username}`,
      password: `${userData.password}`,
      isAdmin: isAdmin,
      ...(userData.lastName && { lastName: userData.lastName }),
      ...(userData.firstName && { firstName: userData.firstName })
    },
    failOnStatusCode: false
  });
});

// 7
Cypress.Commands.add('getUsersAPI',
  (token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'GET',
      url: '/api/users',
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      failOnStatusCode: false
    });
  });

// 8
Cypress.Commands.add('getUsersFullAPI',
  (full: boolean, token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'GET',
      url: `/api/users?full=${full}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      failOnStatusCode: false
    });
  });

// 9: a password sent along ends every session of the user (#1901)
Cypress.Commands.add('updateUserAPI',
  (id: string, user:UserData, credentials: boolean, token:string, password?: string) => {
    const authorization = `bearer ${token}`;
    const nu = parseInt(`${Cypress.expose(`id_${user.username}`)}`, 10);
    cy.request({
      method: 'PATCH',
      url: `/api/users/${id}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: {
        id: nu,
        isAdmin: credentials,
        ...(password ? { password } : {})
      },
      failOnStatusCode: false
    });
  });

// 9a: ends one session of a user, whatever its state (#2508).
Cypress.Commands.add('deleteSessionAPI', (userId: string, sessionId: string, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'DELETE',
    url: `/api/users/${userId}/sessions/${sessionId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 9b: clears every orphaned session of one user and answers how many rows went.
Cypress.Commands.add('deleteOrphanedSessionsAPI', (userId: string, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'DELETE',
    url: `/api/users/${userId}/orphaned-sessions`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 10
Cypress.Commands.add('createGroupAPI', (group:GroupData, token:string, settings?: unknown) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'POST',
    url: '/api/workspace-groups',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      name: `${group.name}`,
      ...(settings === undefined ? {} : { settings })
    },
    failOnStatusCode: false
  });
});

// 12
Cypress.Commands.add('getWsGroupsAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/workspace-groups',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 13
Cypress.Commands.add('updateGroupAPI', (groupId:string, newGroupName: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspace-groups/${groupId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      id: groupId,
      name: newGroupName
    },
    failOnStatusCode: false
  });
});

// 14
Cypress.Commands.add('setAdminsOfGroupAPI', (userIds: string[], groupId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspace-groups/${groupId}/admins`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: userIds,
    failOnStatusCode: false
  });
});

// 15
Cypress.Commands.add('getAdminOfGroupAPI', (groupId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspace-groups/${groupId}/admins`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 16
// `extra` adds fields to the body that the route must not take over (#2029)
Cypress.Commands.add('createWsAPI', (groupId: string, ws:WsData, token:string, extra?: object) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'POST',
    url: `/api/workspace-groups/${groupId}/workspaces`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      ...extra,
      name: `${ws.name}`
    },
    failOnStatusCode: false
  });
});

// 17
Cypress.Commands.add('moveWsAPI', (ws: string | string[], newGroup: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: '/api/workspaces/group-id',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      ids: (Array.isArray(ws) ? ws : [ws]).map(id => `${id}`),
      targetId: `${newGroup}`
    },
    failOnStatusCode: false
  });
});

// 19
Cypress.Commands.add('updateUsersOfWsAPI', (wsId:string, level:AccessLevel,
                                            userId: string, token:string) => {
  // TODO use a string list as parameters instead of a string for userId
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/access`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: [
      {
        accessLevel: level,
        id: userId
      }
    ],
    failOnStatusCode: false
  });
});

// 19a
Cypress.Commands.add(
  'updateUserListOfWsAPI',
  (wsId: string, l: AccessUser[], token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'PATCH',
      url: `/api/workspaces/${wsId}/access`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: [
        {
          accessLevel: l[0].access,
          id: `${l[0].id}`
        },
        {
          accessLevel: l[1].access,
          id: `${l[1].id}`
        }
      ],
      failOnStatusCode: false
    });
  }
);

// 20
Cypress.Commands.add('getUsersOfWsAPI', (wsId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/access`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 21
Cypress.Commands.add('getWsByGroupAPI',
  (id:string, token:string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'GET',
      url: `/api/workspace-groups/${id}/workspaces`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      failOnStatusCode: false
    });
  });

// 22: a widget only with types ['WIDGET'] -- the API turns away a module of a type it was not offered
Cypress.Commands.add('addModuleAPI', (module:string, token: string, types = ['editor', 'player', 'schemer']) => {
  const authorization = `bearer ${token}`;
  cy.fixture(module, 'binary')
    .then(fileContent => {
      const formData = new FormData();
      formData.append('file', new Blob([fileContent], { type: 'html' }), module);
      cy.request({
        method: 'POST',
        url: `/api/verona-modules?${types.map(type => `type=${type}`).join('&')}`,
        headers: {
          'app-version': Cypress.expose('version'),
          'Content-Type': 'multipart/form-data',
          authorization
        },
        body: formData,
        failOnStatusCode: false
      });
    });
});

// A module of the fixtures under another version: every patch version of a minor version shares its key (#2268)
const withVersion = (html: string, version: string): string => html
  .replace(/("version"\s*:\s*")[^"]+(")/, `$1${version}$2`);

// 22a: a multipart request gets its response body back as an ArrayBuffer; it is handed on parsed, if there is one.
Cypress.Commands.add('addModuleVersionAPI', (module: string, version: string, token: string) => {
  cy.fixture(module, 'utf8').then((html: string) => {
    const formData = new FormData();
    formData.append('file', new Blob([withVersion(html, version)], { type: 'html' }), `${version}-${module}`);
    cy.request({
      method: 'POST',
      url: '/api/verona-modules?type=editor&type=player&type=schemer',
      headers: {
        'app-version': Cypress.expose('version'),
        'Content-Type': 'multipart/form-data',
        authorization: `bearer ${token}`
      },
      body: formData,
      failOnStatusCode: false
    }).then(resp => {
      const text = new TextDecoder().decode(resp.body);
      return { ...resp, body: text ? JSON.parse(text) : text };
    });
  });
});

// 22b: all at once, as a browser sends a selection of files; cy.request sends one after the other.
// Yields the statuses in the order of the versions.
Cypress.Commands.add('addModuleVersionsAtOnceAPI', (module: string, versions: string[], token: string) => {
  cy.fixture(module, 'utf8').then((html: string) => {
    const url = new URL(
      '/api/verona-modules?type=editor&type=player&type=schemer',
      Cypress.config('baseUrl') ?? undefined
    );
    const uploads = versions.map(version => {
      const formData = new FormData();
      formData.append('file', new Blob([withVersion(html, version)], { type: 'html' }), `${version}-${module}`);
      return fetch(url, {
        method: 'POST',
        headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${token}` },
        body: formData
      }).then(response => response.status);
    });
    cy.wrap(Promise.all(uploads), { timeout: 60000 });
  });
});

// 23
Cypress.Commands.add('getModulesAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/verona-modules',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 24
Cypress.Commands.add('getModuleAPI', (module:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/verona-modules/${module}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 24a: the address of a module's help (#2526)
Cypress.Commands.add('setModuleHelpUrlAPI', (key: string, helpUrl: string | null, token: string) => {
  cy.request({
    method: 'PATCH',
    url: `/api/verona-modules/${encodeURIComponent(key)}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    body: { helpUrl },
    failOnStatusCode: false
  });
});

// 25
Cypress.Commands.add('createUnitAPI', (wsId:string, unit: UnitData, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'POST',
    url: `/api/workspaces/${wsId}/units`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      key: `${unit.shortname}`,
      name: `${unit.name}`,
      groupName: `${unit.group}`,
      ...(unit.player && { player: unit.player }),
      ...(unit.editor && { editor: unit.editor })
    },
    failOnStatusCode: false
  });
});

// 27
Cypress.Commands.add('updateWsSettingsAPI', (wsId:string, ws: WsSettings, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/settings`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      defaultEditor: ws.defaultEditor,
      defaultPlayer: ws.defaultPlayer,
      defaultSchemer: ws.defaultSchemer,
      unitGroups: ws.unitGroups,
      stableModulesOnly: ws.stableModulesOnly,
      unitMDProfile: ws.unitMDProfile,
      itemMDProfile: ws.itemMDProfile,
      hiddenRoutes: ws.hiddenRoutes
    },
    failOnStatusCode: false
  });
});

// 28
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getWsNormalAPI', (wsId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 29
Cypress.Commands.add('getUsersByWsAPI', (wsId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/users`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 35
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getUnitPropertiesAPI', (wsId:string, unitId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/${unitId}/properties`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 36
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add(
  'updateUnitPropertiesAPI',
  (wsId: string, unitId: string, entry: DefinitionUnit, token: string) => {
    const authorization = `bearer ${token}`;
    const nu = parseInt(`${unitId}`, 10);
    requestUnderUnitLock({
      method: 'PATCH',
      url: `/api/workspaces/${wsId}/units/${unitId}/properties`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: {
        id: nu,
        groupName: entry.groupName
      },
      failOnStatusCode: false
    });
  }
);

// 37
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getUnitsByWsAPI', (wsId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// The units as the frontend lists them in the workspace, with where each was submitted from and to
Cypress.Commands.add('getUnitsWithSubmissionsAPI', (wsId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units`,
    qs: { targetWorkspaceId: wsId },
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// The workspace as a user sees it, with their access level -- what the frontend loads to open it
Cypress.Commands.add('getUserWorkspaceAPI', (wsId:string, userId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/users/${userId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 38
Cypress.Commands.add('moveToAPI', (wsOriginId:string, wsDestinyId: string, unitId:string, token:string) => {
  // TO DO replace the unitId by an array of Ids
  const authorization = `bearer ${token}`;
  const nu = parseInt(`${wsDestinyId}`, 10);
  const unitIdNumber = parseInt(`${unitId}`, 10);
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsOriginId}/units/workspace-id`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      targetId: nu,
      ids: [unitIdNumber]
    },
    failOnStatusCode: false
  });
});

// 39
Cypress.Commands.add('renameWsAPI', (wsId:string, wsName:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/name`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      name: `${wsName}`
    },
    failOnStatusCode: false
  });
});

// 40
Cypress.Commands.add('copyToAPI', (wsDestinationId:string, copyUnit:CopyUnit, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'POST',
    url: `/api/workspaces/${wsDestinationId}/units`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      createFrom: copyUnit.createFrom,
      groupName: copyUnit.groupName,
      key: copyUnit.key,
      name: copyUnit.name
    },
    failOnStatusCode: false
  });
});

// 41
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getGroupsOfWsAPI', (wsId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/groups`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 42
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('updateGroupNameOfWsAPI', (wsId: string, groupName: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/group-name`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      groupName: groupName
    },
    failOnStatusCode: false
  });
});

// 43
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getUnitSchemeAPI', (unitId: string, wsId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/${unitId}/scheme`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// Saves a variable list the way the editor does, with an empty definition beside it
Cypress.Commands.add(
  'updateUnitVariablesAPI',
  // withDefinition false sends the variables alone, as a script may (#2479)
  (unitId: string, wsId: string, variables: Record<string, unknown>[], token: string, withDefinition = true) => {
    const authorization = `bearer ${token}`;
    requestUnderUnitLock({
      method: 'PATCH',
      url: `/api/workspaces/${wsId}/units/${unitId}/definition`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: withDefinition ? { definition: '', variables } : { variables },
      failOnStatusCode: false
    });
  }
);

// The unit import of importUnitsAPI and uploadUnitFilesAPI. A multipart request gets its response
// body back as an ArrayBuffer; it is handed on parsed, as the import report.
function postUnitFiles(wsId: string, formData: FormData, token: string) {
  return cy.request({
    method: 'POST',
    url: `/api/workspaces/${wsId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      'content-type': 'multipart/form-data',
      authorization: `bearer ${token}`
    },
    body: formData,
    failOnStatusCode: false
  }).then(resp => ({ ...resp, body: JSON.parse(new TextDecoder().decode(resp.body)) }));
}

// Uploads fixture files side by side and unzipped, e.g. a unit XML or JSON index with its definition
Cypress.Commands.add('uploadUnitFilesAPI', (wsId: string, fixtures: string[], token: string) => {
  const formData = new FormData();
  fixtures.forEach(fixture => {
    cy.fixture(fixture, 'binary').then(content => {
      // the import tells a unit XML and a JSON unit index by the type a browser sends with them
      let mimeType = 'application/octet-stream';
      if (fixture.endsWith('.xml')) mimeType = 'text/xml';
      if (fixture.endsWith('.json')) mimeType = 'application/json';
      formData.append('files', Cypress.Blob.binaryStringToBlob(content, mimeType), fixture.split('/').pop());
    });
  });
  cy.then(() => postUnitFiles(wsId, formData, token));
});

// 44
// With dependencies, what the editor reports the unit needs to be played and edited (#2198); with a
// definition type, the format the editor reports it in (#2199)
Cypress.Commands.add('updateUnitDefinitionAPI', (
  unitId: string,
  wsId: string,
  token: string,
  dependencies?: Record<'dependenciesToPlay' | 'dependenciesToEdit', { id: string; type: string }[]>,
  definitionType?: string
) => {
  const authorization = `bearer ${token}`;

  requestUnderUnitLock({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/units/${unitId}/definition`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      definition: {
        type: 'aspect-unit-definition',
        stateVariables: [],
        enableSectionNumbering: true,
        sectionNumberingPosition: 'left',
        showUnitNavNext: false,
        version: '4.9.0',
        pages: [
          {
            sections: [
              {
                elements: [
                  {
                    isRelevantForPresentationComplete: true,
                    id: 'text_1',
                    alias: 'text_1',
                    dimensions: {
                      width: 180,
                      height: 98,
                      isWidthFixed: false,
                      isHeightFixed: false,
                      minWidth: null,
                      maxWidth: null,
                      minHeight: null,
                      maxHeight: null
                    },
                    position: {
                      xPosition: 0,
                      yPosition: 0,
                      gridColumn: 1,
                      gridColumnRange: 1,
                      gridRow: 1,
                      gridRowRange: 1,
                      marginLeft: {
                        value: 0,
                        unit: 'px'
                      },
                      marginRight: {
                        value: 0,
                        unit: 'px'
                      },
                      marginTop: {
                        value: 0,
                        unit: 'px'
                      },
                      marginBottom: {
                        value: 0,
                        unit: 'px'
                      },
                      zIndex: 0
                    },
                    styling: {
                      backgroundColor: 'transparent',
                      fontColor: '#000000',
                      font: 'NunitoSans',
                      fontSize: 20,
                      bold: false,
                      italic: false,
                      underline: false,
                      lineHeight: 135
                    },
                    type: 'text',
                    text: '<p>Wie viele Monde hat Jupiter?</p>',
                    markingMode: 'selection',
                    markingPanels: [],
                    highlightableOrange: false,
                    highlightableTurquoise: false,
                    highlightableYellow: false,
                    hasSelectionPopup: false,
                    columnCount: 1
                  },
                  {
                    isRelevantForPresentationComplete: true,
                    id: 'text-area_1',
                    alias: 'text-area_1',
                    dimensions: {
                      width: 230,
                      height: 132,
                      isWidthFixed: false,
                      isHeightFixed: false,
                      minWidth: null,
                      maxWidth: null,
                      minHeight: null,
                      maxHeight: null
                    },
                    position: {
                      xPosition: 0,
                      yPosition: 0,
                      gridColumn: 1,
                      gridColumnRange: 1,
                      gridRow: 2,
                      gridRowRange: 1,
                      marginLeft: {
                        value: 0,
                        unit: 'px'
                      },
                      marginRight: {
                        value: 0,
                        unit: 'px'
                      },
                      marginTop: {
                        value: 0,
                        unit: 'px'
                      },
                      marginBottom: {
                        value: 0,
                        unit: 'px'
                      },
                      zIndex: 0
                    },
                    styling: {
                      backgroundColor: 'transparent',
                      fontColor: '#000000',
                      font: 'NunitoSans',
                      fontSize: 20,
                      bold: false,
                      italic: false,
                      underline: false,
                      lineHeight: 135
                    },
                    label: '',
                    value: 'Jupiter hat ... Monde',
                    required: false,
                    requiredWarnMessage: 'Eingabe erforderlich',
                    readOnly: false,
                    inputAssistancePreset: null,
                    inputAssistanceCustomKeys: '',
                    inputAssistancePosition: 'floating',
                    inputAssistanceFloatingStartPosition: 'startBottom',
                    restrictedToInputAssistanceChars: false,
                    hasArrowKeys: false,
                    hasBackspaceKey: false,
                    showSoftwareKeyboard: true,
                    addInputAssistanceToKeyboard: true,
                    hideNativeKeyboard: true,
                    type: 'text-area',
                    appearance: 'outline',
                    resizeEnabled: false,
                    hasDynamicRowCount: false,
                    hasAutoHeight: false,
                    rowCount: 3,
                    expectedCharactersCount: 300,
                    hasReturnKey: false,
                    hasKeyboardIcon: false
                  }
                ],
                height: 400,
                backgroundColor: '#ffffff',
                dynamicPositioning: true,
                autoColumnSize: true,
                autoRowSize: true,
                gridColumnSizes: [
                  {
                    value: 1,
                    unit: 'fr'
                  }
                ],
                gridRowSizes: [
                  {
                    value: 1,
                    unit: 'fr'
                  }
                ],
                visibilityDelay: 0,
                animatedVisibility: false,
                enableReHide: false,
                logicalConnectiveOfRules: 'disjunction',
                visibilityRules: [],
                ignoreNumbering: false
              },
              {
                elements: [
                  {
                    isRelevantForPresentationComplete: true,
                    id: 'text_1744012056375_1',
                    alias: 'text_2',
                    position: {
                      xPosition: 0,
                      yPosition: 0,
                      gridColumn: 1,
                      gridColumnRange: 1,
                      gridRow: 1,
                      gridRowRange: 1,
                      marginLeft: {
                        value: 0,
                        unit: 'px'
                      },
                      marginRight: {
                        value: 0,
                        unit: 'px'
                      },
                      marginTop: {
                        value: 0,
                        unit: 'px'
                      },
                      marginBottom: {
                        value: 10,
                        unit: 'px'
                      },
                      zIndex: 0
                    },
                    dimensions: {
                      width: 180,
                      height: 98,
                      isWidthFixed: false,
                      isHeightFixed: false,
                      minWidth: null,
                      maxWidth: null,
                      minHeight: null,
                      maxHeight: null
                    },
                    type: 'text',
                    text: 'Wie viele Trabanten hat Neptuni?',
                    markingMode: 'selection',
                    markingPanels: [],
                    highlightableOrange: false,
                    highlightableTurquoise: false,
                    highlightableYellow: false,
                    hasSelectionPopup: false,
                    columnCount: 1,
                    styling: {
                      backgroundColor: 'transparent',
                      fontColor: '#000000',
                      font: 'NunitoSans',
                      fontSize: 20,
                      bold: false,
                      italic: false,
                      underline: false,
                      lineHeight: 135
                    }
                  },
                  {
                    isRelevantForPresentationComplete: true,
                    id: 'radio_1744012095680_1',
                    alias: 'radio_1',
                    position: {
                      xPosition: 0,
                      yPosition: 0,
                      gridColumn: 1,
                      gridColumnRange: 1,
                      gridRow: 2,
                      gridRowRange: 1,
                      marginLeft: {
                        value: 0,
                        unit: 'px'
                      },
                      marginRight: {
                        value: 0,
                        unit: 'px'
                      },
                      marginTop: {
                        value: 0,
                        unit: 'px'
                      },
                      marginBottom: {
                        value: 0,
                        unit: 'px'
                      },
                      zIndex: 0
                    },
                    dimensions: {
                      width: 180,
                      height: 100,
                      isWidthFixed: false,
                      isHeightFixed: false,
                      minWidth: null,
                      maxWidth: null,
                      minHeight: null,
                      maxHeight: null
                    },
                    label: '',
                    value: null,
                    required: false,
                    requiredWarnMessage: 'Eingabe erforderlich',
                    readOnly: false,
                    type: 'radio',
                    options: [
                      {
                        text: '1 Trabant'
                      },
                      {
                        text: '0 Trabant'
                      },
                      {
                        text: '16 Trabanten'
                      }
                    ],
                    alignment: 'column',
                    strikeOtherOptions: false,
                    styling: {
                      backgroundColor: 'transparent',
                      fontColor: '#000000',
                      font: 'NunitoSans',
                      fontSize: 20,
                      bold: false,
                      italic: false,
                      underline: false,
                      lineHeight: 135
                    }
                  }
                ],
                height: 400,
                backgroundColor: '#ffffff',
                dynamicPositioning: true,
                autoColumnSize: true,
                autoRowSize: true,
                gridColumnSizes: [
                  {
                    value: 1,
                    unit: 'fr'
                  }
                ],
                gridRowSizes: [
                  {
                    value: 1,
                    unit: 'fr'
                  }
                ],
                visibilityDelay: 0,
                animatedVisibility: false,
                enableReHide: false,
                logicalConnectiveOfRules: 'disjunction',
                visibilityRules: [],
                ignoreNumbering: false
              }
            ],
            hasMaxWidth: true,
            maxWidth: 750,
            margin: 30,
            backgroundColor: '#ffffff',
            alwaysVisible: false,
            alwaysVisiblePagePosition: 'left',
            alwaysVisibleAspectRatio: 50
          }
        ]
      },
      variables: [
        {
          alias: 'text_1',
          format: '',
          id: 'text_1',
          multiple: false,
          nullable: false,
          page: '',
          type: 'no-value',
          valuePositionLabels: [],
          values: [],
          valuesComplete: false
        },
        {
          alias: 'text-area_1',
          format: '',
          id: 'text-area_1',
          multiple: false,
          nullable: false,
          page: '',
          type: 'string',
          valuePositionLabels: [],
          values: [],
          valuesComplete: false
        },
        {
          alias: 'text_2',
          format: '',
          id: 'text_1744012056375_1',
          multiple: false,
          nullable: false,
          page: '',
          type: 'no-value',
          valuePositionLabels: [],
          values: [],
          valuesComplete: false
        },
        {
          alias: 'radio_1',
          format: '',
          id: 'radio_1744012095680_1',
          multiple: false,
          nullable: false,
          page: '',
          type: 'integer',
          valuePositionLabels: [],
          values: [
            {
              label: '1 Trabant',
              value: '1'
            },
            {
              label: '0 Trabant',
              value: '2'
            },
            {
              label: '16 Trabanten',
              value: '3'
            }
          ],
          valuesComplete: true
        }
      ],
      ...dependencies,
      ...(definitionType && { definitionType })
    },
    failOnStatusCode: false
  });
});

// 45
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getUnitDefinitionAPI', (unitId: string, wsId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/${unitId}/definition`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 45a
// Whether the unit has a definition, and its format -- without the definition (#2135)
Cypress.Commands.add('getUnitDefinitionSummaryAPI', (unitId: string, wsId: string, token: string) => {
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/${unitId}/definition-summary`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    failOnStatusCode: false
  });
});

// 46
// Without a scheme of the spec's own, the fixed scheme1 below
Cypress.Commands.add('updateUnitSchemeAPI', (unitId: string, wsId: string, token:string, scheme?: string) => {
  const authorization = `bearer ${token}`;

  const scheme1 = JSON.stringify({
    variableCodings: [
      {
        id: 'text-area_1',
        alias: 'text-area_1',
        label: '',
        sourceType: 'BASE',
        sourceParameters: {
          solverExpression: '',
          processing: []
        },
        deriveSources: [],
        processing: [],
        fragmenting: '',
        manualInstruction: '',
        codeModel: 'NONE',
        codes: [
          {
            id: 1,
            type: 'FULL_CREDIT',
            label: '',
            score: 1,
            ruleSetOperatorAnd: false,
            ruleSets: [
              {
                ruleOperatorAnd: true,
                rules: [
                  {
                    method: 'MATCH',
                    parameters: [
                      'Jupiter hat 92 Monde.'
                    ]
                  }
                ]
              }
            ],
            manualInstruction: ''
          },
          {
            id: 0,
            type: 'RESIDUAL',
            label: '',
            score: 0,
            ruleSetOperatorAnd: false,
            ruleSets: [],
            manualInstruction: '<p>\\n Alle anderen Antworten \\n </p>'
          }
        ]
      },
      {
        id: 'text_1',
        alias: 'text_1',
        label: '',
        sourceType: 'BASE_NO_VALUE',
        sourceParameters: {
          solverExpression: '',
          processing: []
        },
        deriveSources: [],
        processing: [],
        fragmenting: '',
        manualInstruction: '',
        codeModel: 'NONE',
        codes: []
      },
      {
        id: 'text_1744012056375_1',
        alias: 'text_2',
        label: '',
        sourceType: 'BASE_NO_VALUE',
        sourceParameters: {
          solverExpression: '',
          processing: []
        },
        deriveSources: [],
        processing: [],
        fragmenting: '',
        manualInstruction: '',
        codeModel: 'NONE',
        codes: []
      },
      {
        id: 'radio_1744012095680_1',
        alias: 'radio_1',
        label: '',
        sourceType: 'BASE',
        sourceParameters: {
          solverExpression: '',
          processing: []
        },
        deriveSources: [],
        processing: [],
        fragmenting: '',
        manualInstruction: '',
        codeModel: 'NONE',
        codes: [
          {
            id: 1,
            type: 'FULL_CREDIT',
            label: '',
            score: 1,
            ruleSetOperatorAnd: true,
            ruleSets: [
              {
                ruleOperatorAnd: false,
                rules: [
                  {
                    method: 'MATCH',
                    parameters: [
                      '3'
                    ]
                  }
                ]
              }
            ],
            manualInstruction: ''
          },
          {
            id: 0,
            type: 'RESIDUAL_AUTO',
            label: '',
            score: 0,
            ruleSetOperatorAnd: true,
            ruleSets: [],
            manualInstruction: ''
          }
        ]
      }
    ],
    version: '3.0'
  });
  requestUnderUnitLock({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/units/${unitId}/scheme`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      scheme: scheme ?? scheme1,
      schemeType: 'iqb@3.0'
    },
    failOnStatusCode: false
  });
});

// 47
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('generateMetadataReportAPI', (wsId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/properties`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 48
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getWsSchemeAPI', (wsId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/scheme`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 49
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getWsCodingBookAPI', (ids: string[], wsId: string, token:string) => {
  const authorization = `bearer ${token}`;
  const parameters = ['format', 'missingsProfile', 'generalInstructions',
    'onlyManual', 'closed', 'derived', 'showScore', 'codeLabelToUpper', 'hideItemVarRelation', 'hasOnlyVarsWithCodes'];
  const values = ['docx', true, true, true,
    true, true, true, true, true, true, true];
  const qp = buildQueryParametersComplex(parameters, values, ids);
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/coding-book${qp}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 50
Cypress.Commands.add('updateGroupPropertiesAPI', (groupId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspace-groups/${groupId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      id: `${groupId}`,
      settings: {
        profiles: [
          {
            id: `${Cypress.expose('profile1')}`,
            label: `${Cypress.expose('label1')}`
          },
          {
            id: `${Cypress.expose('profile2')}`,
            label: `${Cypress.expose('label2')}`
          }],
        states: [
          {
            id: 1,
            color: '#a51d2d',
            label: 'Initial'
          },
          {
            id: 2,
            color: '#edb211',
            label: 'Finale'
          }]
      }
    },
    failOnStatusCode: false
  });
});

// 50a: the settings as given, to send what the interface never would
Cypress.Commands.add('updateGroupSettingsAPI', (groupId: string, settings: unknown, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspace-groups/${groupId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      id: `${groupId}`,
      settings
    },
    failOnStatusCode: false
  });
});

// 51
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('getGroupPropertiesAPI', (groupId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspace-groups/${groupId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 52
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('updateUnitStateAPI', (wsId: string, unitId: string, state: string, token:string) => {
  const authorization = `bearer ${token}`;
  const nu = parseInt(`${unitId}`, 10);
  requestUnderUnitLock({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/units/${unitId}/properties`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      id: nu,
      state: `${state}`
    },
    failOnStatusCode: false
  });
});

// 53
Cypress.Commands.add('getUnitMetadataAPI', (wsId: string, unitId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/${unitId}/metadata`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 54
Cypress.Commands.add('dropboxWsAPI', (wsId: string, wsDe: string, token:string) => {
  const authorization = `bearer ${token}`;
  const nu = parseInt(`${wsDe}`, 10);
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/drop-box`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      dropBoxId: nu
    },
    failOnStatusCode: false
  });
});

// 55
Cypress.Commands.add('submitUnitsAPI', (wsId: string, wsDe: string, unit:string, token:string) => {
  const authorization = `bearer ${token}`;
  const nu = parseInt(`${wsDe}`, 10);
  const unitNumber = parseInt(`${unit}`, 10);
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/units/drop-box-history`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      ids: [unitNumber],
      ...(wsDe !== '' ? { targetId: nu } : {})
    },
    failOnStatusCode: false
  });
});

// 56
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('postCommentAPI', (wsId: string, unitId: string, comment: CommentData, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'POST',
    url: `/api/workspaces/${wsId}/units/${unitId}/comments`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      body: `${comment.body}`,
      userName: `${comment.userName}`,
      userId: `${comment.userId}`,
      unitId: `${comment.unitId}`,
      ...(comment.parentId ? { parentId: comment.parentId } : {})
    },
    failOnStatusCode: false
  });
});

// 57
Cypress.Commands.add('getCommentsAPI', (wsId: string, unitId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/${unitId}/comments`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 58
Cypress.Commands.add('updateCommentTimeAPI', (wsId: string, unitId: string, comment: CommentData, token:string) => {
  const authorization = `bearer ${token}`;
  const now = new Date();
  const nu = parseInt(`${comment.userId}`, 10);
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/units/${unitId}/comments/`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      userId: nu,
      lastSeenCommentChangedAt: now
    },
    failOnStatusCode: false
  });
});

// 59
Cypress.Commands.add('getCommentTimeAPI', (wsId: string, unitId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/${unitId}/comments/last-seen`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 60
Cypress.Commands.add('updateCommentAPI',
  (wsId: string, unitId: string, commentId:string, comment: CommentData, token:string) => {
    const authorization = `bearer ${token}`;
    const nu = parseInt(`${comment.userId}`, 10);
    cy.request({
      method: 'PATCH',
      url: `/api/workspaces/${wsId}/units/${unitId}/comments/${commentId}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: {
        body: `${comment.body}`,
        userId: nu
      },
      failOnStatusCode: false
    });
  });

// 61
Cypress.Commands.add('deleteCommentAPI',
  (wsId: string, unitId: string, commentId:string, token:string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'DELETE',
      url: `/api/workspaces/${wsId}/units/${unitId}/comments/${commentId}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      failOnStatusCode: false
    });
  });

// 61a
Cypress.Commands.add('patchCommentVisibilityAPI',
  (wsId: string, unitId: string, commentId: string, hidden: boolean, userId: string, token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'PATCH',
      url: `/api/workspaces/${wsId}/units/${unitId}/comments/${commentId}/hidden`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: {
        hidden,
        userId: parseInt(userId, 10)
      },
      failOnStatusCode: false
    });
  });

// Any request below /api/workspaces, for routes that need nothing but the call itself (#1775)
// A change of a unit is sent under its edit lock (#2384), see requestUnderUnitLock.
Cypress.Commands.add('requestWorkspaceAPI',
  (method: string, path: string, token: string, body?: object) => {
    const authorization = `bearer ${token}`;
    requestUnderUnitLock({
      method,
      url: `/api/workspaces/${path}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      ...(body ? { body } : {}),
      failOnStatusCode: false
    });
  });

// 61b: a vote on a comment in a workspace: 'up', 'down' or null to take it back
Cypress.Commands.add('voteCommentAPI',
  (wsId: string, unitId: string, commentId: string, vote: 'up' | 'down' | null, token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'POST',
      url: `/api/workspaces/${wsId}/units/${unitId}/comments/${commentId}/vote`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: { vote },
      failOnStatusCode: false
    });
  });

// 61c
Cypress.Commands.add('getCommentVotersAPI',
  (wsId: string, unitId: string, commentId: string, token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'GET',
      url: `/api/workspaces/${wsId}/units/${unitId}/comments/${commentId}/votes`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      failOnStatusCode: false
    });
  });

// 61d
Cypress.Commands.add('patchCommentItemsAPI',
  (wsId: string, unitId: string, commentId: string, unitItemUuids: string[], token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'PATCH',
      url: `/api/workspaces/${wsId}/units/${unitId}/comments/${commentId}/items`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: { unitItemUuids },
      failOnStatusCode: false
    });
  });

// 19b: the whole user list of a workspace, however many. updateUserListOfWsAPI takes exactly two.
Cypress.Commands.add('setUsersOfWsAPI', (wsId: string, users: AccessUser[], token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/access`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: users.map(user => ({ accessLevel: user.access, id: user.id })),
    failOnStatusCode: false
  });
});

// 62
Cypress.Commands.add('addReviewAPI', (wsId:string, reviewName: string, token:string) => {
  const authorization = `bearer ${token}`;
  const nu = parseInt(`${wsId}`, 10);
  cy.request({
    method: 'POST',
    url: `/api/workspaces/${wsId}/reviews/`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      name: `${reviewName}`,
      workspaceId: nu
    },
    failOnStatusCode: false
  });
});

// 63
Cypress.Commands.add('getReviewAPI', (wsId:string, reviewId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/reviews/${reviewId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 64
Cypress.Commands.add('updateReviewAPI', (wsId:string, review: ReviewData, token:string) => {
  const authorization = `bearer ${token}`;
  const nu = parseInt(`${review.id}`, 10);
  if (review.units) {
    cy.request({
      method: 'PATCH',
      url: `/api/workspaces/${wsId}/reviews/${review.id}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: {
        id: nu,
        link: review.link,
        name: review.name,
        settings: {
          reviewConfig: {
            canComment: true,
            showCoding: true,
            showMetadata: true,
            showOthersComments: true
          }
        },
        units: review.units
      },
      failOnStatusCode: false
    });
  }
});

// 64a: the password of a review, which updateReviewAPI does not send. A review login authenticates
// with the link as the user name and this password (see LocalStrategy), and the token it hands back
// carries the review -- the only way to reach the review side of ReviewGuard from a test.
Cypress.Commands.add('setReviewPasswordAPI', (wsId: string, review: ReviewData, password: string, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspaces/${wsId}/reviews/${review.id}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      id: review.id,
      link: review.link,
      name: review.name,
      password: password
    },
    failOnStatusCode: false
  });
});

// 65
Cypress.Commands.add('getAllReviewAPI', (wsId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/reviews`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 66
Cypress.Commands.add('getReviewWindowAPI', (reviewId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `api/reviews/${reviewId}/`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// The review as a reviewer opens it: GET /api/reviews/{review_id}, with the units of its navigation
Cypress.Commands.add('getReviewAsReviewerAPI', (reviewId: string, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/reviews/${reviewId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// A vote on a comment in a review: 'up', 'down' or null to take it back
Cypress.Commands.add(
  'voteCommentReviewAPI',
  (reviewId: string, unitId: string, commentId: string, vote: 'up' | 'down' | null, token: string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'POST',
      url: `/api/reviews/${reviewId}/units/${unitId}/comments/${commentId}/vote`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: { vote },
      failOnStatusCode: false
    });
  }
);

// 67
Cypress.Commands.add('getReviewPropertiesAPI', (reviewId:string, unitId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/reviews/${reviewId}/units/${unitId}/properties`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 68
Cypress.Commands.add('getReviewDefinitionAPI', (reviewId:string, unitId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/reviews/${reviewId}/units/${unitId}/definition`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 69
Cypress.Commands.add('getReviewSchemeAPI', (reviewId:string, unitId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/reviews/${reviewId}/units/${unitId}/scheme`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 70
Cypress.Commands.add('createCommentReviewAPI', (reviewId:string, unitId: string, cd: CommentData, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'POST',
    url: `/api/reviews/${reviewId}/units/${unitId}/comments`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      body: cd.body,
      parentId: cd.parentId,
      unitId: cd.unitId,
      userId: cd.userId,
      userName: cd.userName
    },
    failOnStatusCode: false
  });
});

// 71
Cypress.Commands.add('getCommentReviewAPI', (reviewId:string, unitId: string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/reviews/${reviewId}/units/${unitId}/comments`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 72
Cypress.Commands.add('updateCommentReviewAPI',
  (reviewId:string, unitId: string, commentId: string, c:CommentData, token:string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'PATCH',
      url: `/api/reviews/${reviewId}/units/${unitId}/comments/${commentId}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      body: {
        body: c.body,
        userId: c.userId
      },
      failOnStatusCode: false
    });
  });

// 73
Cypress.Commands.add('deleteCommentReviewAPI',
  (reviewId:string, unitId: string, commentId: string, token:string) => {
    const authorization = `bearer ${token}`;
    cy.request({
      method: 'DELETE',
      url: `/api/reviews/${reviewId}/units/${unitId}/comments/${commentId}`,
      headers: {
        'app-version': Cypress.expose('version'),
        authorization
      },
      failOnStatusCode: false
    });
  });

// 74
Cypress.Commands.add('deleteReviewAPI', (wsId:string, reviewId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'DELETE',
    url: `/api/workspaces/${wsId}/reviews/${reviewId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 75
Cypress.Commands.add('getWsForUserAPI', (wsId:string, userId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/users/${userId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 76
Cypress.Commands.add('getReportAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/workspace-groups/report',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 77
Cypress.Commands.add('getGroupReportAPI', (groupId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspace-groups/${groupId}/report`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 78
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('downloadWsUnitsAPI', (wsId:string, downloadQuery:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}?download=true&settings=${downloadQuery}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 79
// the units in the body, as the studio sends them: a large selection did not fit into the query (#2333)
Cypress.Commands.add('deleteUnitsAPI', (ids:string[], wsId:string, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'DELETE',
    url: `/api/workspaces/${wsId}/units`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: { ids },
    failOnStatusCode: false
  });
});

// 80
Cypress.Commands.add('getMyData', (token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/my-data',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 81
Cypress.Commands.add('updateMyData', (token: string, data: MyData) => {
  const authorization = `bearer ${token}`;
  const nu = parseInt(data.id, 10);
  cy.request({
    method: 'PATCH',
    url: '/api/my-data',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      id: nu,
      description: `${data.description}`,
      email: `${data.email}`,
      lastName: `${data.lastName}`,
      firstName: `${data.firstName}`,
      emailPublishApproved: false
    },
    failOnStatusCode: false
  });
});

// 82
Cypress.Commands.add('getWsByUserAPI', (groupId: string, userId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspace-groups/${groupId}/users/${userId}/workspaces`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 83
Cypress.Commands.add('updateWsByUserAPI', (userId:string, groupId: string,
                                           levels: number[], wsIds:string[], token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/workspace-groups/${groupId}/users/${userId}/workspaces`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    // one entry per workspace, with the level at the same index
    body: wsIds.map((id, i) => ({ accessLevel: levels[i], id })),
    failOnStatusCode: false
  });
});

// 84
// ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
Cypress.Commands.add('uploadUnitsAPI', (wsId: string, filename:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.fixture(filename, 'binary')
    .then(fileContent => {
      const blob = Cypress.Blob.binaryStringToBlob(fileContent, 'application/zip');
      const formData = new FormData();
      formData.append('files', blob, filename);
      cy.request({
        method: 'POST',
        url: `/api/workspaces/${wsId}`,
        headers: {
          'app-version': Cypress.expose('version'),
          'content-type': 'multipart/form-data',
          authorization
        },
        body: formData,
        failOnStatusCode: false
      });
    });
});

// The unit export kept as a binary string, so that it can be imported again as it is
Cypress.Commands.add('exportUnitsAPI', (wsId: string, downloadQuery: string, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}?download=true&settings=${downloadQuery}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    encoding: 'binary',
    failOnStatusCode: false
  });
});

// Imports a zip handed over as a binary string, as exportUnitsAPI returns it
Cypress.Commands.add('importUnitsAPI', (wsId: string, zipContent: string, token: string) => {
  const formData = new FormData();
  formData.append('files', Cypress.Blob.binaryStringToBlob(zipContent, 'application/zip'), 'export.zip');
  postUnitFiles(wsId, formData, token);
});

// Which optional export files each unit of the workspace would fill, as the export dialog asks it
Cypress.Commands.add('getUnitExportContentsAPI', (wsId: string, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/units/export-contents`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// All units, as the admin view "Aufgaben" lists and exports them
Cypress.Commands.add('getAdminUnitsAPI', (token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/units',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// All workspaces of the installation, as the admin view lists them
Cypress.Commands.add('getAdminWorkspacesAPI', (token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/workspaces',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// The items of all units, as the admin view "Unit-Items" lists them
Cypress.Commands.add('getAdminUnitItemsAPI', (token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/unit-items',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 85
Cypress.Commands.add('getGroupsByUserAPI', (userId:string, token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: `/api/users/${userId}/administered-groups`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 86
Cypress.Commands.add('updateGroupsByUserAPI', (userId:string, groupIds: string[], token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: `/api/users/${userId}/administered-groups`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      ids: groupIds
    },
    failOnStatusCode: false
  });
});

// 87
Cypress.Commands.add('deleteWsAPI', (qs:string[], token:string) => {
  const authorization = `bearer ${token}`;
  const qp = buildQueryParameters('id', qs);
  cy.request({
    method: 'DELETE',
    url: `/api/workspaces${qp}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 88
Cypress.Commands.add('deleteGroupsAPI', (qs: string[], token:string) => {
  const authorization = `bearer ${token}`;
  const qp = buildQueryParameters('id', qs);
  cy.request({
    method: 'DELETE',
    url: `/api/workspace-groups${qp}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 89
Cypress.Commands.add('deleteModulesAPI', (modules:string[], token:string) => {
  const authorization = `bearer ${token}`;
  const qp = buildQueryParameters('key', modules);
  cy.request({
    method: 'DELETE',
    url: `/api/verona-modules${qp}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// // 90
// Cypress.Commands.add('deleteUserAPI', (id: string, token: string) => {
//   const authorization = `bearer ${token}`;
//   cy.request({
//     method: 'DELETE',
//     url: '/api/admin/users/',
//     headers: {
//       'app-version': Cypress.expose('version'),
//       authorization
//     },
//     qs: {
//       id: `${id}`
//     },
//     failOnStatusCode: false
//   });
// });

// 90
Cypress.Commands.add('deleteUsersAPI', (ids: string[], token: string) => {
  const authorization = `bearer ${token}`;
  const qp = buildQueryParameters('id', ids);
  cy.request({
    method: 'DELETE',
    url: `/api/users${qp}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 100
Cypress.Commands.add('getSettingConfigAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/settings/config',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 101
Cypress.Commands.add('updateSettingConfigAPI', (token:string, hour:number) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: '/api/settings/config',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      appTitle: { de: 'IQB-Studio' },
      globalWarningText: { de: 'Warnung Achtung 2', en: 'Warning 2' },
      globalWarningExpiredHour: `${hour}`,
      globalWarningExpiredDay: new Date(),
      hasUsers: true
    },
    failOnStatusCode: false
  });
});

// 101, with a config as a frontend sends it
Cypress.Commands.add('patchSettingConfigAPI', (config: object, token: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: '/api/settings/config',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: config,
    failOnStatusCode: false
  });
});

// the effects, as the settings card saves them (#2221)
Cypress.Commands.add('patchSettingEffectsAPI', (effects: { snowfall: boolean }, token: string) => {
  cy.request({
    method: 'PATCH',
    url: '/api/settings/effects',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    body: effects,
    failOnStatusCode: false
  });
});

// what an administrator sets for the technical validation of units, so far the size levels (#2229)
Cypress.Commands.add('getSettingUnitValidationAPI', (token: string) => {
  cy.request({
    method: 'GET',
    url: '/api/settings/unit-validation',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    failOnStatusCode: false
  });
});

Cypress.Commands.add('patchSettingUnitValidationAPI', (validation: object, token: string) => {
  cy.request({
    method: 'PATCH',
    url: '/api/settings/unit-validation',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    body: validation,
    failOnStatusCode: false
  });
});

// 102
Cypress.Commands.add('getSettingLogoAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/settings/app-logo',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 103
Cypress.Commands.add('updateSettingLogoAPI', (token:string, color: string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: '/api/settings/app-logo',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: {
      data: '',
      alt: '',
      bodyBackground: `${color}`,
      boxBackground: ''
    },
    failOnStatusCode: false
  });
});

// 104
Cypress.Commands.add('getSettingUnitExportAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/settings/unit-export-config',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 105
Cypress.Commands.add('updateSettingUnitExportAPI', (token:string, unitExport: UnitExport) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: '/api/settings/unit-export-config',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    // as given: a field a stored config lacks stays out, rather than going back as "undefined"
    body: {
      unitXsdUrl: unitExport.unitXsdUrl,
      bookletXsdUrl: unitExport.bookletXsdUrl,
      testTakersXsdUrl: unitExport.testTakersXsdUrl
    },
    failOnStatusCode: false
  });
});

// 106
Cypress.Commands.add('getSettingMissingProfilesAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/settings/missings-profiles',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 107
Cypress.Commands.add('updateSettingMissingProfilesAPI', (token:string, profile:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'PATCH',
    url: '/api/settings/missings-profiles',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    body: [{
      label: 'IQB-Standard',
      missings: profile
    }],
    failOnStatusCode: false
  });
});

// 108
// The fixture may be uploaded under another file name, and with the package name it stands in for (#1358).
Cypress.Commands.add('addPackageAPI', (
  resource:string,
  token:string,
  options: { fileName?: string; packageName?: string; overwrite?: boolean } = {}
) => {
  const authorization = `bearer ${token}`;
  cy.fixture(resource, 'binary')
    .then(fileContent => {
      const blob = Cypress.Blob.binaryStringToBlob(fileContent, 'application/zip');
      const formData = new FormData();
      formData.append('resourcePackage', blob, options.fileName ?? resource);
      cy.request({
        method: 'POST',
        url: '/api/resource-packages',
        qs: {
          ...(options.packageName === undefined ? {} : { packageName: options.packageName }),
          ...(options.overwrite ? { overwrite: 'true' } : {})
        },
        headers: {
          'app-version': Cypress.expose('version'),
          'Content-Type': 'multipart/form-data',
          authorization
        },
        body: formData,
        failOnStatusCode: false
      });
    });
});

// 109
Cypress.Commands.add('getPackageAPI', (token:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'GET',
    url: '/api/resource-packages',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 110
Cypress.Commands.add('deletePackageAPI', (token:string, packageId:string) => {
  const authorization = `bearer ${token}`;
  cy.request({
    method: 'DELETE',
    url: `/api/resource-packages?id=${packageId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization
    },
    failOnStatusCode: false
  });
});

// 110a -- versions of a resource package (#1358)
Cypress.Commands.add('patchPackageNameAPI', (packageId: string, packageName: string, token: string) => {
  cy.request({
    method: 'PATCH',
    url: `/api/resource-packages/${packageId}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    body: { packageName },
    failOnStatusCode: false
  });
});

Cypress.Commands.add('getPackageDefaultsAPI', (token: string) => {
  cy.request({
    method: 'GET',
    url: '/api/resource-packages/defaults',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    failOnStatusCode: false
  });
});

Cypress.Commands.add('setPackageDefaultsAPI', (defaults: Record<string, string>, token: string) => {
  cy.request({
    method: 'PATCH',
    url: '/api/resource-packages/defaults',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    body: defaults,
    failOnStatusCode: false
  });
});

Cypress.Commands.add('getPackageGroupsAPI', (token: string) => {
  cy.request({
    method: 'GET',
    url: '/api/resource-packages/groups',
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    failOnStatusCode: false
  });
});

Cypress.Commands.add('getWsPackageNamesAPI', (wsId: string, token: string) => {
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/resource-packages`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    failOnStatusCode: false
  });
});

// a module asks for the files without a token, as from api/packages
Cypress.Commands.add('getWsPackageFileAPI', (wsId: string, path: string) => {
  cy.request({
    method: 'GET',
    url: `/api/workspaces/${wsId}/packages/${path}`,
    failOnStatusCode: false
  });
});

// A request below /api with the headers every route expects, for the commands that follow (#2239)
function requestAPI(
  method: string,
  url: string,
  token: string,
  { body, encoding }: { body?: string | object; encoding?: Cypress.Encodings } = {}
) {
  return cy.request({
    method,
    url: `/api/${url}`,
    headers: {
      'app-version': Cypress.expose('version'),
      authorization: `bearer ${token}`
    },
    ...(body === undefined ? {} : { body }),
    ...(encoding ? { encoding } : {}),
    failOnStatusCode: false
  });
}

// 111
Cypress.Commands.add('getEmailTemplateAPI', (token: string) => requestAPI('GET', 'settings/email-template', token));

// 111
Cypress.Commands.add('patchEmailTemplateAPI',
  (template: object, token: string) => requestAPI('PATCH', 'settings/email-template', token, { body: template }));

// 112
Cypress.Commands.add('getProfilesRegistryAPI',
  (token: string) => requestAPI('GET', 'settings/profiles-registry', token));

// 112
Cypress.Commands.add('patchProfilesRegistryAPI',
  (registry: { csvUrl: string }, token: string) => requestAPI(
    'PATCH',
    'settings/profiles-registry',
    token,
    { body: registry }
  ));

// 113: the tags a note may get, for a group if one is given
Cypress.Commands.add('getRichNoteTagsAPI',
  (token: string, groupId?: string) => requestAPI(
    'GET',
    `settings/unit-rich-note-tags${groupId ? `?workspaceGroupId=${groupId}` : ''}`,
    token
  ));

// 114: what the administrator configured: tags, or vocabulary URLs
Cypress.Commands.add('getRichNoteTagsConfigAPI',
  (token: string) => requestAPI('GET', 'settings/unit-rich-note-tags-config', token));

// 114
Cypress.Commands.add('patchRichNoteTagsConfigAPI',
  (tags: string | string[] | object[], token: string) => requestAPI(
    'PATCH',
    'settings/unit-rich-note-tags-config',
    token,
    { body: tags }
  ));

// the session in the token is still in use
Cypress.Commands.add('postActivityAPI', (token: string) => requestAPI('POST', 'activity', token));

// the units of every workspace of a group, for its group admin
Cypress.Commands.add('getGroupUnitsAPI',
  (groupId: string, token: string) => requestAPI('GET', `workspace-groups/${groupId}/units`, token));

// the items of every unit of a group, for its group admin
Cypress.Commands.add('getGroupUnitItemsAPI',
  (groupId: string, token: string) => requestAPI('GET', `workspace-groups/${groupId}/unit-items`, token));

// the units given get the group, and the group's other units of the workspace lose it
Cypress.Commands.add('patchUnitsGroupNameAPI',
  (wsId: string, name: string, unitIds: string[], token: string) => requestAPI(
    'PATCH',
    `workspaces/${wsId}/units/group-name`,
    token,
    { body: { name, ids: unitIds.map(Number) } }
  ));

// the group gets another name, and so do its units
Cypress.Commands.add('renameUnitGroupAPI',
  (wsId: string, name: string, newName: string, token: string) => requestAPI(
    'PATCH',
    `workspaces/${wsId}/group-name`,
    token,
    { body: { groupName: name, newGroupName: newName, operation: 'rename' } }
  ));

// The export with the settings in the body, in XML when they ask for it and in JSON otherwise (#2333),
// kept as a binary string: the zip lists its file names uncompressed
Cypress.Commands.add('downloadUnitsByPostAPI',
  (wsId: string, downloadQuery: string, token: string) => requestAPI(
    'POST',
    `workspaces/${wsId}/download-units`,
    token,
    { body: JSON.parse(downloadQuery), encoding: 'binary' }
  ));

// the query that declines the metadata of items, or leaves it to the route
function metadataQuery(withoutMetadata?: boolean): string {
  return withoutMetadata === undefined ? '' : `?withoutMetadata=${withoutMetadata}`;
}

// the items of a unit, with their metadata unless asked without
Cypress.Commands.add('getUnitItemsAPI',
  (wsId: string, unitId: string, token: string, withoutMetadata?: boolean) => requestAPI(
    'GET',
    `workspaces/${wsId}/units/${unitId}/items${metadataQuery(withoutMetadata)}`,
    token
  ));

// which comment of a unit is about which of its items
Cypress.Commands.add('getUnitItemCommentsAPI',
  (wsId: string, unitId: string, token: string) => requestAPI(
    'GET',
    `workspaces/${wsId}/units/${unitId}/items/comments`,
    token
  ));

// the review's settings, which updateReviewAPI sends as all switched on
Cypress.Commands.add('setReviewConfigAPI',
  (wsId: string, review: ReviewData, reviewConfig: Record<string, boolean>, token: string) => requestAPI(
    'PATCH',
    `workspaces/${wsId}/reviews/${review.id}`,
    token,
    { body: { id: review.id, name: review.name, settings: { reviewConfig } } }
  ));

// the items of a unit of a review, with their metadata if the review shows it and it is not declined
Cypress.Commands.add('getReviewUnitItemsAPI',
  (reviewId: string, unitId: string, token: string, withoutMetadata?: boolean) => requestAPI(
    'GET',
    `reviews/${reviewId}/units/${unitId}/items${metadataQuery(withoutMetadata)}`,
    token
  ));

// who voted on a comment, through a review
Cypress.Commands.add('getReviewCommentVotersAPI',
  (reviewId: string, unitId: string, commentId: string, token: string) => requestAPI(
    'GET',
    `reviews/${reviewId}/units/${unitId}/comments/${commentId}/votes`,
    token
  ));

// the rich notes of a unit, with the tags of its group
Cypress.Commands.add('getUnitRichNotesAPI',
  (wsId: string, unitId: string, token: string) => requestAPI(
    'GET',
    `workspaces/${wsId}/units/${unitId}/rich-notes`,
    token
  ));

// 400 Bad Request
// 401 Unauthorized
// 403 Forbidden
// 404 Not found
// 405 Method not allowed
// 406 Not acceptable
// 408 Request Timeout
// 429 Too Many Requests
// 500 Internal Server Error
// 502: Bad Gateway
// 504: Gateway timeout
