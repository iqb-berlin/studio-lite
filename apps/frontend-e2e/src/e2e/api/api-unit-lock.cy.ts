import type { UnitLockDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { secondaryUser, standardUser, UnitData } from '../../support/testData';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';
import { sessionIdOf } from '../../support/util-api';

// The edit lock of a unit (#87, #2383): one session at a time holds it. Two logins of the same person are
// two sessions and lock each other out. After 30 minutes without activity of its holder another session may
// take it: the spec moves the holder's last activity back instead of waiting.
describe('The edit lock of a unit', () => {
  const unit: UnitData = { shortname: 'L2383', name: 'Gesperrt', group: '' };
  const ids = {
    wsId: '', secondaryWsId: '', unitId: '', adminToken: ''
  };
  const sessions = {
    first: { accessToken: '', refreshToken: '' },
    second: { accessToken: '', refreshToken: '' },
    commenter: { accessToken: '', refreshToken: '' }
  };
  type SessionName = keyof typeof sessions;

  const lockPath = () => `${ids.wsId}/units/${ids.unitId}/lock`;
  const takeLock = (session: SessionName) => cy.requestWorkspaceAPI('POST', lockPath(), sessions[session].accessToken);
  const giveLockBack = (session: SessionName) => cy
    .requestWorkspaceAPI('DELETE', lockPath(), sessions[session].accessToken);
  const listLocks = (session: SessionName) => cy
    .requestWorkspaceAPI('GET', `${ids.wsId}/units/locks`, sessions[session].accessToken);
  const login = (session: SessionName, user: typeof standardUser) => cy
    .loginAPI(user.username, user.password)
    .then(resp => {
      expect(resp.status, `login of ${session}`).to.equal(201);
      sessions[session] = { accessToken: resp.body.accessToken, refreshToken: resp.body.refreshToken };
    });

  before(() => {
    createGroupAdminBaseAPI({
      users: [
        { user: standardUser, access: AccessLevel.Developer },
        { user: secondaryUser, access: AccessLevel.Commenter }
      ],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      ids.wsId = base.wsId;
      ids.secondaryWsId = base.secondaryWsId;
      ids.adminToken = base.token;
      cy.createUnitAPI(base.wsId, unit, base.token).then(resp => {
        expect(resp.status, unit.shortname).to.equal(201);
        ids.unitId = String(resp.body);
      });
    });
    login('first', standardUser);
    login('second', standardUser);
    login('commenter', secondaryUser);
  });

  it('should be taken by the first session that asks and confirmed when it asks again', () => {
    takeLock('first').then(resp => {
      expect(resp.status).to.equal(201);
      expect(resp.body).to.include({ unitId: Number(ids.unitId), ownSession: true });
    });
    takeLock('first').its('status').should('equal', 201);
  });

  it('should be refused to a second session of the same person, naming the holder', () => {
    takeLock('second').then(resp => {
      expect(resp.status).to.equal(423);
      expect(resp.body.custom).to.include({ unitId: Number(ids.unitId), ownSession: false });
      expect(resp.body.custom.userName).to.equal(standardUser.username);
    });
  });

  it('should be refused to a session without write access', () => {
    takeLock('commenter').its('status').should('equal', 403);
  });

  it('should be listed with the workspace, as the own one only for its holder', () => {
    listLocks('first').then(resp => {
      expect(resp.status).to.equal(200);
      expect((resp.body as UnitLockDto[]).map(lock => [lock.unitId, lock.ownSession]))
        .to.deep.equal([[Number(ids.unitId), true]]);
    });
    listLocks('commenter').then(resp => {
      expect(resp.status).to.equal(200);
      expect((resp.body as UnitLockDto[]).map(lock => [lock.unitId, lock.ownSession]))
        .to.deep.equal([[Number(ids.unitId), false]]);
    });
  });

  it('should stay with its holder when another session gives it back', () => {
    giveLockBack('second').its('status').should('equal', 200);
    takeLock('second').its('status').should('equal', 423);
  });

  it('should be free once its holder gives it back', () => {
    giveLockBack('first').its('status').should('equal', 200);
    takeLock('second').its('status').should('equal', 201);
  });

  it('should be free once its holder logs out', () => {
    cy.logoutAPI(sessions.second.accessToken, sessions.second.refreshToken).its('status').should('equal', 201);
    takeLock('first').its('status').should('equal', 201);
  });

  it('should go to another session only once its holder has been inactive for 30 minutes', () => {
    const idleFirst = (minutes: number) => cy
      .task('idleSession', { sessionId: sessionIdOf(sessions.first.accessToken), minutes })
      .should('equal', 1);
    // the token of the new login is read once it has come
    login('second', standardUser).then(() => {
      idleFirst(29);
      takeLock('second').its('status').should('equal', 423);
      idleFirst(31);
      takeLock('second').then(resp => {
        expect(resp.status).to.equal(201);
        expect(resp.body).to.include({ unitId: Number(ids.unitId), ownSession: true });
      });
      takeLock('first').its('status').should('equal', 423);
    });
  });

  // #2384: what changes the unit takes its lock; what is done in passing leaves out a unit another session edits.
  // At this point the second session holds the unit.
  describe('guarding the changes of the unit (#2384)', () => {
    // sent as it is: the commands in support take the lock for a change, as the studio does after "Bearbeiten"
    const patchDescription = (session: SessionName) => cy.request({
      method: 'PATCH',
      url: `/api/workspaces/${ids.wsId}/units/${ids.unitId}/properties`,
      headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${sessions[session].accessToken}` },
      body: { id: Number(ids.unitId), description: `von ${session}` },
      failOnStatusCode: false
    });
    const comment = { id: '', itemUuid: '' };

    it('should let only the session that holds the lock change the unit, naming the holder to any other', () => {
      patchDescription('first').then(resp => {
        expect(resp.status).to.equal(423);
        expect(resp.body.custom).to.include({ unitId: Number(ids.unitId), userName: standardUser.username });
      });
      patchDescription('second').its('status').should('equal', 200);
    });

    it('should refuse a change while no session holds the unit, naming none', () => {
      giveLockBack('second').its('status').should('equal', 200);
      patchDescription('second').then(resp => {
        expect(resp.status).to.equal(423);
        expect(resp.body.custom).to.deep.include({ unitId: Number(ids.unitId) });
        expect(resp.body.custom).not.to.have.property('userName');
      });
      takeLock('second').its('status').should('equal', 201);
    });

    it('should leave out of a deletion the unit another session edits, and name it', () => {
      cy.requestWorkspaceAPI('DELETE', `${ids.wsId}/units`, ids.adminToken, { ids: [Number(ids.unitId)] })
        .then(resp => {
          expect(resp.status).to.equal(200);
          expect(resp.body).to.deep.equal({
            source: 'unit-delete', messages: [{ objectKey: unit.shortname, messageKey: 'unit-patch.locked' }]
          });
        });
      cy.requestWorkspaceAPI('DELETE', `${ids.wsId}/units/${ids.unitId}`, ids.adminToken)
        .its('status').should('equal', 423);
      cy.requestWorkspaceAPI('GET', `${ids.wsId}/units/${ids.unitId}/properties`, ids.adminToken)
        .its('status').should('equal', 200);
    });

    it('should refuse to change the items of a comment while another session edits the unit', () => {
      cy.requestWorkspaceAPI('POST', `${ids.wsId}/units/${ids.unitId}/items`, sessions.second.accessToken, {
        id: 'item_2384'
      }).then(resp => {
        expect(resp.status).to.equal(201);
        comment.itemUuid = resp.body;
      });
      cy.getUserIdAPI(sessions.first.accessToken).then(auth => {
        const newComment = {
          body: 'Zum Item',
          userName: standardUser.username,
          userId: Number(auth.body.userId),
          unitId: Number(ids.unitId)
        };
        cy.postCommentAPI(ids.wsId, ids.unitId, newComment, sessions.first.accessToken).then(resp => {
          expect(resp.status).to.equal(201);
          comment.id = String(resp.body);
        });
      });
      cy.then(() => {
        cy.patchCommentItemsAPI(ids.wsId, ids.unitId, comment.id, [comment.itemUuid], sessions.first.accessToken)
          .its('status').should('equal', 423);
        // every new comment sends its items, most of them none: that changes nothing and passes
        cy.patchCommentItemsAPI(ids.wsId, ids.unitId, comment.id, [], sessions.first.accessToken)
          .its('status').should('equal', 200);
      });
    });

    it('should name the items a comment could not be pointed at, once no other session edits the unit', () => {
      giveLockBack('second').its('status').should('equal', 200);
      // the uuid of an item deleted meanwhile: well formed, but the unit has no such item
      const deletedItem = '00000000-0000-4000-8000-000000000000';
      cy.patchCommentItemsAPI(
        ids.wsId, ids.unitId, comment.id, [comment.itemUuid, deletedItem], sessions.first.accessToken
      ).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body).to.deep.equal([deletedItem]);
      });
    });

    // The group admin page deletes items, and no lock can be taken there: a group admin who may also write in
    // the workspace was refused every time (#2384).
    it('should let a group admin delete an item while no other session edits the unit', () => {
      // sent as it is, as the group admin page sends it: without taking the lock first
      const deleteItem = () => cy.request({
        method: 'DELETE',
        url: `/api/workspaces/${ids.wsId}/units/${ids.unitId}/items/${comment.itemUuid}`,
        headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${ids.adminToken}` },
        failOnStatusCode: false
      });
      takeLock('second').its('status').should('equal', 201);
      deleteItem().its('status').should('equal', 423);
      giveLockBack('second').its('status').should('equal', 200);
      deleteItem().its('status').should('equal', 200);
    });

    it('should leave the unit another session edits in its group, and name it', () => {
      takeLock('second').its('status').should('equal', 201);
      cy.patchUnitsGroupNameAPI(ids.wsId, 'Block 2384', [ids.unitId], ids.adminToken).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body).to.deep.equal({
          source: 'unit-group', messages: [{ objectKey: unit.shortname, messageKey: 'unit-patch.locked' }]
        });
      });
      cy.getUnitsByWsAPI(ids.wsId, ids.adminToken).then(resp => {
        expect(resp.status).to.equal(200);
        const row = (resp.body as { id: number, groupName: string }[]).find(one => one.id === Number(ids.unitId));
        expect(row?.groupName || '').to.equal('');
      });
    });
  });

  // A lock that no tab holds any more is given back by the studio, whatever workspace it is in (#2414).
  // At this point the second session holds the unit.
  describe('the locks of the own session (#2414)', () => {
    let secondaryUnitId = '';
    const ownLocks = (session: SessionName, method: 'GET' | 'DELETE' = 'GET', unitId = '') => cy.request({
      method,
      url: `/api/my-unit-locks${unitId ? `/${unitId}` : ''}`,
      headers: { 'app-version': Cypress.expose('version'), authorization: `bearer ${sessions[session].accessToken}` },
      failOnStatusCode: false
    });

    before(() => {
      cy.createUnitAPI(ids.secondaryWsId, { shortname: 'L2414', name: 'Zweiter Bereich', group: '' }, ids.adminToken)
        .then(resp => {
          expect(resp.status, 'L2414').to.equal(201);
          secondaryUnitId = String(resp.body);
        });
    });

    it('should name the units the session holds in any workspace, and none another session holds', () => {
      cy.then(() => cy.requestWorkspaceAPI(
        'POST', `${ids.secondaryWsId}/units/${secondaryUnitId}/lock`, sessions.second.accessToken
      ).its('status').should('equal', 201));
      ownLocks('second').then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body).to.have.members([Number(ids.unitId), Number(secondaryUnitId)]);
      });
      ownLocks('first').its('body').should('deep.equal', []);
    });

    it('should give back only the lock of the own session', () => {
      ownLocks('first', 'DELETE', ids.unitId).its('status').should('equal', 200);
      ownLocks('second', 'DELETE', secondaryUnitId).its('status').should('equal', 200);
      ownLocks('second').its('body').should('deep.equal', [Number(ids.unitId)]);
    });
  });

  // Last, as it takes the write access away. Its holder could no longer give the lock back, and as long as
  // their session stayed active, nobody else could take it (#2384).
  describe('once its holder may no longer write', () => {
    it('should be free', () => {
      const userIds = { admin: '', holder: '', commenter: '' };
      cy.getUserIdAPI(ids.adminToken).then(resp => { userIds.admin = String(resp.body.userId); });
      cy.getUserIdAPI(sessions.second.accessToken).then(resp => { userIds.holder = String(resp.body.userId); });
      cy.getUserIdAPI(sessions.commenter.accessToken).then(resp => { userIds.commenter = String(resp.body.userId); });
      listLocks('commenter').its('body').should('have.length', 1);
      cy.then(() => cy.setUsersOfWsAPI(ids.wsId, [
        { id: userIds.admin, access: AccessLevel.Super },
        { id: userIds.holder, access: AccessLevel.Commenter },
        { id: userIds.commenter, access: AccessLevel.Commenter }
      ], ids.adminToken).its('status').should('equal', 200));
      listLocks('commenter').then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body).to.deep.equal([]);
      });
    });
  });
});
