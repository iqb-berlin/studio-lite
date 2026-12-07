import type { UnitLockDto } from '@studio-lite-lib/api-dto';
import {
  AccessLevel, secondaryUser, standardUser, UnitData
} from '../../support/testData';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';
import { sessionIdOf } from '../../support/util-api';

// The edit lock of a unit (#87, #2383): one session at a time holds it. Two logins of the same person are
// two sessions and lock each other out. After 30 minutes without activity of its holder another session may
// take it: the spec moves the holder's last activity back instead of waiting.
describe('The edit lock of a unit', () => {
  const unit: UnitData = { shortname: 'L2383', name: 'Gesperrt', group: '' };
  const ids = { wsId: '', unitId: '' };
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
        { user: secondaryUser, access: AccessLevel.Basic }
      ],
      firstUserAccess: AccessLevel.Admin
    }).then(base => {
      ids.wsId = base.wsId;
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
});
