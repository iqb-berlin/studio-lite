import type { UserWorkspacesDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  baseGroup, groupAdminUser, primaryWorkspace, secondaryUser, secondaryWorkspace, standardUser
} from '../../support/testData';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';

// What the administrators' user list shows of each account's workspaces: with none left, an account
// may be one to delete (#942). The base: the first user, an administrator who administers the group;
// a developer in both of its workspaces; a group admin and a user in none of them.
describe('GET /api/users/workspaces', () => {
  let adminToken = '';

  const userWorkspaces = (token: string) => cy.request({
    method: 'GET',
    url: '/api/users/workspaces',
    headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${token}` },
    failOnStatusCode: false
  });

  /** The id of the user with this login name, from the list of all users */
  const idOf = (username: string) => cy.getUsersAPI(adminToken).then(resp => {
    expect(resp.status, 'users').to.equal(200);
    const user = (resp.body as { id: number, name: string }[]).find(({ name }) => name === username);
    expect(user, username).not.to.equal(undefined);
    return user?.id;
  });

  before(() => {
    createGroupAdminBaseAPI({
      users: [
        { user: standardUser, access: AccessLevel.Developer },
        { user: groupAdminUser, groupAdmin: true },
        { user: secondaryUser }
      ]
    }).then(base => {
      adminToken = base.token;
    });
  });

  it('200 positive test: should list the workspaces of an account with group and level, ordered by name', () => {
    idOf(standardUser.username).then(userId => {
      userWorkspaces(adminToken).then(resp => {
        expect(resp.status).to.equal(200);
        const entry = (resp.body as UserWorkspacesDto[]).find(user => user.userId === userId);
        expect(entry?.workspaces.map(({ name, groupName, accessLevel }) => ({ name, groupName, accessLevel })))
          .to.deep.equal([
            { name: secondaryWorkspace, groupName: baseGroup, accessLevel: AccessLevel.Developer },
            { name: primaryWorkspace, groupName: baseGroup, accessLevel: AccessLevel.Developer }
          ]);
      });
    });
  });

  it('200 positive test: should leave out the accounts in no workspace, a group admin among them', () => {
    [groupAdminUser, secondaryUser].forEach(({ username }) => {
      idOf(username).then(userId => {
        userWorkspaces(adminToken).then(resp => {
          expect(resp.status).to.equal(200);
          expect((resp.body as UserWorkspacesDto[]).map(user => user.userId), username).not.to.include(userId);
        });
      });
    });
  });

  // The list of users is open to group admins; the workspaces of other groups are not.
  [groupAdminUser, standardUser].forEach(({ username, password }) => {
    it(`403 negative test: should refuse ${username}, who is no administrator`, () => {
      cy.loginAPI(username, password).then(login => {
        expect(login.status, 'login').to.equal(201);
        userWorkspaces(login.body.accessToken).its('status').should('equal', 403);
      });
    });
  });
});
