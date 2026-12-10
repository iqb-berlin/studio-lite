import type { AssignedWorkspaceDto, UserFullDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  baseGroup, groupAdminUser, primaryWorkspace, secondaryUser, secondaryWorkspace, standardUser
} from '../../support/testData';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';

// The workspaces an account is assigned to, as an administrator looks them up before deleting it
// (#942). The base: the first user, an administrator who administers the group; a developer in both
// of its workspaces; a group admin and a user in none of them.
describe('GET /api/users/{id}/workspaces', () => {
  let adminToken = '';

  const workspacesOf = (userId: number, token: string) => cy.request({
    method: 'GET',
    url: `/api/users/${userId}/workspaces`,
    headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${token}` },
    failOnStatusCode: false
  });

  /** The id of the user with this login name, from the list of all users */
  const idOf = (username: string) => cy.getUsersAPI(adminToken).then(resp => {
    expect(resp.status, 'users').to.equal(200);
    const user = (resp.body as { id: number, name: string }[]).find(({ name }) => name === username);
    expect(user, username).not.to.equal(undefined);
    return Number(user?.id);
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
      workspacesOf(userId, adminToken).then(resp => {
        expect(resp.status).to.equal(200);
        expect((resp.body as AssignedWorkspaceDto[]).map(({ name, groupName, accessLevel }) => ({
          name, groupName, accessLevel
        }))).to.deep.equal([
          { name: secondaryWorkspace, groupName: baseGroup, accessLevel: AccessLevel.Developer },
          { name: primaryWorkspace, groupName: baseGroup, accessLevel: AccessLevel.Developer }
        ]);
      });
    });
  });

  it('200 positive test: should list nothing for an account in no workspace, a group admin among them', () => {
    [groupAdminUser, secondaryUser].forEach(({ username }) => {
      idOf(username).then(userId => {
        workspacesOf(userId, adminToken).then(resp => {
          expect(resp.status, username).to.equal(200);
          expect(resp.body, username).to.deep.equal([]);
        });
      });
    });
  });

  // Deleted since the list was loaded, an account is not one without a workspace
  it('404 negative test: should not find an account that does not exist', () => {
    workspacesOf(999999, adminToken).its('status').should('equal', 404);
  });

  // The administrators' user list says how many workspaces each account has: as many as listed above
  it('200 positive test: GET /api/users?full=true should count the workspaces of each account (#2441)', () => {
    cy.getUsersFullAPI(true, adminToken).then(resp => {
      expect(resp.status).to.equal(200);
      const countOf = (username: string) => (resp.body as UserFullDto[])
        .find(({ name }) => name === username)?.workspaceCount;
      expect(countOf(standardUser.username), standardUser.username).to.equal(2);
      [groupAdminUser, secondaryUser].forEach(({ username }) => {
        expect(countOf(username), username).to.equal(0);
      });
    });
  });

  // A group admin reads the same list, without the counts: they would tell the workspaces of other groups
  it('200 positive test: GET /api/users?full=true should give a group admin no counts (#2441)', () => {
    cy.loginAPI(groupAdminUser.username, groupAdminUser.password).then(login => {
      expect(login.status, 'login').to.equal(201);
      cy.getUsersFullAPI(true, login.body.accessToken).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body, 'users').not.to.have.length(0);
        (resp.body as UserFullDto[]).forEach(user => {
          expect(user, user.name).not.to.have.property('workspaceCount');
        });
      });
    });
  });

  // The list of users is open to group admins; the workspaces of other groups are not.
  [groupAdminUser, standardUser].forEach(({ username, password }) => {
    it(`403 negative test: should refuse ${username}, who is no administrator`, () => {
      idOf(standardUser.username).then(userId => {
        cy.loginAPI(username, password).then(login => {
          expect(login.status, 'login').to.equal(201);
          workspacesOf(userId, login.body.accessToken).its('status').should('equal', 403);
        });
      });
    });
  });
});
