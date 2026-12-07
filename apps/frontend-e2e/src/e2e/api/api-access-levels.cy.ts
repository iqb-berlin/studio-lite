import type { WorkspaceGroupInListDto, WorkspaceUserInListDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, standardUser } from '../../support/testData';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';

// The two routes that grant rights in a workspace stored any number as a level: 99 opened the workspace
// with a level nobody knows, null locked its user out (#2380). The base: the first user, an administrator
// who administers the group; a developer in both of its workspaces.
describe('Access levels granted to a user in a workspace', () => {
  const ids = { groupId: '', wsId: '', userId: '' };
  let token = '';

  /** The developer's level in the primary workspace, as the list of its users shows it. */
  const levelOfUser = () => cy.requestWorkspaceAPI('GET', `${ids.wsId}/access`, token).then(resp => {
    expect(resp.status, 'users of the workspace').to.equal(200);
    return (resp.body as WorkspaceUserInListDto[])
      .find(({ name }) => name === standardUser.username)?.workspaceAccessLevel;
  });

  // Each grants the developer a level in the primary workspace, sent as a body arrives, unchecked by any type.
  // Which values are refused, access-level.spec.ts checks; here one per route, the two the ticket met.
  const routes: [string, unknown, (level: unknown) => Cypress.Chainable<Cypress.Response<unknown>>][] = [
    ['PATCH /workspaces/{id}/access', null, level => cy.requestWorkspaceAPI(
      'PATCH',
      `${ids.wsId}/access`,
      token,
      [{ id: Number(ids.userId), accessLevel: level }]
    )],
    ['PATCH /workspace-groups/{id}/users/{id}/workspaces', 99, level => cy.request({
      method: 'PATCH',
      url: `/api/workspace-groups/${ids.groupId}/users/${ids.userId}/workspaces`,
      headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${token}` },
      body: [{ id: Number(ids.wsId), accessLevel: level }],
      failOnStatusCode: false
    })]
  ];

  before(() => {
    createGroupAdminBaseAPI({ users: [{ user: standardUser, access: AccessLevel.Developer }] }).then(base => {
      token = base.token;
      ids.wsId = base.wsId;
    });
    cy.then(() => {
      cy.getWsGroupsAPI(token).then(resp => {
        expect(resp.status, 'groups').to.equal(200);
        const group = (resp.body as WorkspaceGroupInListDto[]).find(({ name }) => name === baseGroup);
        expect(group, baseGroup).not.to.equal(undefined);
        ids.groupId = String(group?.id);
      });
      cy.requestWorkspaceAPI('GET', `${ids.wsId}/access`, token).then(resp => {
        expect(resp.status, 'users of the workspace').to.equal(200);
        const user = (resp.body as WorkspaceUserInListDto[]).find(({ name }) => name === standardUser.username);
        expect(user?.workspaceAccessLevel, standardUser.username).to.equal(AccessLevel.Developer);
        ids.userId = String(user?.id);
      });
    });
  });

  routes.forEach(([route, offLadder, grant]) => {
    describe(route, () => {
      it(`400 negative test: should refuse the level ${offLadder} and keep the one stored`, () => {
        levelOfUser().then(before => {
          grant(offLadder).its('status').should('equal', 400);
          levelOfUser().should('equal', before);
        });
      });

      it('200 positive test: should grant Maintainer, a step of the ladder that no panel offers', () => {
        grant(AccessLevel.Maintainer).its('status').should('equal', 200);
        levelOfUser().should('equal', AccessLevel.Maintainer);
      });
    });
  });
});
