import { AccessLevel, UI_BAR_REFRESH_INTERVAL_MS } from '@studio-lite/shared-code';
import { baseGroup, standardUser } from '../../../support/testData';
import {
  addUnit, clickIndexTabWorkspace, FIRST_WORKSPACE_REQUEST_TIMEOUT, holdUnitLockAPI, login, logout,
  revokeUnitLockAPI, selectUnit, showTabAgain, startEditing
} from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// A unit opens for reading, one just created for editing (#2459). Whoever may write starts editing it from the
// bar above the unit list and holds its lock meanwhile; another session holding the unit is named in a dialog
// (#87, #2385). The editing ends without the user ending it after 30 minutes without input -- with changes unsaved,
// once the user chooses to discard them (#2505) --, or when the server refuses a change for the lock (#2386).
// The lists mark a unit another session holds, and it cannot be selected
// for deleting, moving, submitting or returning (#2387); the list asks every minute who edits what (#2406).
// Of the tabs of a browser, which share the session and its locks, only one edits a unit (#2408), and only one
// edits at all: a browser edits one unit at a time (#2475). A tab that
// learns from asking that its unit was taken from it says so in a band below the header (#2417), as does every page
// of a unit opened only to read by someone who may edit it (#2467). In the workspace without a unit open, the bar
// above the list names a unit the session still edits, and opens it for editing (#2485).
// The API itself -- who may take a lock, 423, release -- is checked in e2e/api/api-unit-lock.
describe('Editing a unit', () => {
  // one unit each for the tests that leave it held by another session, or changed
  const units = ['EDIT1', 'EDIT2', 'EDIT3', 'EDIT4', 'EDIT5', 'EDIT6', 'EDIT7'];
  let wsId = '';
  let adminToken = '';
  let unitId = '';
  let lostUnitId = '';
  let expiredUnitId = '';
  let markedUnitId = '';
  let polledUnitId = '';
  let tabExpiredUnitId = '';
  let revokedUnitId = '';
  // gives back the lock the spec holds as another tab of the browser would
  let releaseOtherTab: (() => void) | undefined;

  const openUnit = (id = unitId) => {
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${id}/properties`).as('loadProps');
    cy.visit(`/#/a/${wsId}/${id}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
  };
  const description = () => cy.get('textarea[formcontrolname="description"]');
  const browserToken = () => cy.window().then(win => win.localStorage.getItem('id_token') || '');
  const locksOfTheWorkspace = () => browserToken()
    .then(token => cy.requestWorkspaceAPI('GET', `${wsId}/units/locks`, token));
  // Every answer of the server sets the studio's clock to the server's through its Date header, and one that
  // came while the date is moved on would set the clock back by as much: the answers come without it.
  const answerWithoutDate = () => cy.intercept('/api/**', req => {
    req.on('response', res => {
      Reflect.deleteProperty(res.headers, 'date');
    });
  });
  const lockForAnotherSession = (id: string) => {
    cy.loginAPI(standardUser.username, standardUser.password).then(session => {
      expect(session.status, 'login of the other session').to.equal(201);
      cy.requestWorkspaceAPI('POST', `${wsId}/units/${id}/lock`, session.body.accessToken)
        .its('status').should('equal', 201);
    });
  };

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      wsId = base.wsId;
      adminToken = base.token;
      const ids: string[] = [];
      units.forEach(shortname => {
        cy.createUnitAPI(base.wsId, { shortname, name: shortname, group: '' }, base.token).then(created => {
          expect(created.status, shortname).to.equal(201);
          ids.push(String(created.body));
        });
      });
      cy.then(() => {
        [unitId, lostUnitId, expiredUnitId, markedUnitId, polledUnitId, tabExpiredUnitId, revokedUnitId] = ids;
      });
    });
  });

  beforeEach(() => {
    logout();
    login(Cypress.expose('username'), Cypress.expose('password'));
  });

  afterEach(() => {
    releaseOtherTab?.();
    releaseOtherTab = undefined;
  });

  it('opens the unit for reading, and for editing once "Bearbeiten" is clicked, until it is ended', () => {
    openUnit();
    cy.get('[data-cy="units-area-no-access-level"]').should('contain.text', 'Nur lesen');
    description().should('be.disabled');
    cy.get('[data-cy="workspace-unit-save-button"]').should('not.exist');

    startEditing();
    description().should('be.enabled').type('geändert');
    cy.intercept('PATCH', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('saveProps');
    cy.get('[data-cy="workspace-unit-save-button"]').click();
    cy.wait('@saveProps').its('response.statusCode').should('equal', 200);

    cy.intercept('DELETE', `/api/workspaces/${wsId}/units/${unitId}/lock`).as('unlock');
    cy.get('[data-cy="workspace-unit-end-edit-button"]').click();
    cy.wait('@unlock').its('response.statusCode').should('equal', 200);
    description().should('be.disabled').and('have.value', 'geändert');
    cy.get('[data-cy="workspace-unit-edit-button"]').should('exist');
    locksOfTheWorkspace().its('body').should('deep.equal', []);
  });

  // Every page of a unit opened only to read says so in the band below the header, which offers "Bearbeiten" as the
  // bar does (#2467). Whoever has edited the unit knows: the band says no more of it, until another unit is opened.
  it('says in a band below the header that the unit is opened only to read, and starts editing from there', () => {
    openUnit();
    cy.get('[data-cy="unit-lock-notice"]').should('contain.text',
      'Die Aufgabe „EDIT1“ ist nur zum Lesen geöffnet. Zum Bearbeiten klicken Sie auf „Bearbeiten“.');
    cy.intercept('POST', `/api/workspaces/${wsId}/units/${unitId}/lock`).as('lockUnit');

    cy.get('[data-cy="unit-lock-notice-edit"]').click();

    cy.wait('@lockUnit').its('response.statusCode').should('equal', 201);
    description().should('be.enabled');
    cy.get('[data-cy="unit-lock-notice"]').should('not.exist');
    cy.intercept('DELETE', `/api/workspaces/${wsId}/units/${unitId}/lock`).as('unlock');
    cy.get('[data-cy="workspace-unit-end-edit-button"]').click();
    cy.wait('@unlock').its('response.statusCode').should('equal', 200);
    description().should('be.disabled');
    cy.get('[data-cy="unit-lock-notice"]').should('not.exist');
  });

  // No one else can edit a unit just created (#2459). Created from an open unit, the workspace is built anew on the
  // way to the new one, and leaving the one before gives back the locks this tab holds: the lock must outlast that.
  it('opens a unit just created for editing', () => {
    openUnit();

    addUnit('NEU1');

    cy.get('[data-cy="workspace-unit-end-edit-button"]').should('exist');
    description().should('be.enabled');
    cy.location('hash').then(hash => {
      const [, , , newUnitId] = hash.split('/');
      locksOfTheWorkspace().its('body')
        .should('have.length', 1)
        .its(0)
        .should('include', { unitId: Number(newUnitId), ownSession: true });
    });
  });

  // The tabs of a browser share the session, and input in one keeps it active for all of them; the editing in a
  // tab ends after 30 minutes without input there all the same (#2414). The other tab's input comes as the
  // browser brings it, through the storage, dated as far ahead as the date is moved on.
  it('ends the editing in this tab after 30 minutes without input there, while another tab is in use', () => {
    openUnit(tabExpiredUnitId);
    startEditing();
    // saved once the unit has loaded: an answer after the date has moved on would set the clock back
    description().type('in diesem Tab');
    cy.intercept('PATCH', `/api/workspaces/${wsId}/units/${tabExpiredUnitId}/properties`).as('saveProps');
    cy.get('[data-cy="workspace-unit-save-button"]').click();
    cy.wait('@saveProps').its('response.statusCode').should('equal', 200);
    cy.intercept('DELETE', `/api/workspaces/${wsId}/units/${tabExpiredUnitId}/lock`).as('unlock');
    cy.window().then(win => {
      const pulse = String(win.Date.now() + 31 * 60 * 1000);
      win.dispatchEvent(new win.StorageEvent('storage', { key: 'st_activity_pulse', newValue: pulse }));
    });

    answerWithoutDate();
    cy.clock(Date.now(), ['Date']).tick(31 * 60 * 1000);

    cy.wait('@unlock').its('response.statusCode').should('equal', 200);
    cy.get('[data-cy="unit-lock-dialog-text"]')
      .should('contain.text', 'In diesem Tab gab es 30 Minuten lang keine Eingabe. Die Bearbeitung ist beendet');
    cy.get('[data-cy="unit-lock-dialog-close"]').click();
    description().should('be.disabled');
  });

  // A lock no tab holds -- the tab was closed while it edited -- is given back once none has held it for a
  // minute, wherever the session works meanwhile (#2414). The spec takes it for the session of the browser,
  // as a closed tab leaves it. Which tab holds which lock, the browser tells only in a secure context.
  (window.isSecureContext ? it : it.skip)('gives back a lock of the session that no tab holds', () => {
    // on the start page, where the login left the browser
    browserToken().then(token => cy.requestWorkspaceAPI('POST', `${wsId}/units/${unitId}/lock`, token))
      .its('status').should('equal', 201);
    cy.intercept('GET', '/api/my-unit-locks').as('ownLocks');
    cy.intercept('DELETE', `/api/my-unit-locks/${unitId}`).as('forgotten');
    cy.window().then(win => {
      cy.spy(win.navigator.locks, 'query').as('whichTabsHold');
    });

    showTabAgain();
    cy.wait('@ownLocks');
    // The lock counts as unheld from when the browser said no tab holds it, by the date of the page then: the date
    // moves on from there, not from the start of the test, which is seconds before on a slow machine. The answer's
    // reactions have all run by the next task.
    cy.get<sinon.SinonSpy>('@whichTabsHold').should('have.been.called')
      .then(query => (query.firstCall.returnValue as Promise<unknown>)
        .then(() => new Cypress.Promise<void>(next => { setTimeout(next); })));
    cy.window().then(win => {
      cy.clock(win.Date.now(), ['Date']).tick(61 * 1000);
    });
    showTabAgain();

    cy.wait('@forgotten').its('response.statusCode').should('equal', 200);
    locksOfTheWorkspace().its('body').should('deep.equal', []);
  });

  it('opens for editing again after a reload while the session still holds the lock', () => {
    openUnit();
    startEditing();

    cy.reload();

    cy.get('[data-cy="workspace-unit-end-edit-button"]').should('exist');
    description().should('be.enabled');
  });

  // Back in the workspace after its tab was closed, the session still edits the unit, which no one else can edit
  // meanwhile; opening it gave its lock back, and it opened for reading (#2485).
  it('names the unit the session still edits in the workspace without a unit, and opens it for editing', () => {
    holdUnitLockAPI(wsId, unitId);
    cy.visit(`/#/a/${wsId}`);
    cy.get('[data-cy="units-area-held-unit"]', { timeout: FIRST_WORKSPACE_REQUEST_TIMEOUT })
      .should('contain.text', 'EDIT1');
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');

    cy.get('[data-cy="units-area-held-unit"]').click();

    cy.wait('@loadProps');
    description().should('be.enabled');
    cy.intercept('DELETE', `/api/workspaces/${wsId}/units/${unitId}/lock`).as('unlock');
    cy.get('[data-cy="workspace-unit-end-edit-button"]').click();
    cy.wait('@unlock').its('response.statusCode').should('equal', 200);
  });

  // Which tab edits a unit, the tabs tell each other through the browser's locks, under a name they agree on:
  // the spec holds one, as another tab would. Browsers have these locks only in a secure context, which the
  // studio served over plain HTTP -- as by `make dev-test-e2e` -- is not; there the tabs edit side by side.
  (window.isSecureContext ? it : it.skip)(
    'opens a unit another tab edits for reading, and keeps its lock when this tab moves on',
    () => {
      holdUnitLockAPI(wsId, unitId);
      cy.then(() => new Cypress.Promise<void>(held => {
        navigator.locks.request(`studio-lite-unit-${unitId}`, () => new Promise<void>(release => {
          releaseOtherTab = release;
          held();
        }));
      }));
      openUnit();

      cy.get('[data-cy="units-area-no-access-level"]').should('contain.text', 'In anderem Tab');
      cy.get('[data-cy="unit-lock-notice"]').should('contain.text', 'wird in einem anderen Tab bearbeitet')
        .find('[data-cy="unit-lock-notice-edit"]').should('not.exist');
      description().should('be.disabled');
      cy.get('[data-cy="workspace-unit-edit-button"]').click();
      cy.get('[data-cy="unit-lock-dialog-text"]').first()
        .should('contain.text', 'Sie bearbeiten diese Aufgabe bereits in einem anderen Tab.');
      cy.get('[data-cy="unit-lock-dialog-close"]').click();

      // given back, the other tab could no longer save the unit
      cy.intercept('DELETE', `/api/workspaces/${wsId}/units/*/lock`, cy.spy().as('unlock'));
      cy.intercept('GET', `/api/workspaces/${wsId}/units/${lostUnitId}/properties`).as('loadNextProps');
      selectUnit('EDIT2');
      cy.wait('@loadNextProps');
      cy.get('.logo a').click();
      cy.get('studio-lite-units-area').should('not.exist');
      locksOfTheWorkspace().its('body')
        .should('have.length', 1)
        .its(0)
        .should('include', { unitId: Number(unitId), ownSession: true });
      cy.get('@unlock').should('not.have.been.called');

      cy.then(() => releaseOtherTab?.());
      openUnit();
      cy.get('[data-cy="workspace-unit-end-edit-button"]').should('exist');
      description().should('be.enabled');
    }
  );

  // The spec holds the browser's lock of editing and that of EDIT2, as another tab editing EDIT2 would.
  (window.isSecureContext ? it : it.skip)(
    'names the unit another tab edits, and asks the server for no lock until that tab is done (#2475)',
    () => {
      cy.then(() => new Cypress.Promise<void>(held => {
        navigator.locks.request('studio-lite-editing', () => navigator.locks.request(
          `studio-lite-unit-${lostUnitId}`,
          () => new Promise<void>(release => {
            releaseOtherTab = release;
            held();
          })
        ));
      }));
      cy.intercept('POST', `/api/workspaces/${wsId}/units/${unitId}/lock`, cy.spy().as('lock'));
      openUnit();

      cy.get('[data-cy="units-area-no-access-level"]').should('contain.text', 'Nur lesen');
      cy.get('[data-cy="workspace-unit-edit-button"]').click();
      cy.get('[data-cy="unit-lock-dialog-text"]').first()
        .should('contain.text', 'Sie bearbeiten bereits die Aufgabe „EDIT2“ in einem anderen Tab.');
      cy.get('[data-cy="unit-lock-dialog-close"]').click();
      description().should('be.disabled');
      cy.get('@lock').should('not.have.been.called');

      // the browser hands on its lock of editing once the other tab is done with it
      cy.then(() => releaseOtherTab?.());
      cy.then(() => new Cypress.Promise<void>(free => {
        navigator.locks.request('studio-lite-editing', () => free());
      }));
      cy.get('[data-cy="workspace-unit-edit-button"]').click();
      cy.get('[data-cy="workspace-unit-end-edit-button"]').should('exist');
      description().should('be.enabled');
    }
  );

  it('names the session that edits the unit, and stays readable', () => {
    lockForAnotherSession(unitId);
    openUnit();
    cy.get('[data-cy="unit-lock-notice"]')
      .should('contain.text', `ist nur zum Lesen geöffnet: ${standardUser.username} bearbeitet sie seit`)
      .find('[data-cy="unit-lock-notice-edit"]').should('not.exist');

    cy.get('[data-cy="workspace-unit-edit-button"]').click();

    cy.get('[data-cy="unit-lock-dialog-holder"]').should('contain.text', standardUser.username);
    cy.get('[data-cy="unit-lock-dialog-close"]').click();
    description().should('be.disabled');
    cy.get('[data-cy="workspace-unit-save-button"]').should('not.exist');
  });

  // Another session may take the unit once this one has been inactive for 30 minutes, after the computer
  // slept, say: here, this session gives the lock back unseen, and another one takes it.
  it('names who edits the unit now when a change can no longer be saved, and shows the unit as stored', () => {
    openUnit(lostUnitId);
    startEditing();
    description().type('verloren');
    browserToken().then(token => cy.requestWorkspaceAPI('DELETE', `${wsId}/units/${lostUnitId}/lock`, token))
      .its('status').should('equal', 200);
    lockForAnotherSession(lostUnitId);
    cy.intercept('PATCH', `/api/workspaces/${wsId}/units/${lostUnitId}/properties`).as('saveProps');

    cy.get('[data-cy="workspace-unit-save-button"]').click();

    cy.wait('@saveProps').its('response.statusCode').should('equal', 423);
    cy.get('[data-cy="unit-lock-dialog-holder"]').should('contain.text', standardUser.username);
    cy.get('[data-cy="unit-lock-dialog-text"]').should('contain.text', 'nicht mehr gespeichert');
    cy.get('.error-container').should('not.exist');
    cy.get('[data-cy="unit-lock-dialog-close"]').click();
    description().should('be.disabled').and('have.value', '');
    cy.get('[data-cy="workspace-unit-save-button"]').should('not.exist');
  });

  // The group admin takes the unit while it is edited here (#2416). The tab learns so when it next asks for the
  // locks -- every minute, and at once when it is shown again --, rather than when it saves (#2417). Nothing is
  // typed: a tab left editing with unsaved changes would keep the next test from logging out.
  it('says in a band below the header once the editing was taken from this tab, and shows the unit for reading', () => {
    openUnit(revokedUnitId);
    startEditing();
    revokeUnitLockAPI(baseGroup, revokedUnitId, adminToken);

    showTabAgain();

    cy.get('[data-cy="unit-lock-notice"]')
      .should('contain.text', 'Die Bearbeitung von „EDIT7“ wurde entzogen. Ungespeicherte Änderungen');
    description().should('be.disabled');
    cy.get('[data-cy="workspace-unit-edit-button"]').should('exist');
    cy.get('[data-cy="unit-lock-notice-close"]').click();
    cy.get('[data-cy="unit-lock-notice"]').should('not.exist');
  });

  // Nothing is saved unasked (#2505): the question offers to go on with the changes or to discard them, and the
  // lock stays until it is answered. Each time the tab has had no input for 30 minutes, it asks anew.
  it('asks after 30 minutes without input whether to go on with what is unsaved, saving nothing itself (#2505)', () => {
    const lockedUnits = () => locksOfTheWorkspace().its('body')
      .then((locks: { unitId: number }[]) => locks.map(lock => lock.unitId));
    openUnit(expiredUnitId);
    startEditing();
    description().type('weiter');
    cy.intercept('PATCH', `/api/workspaces/${wsId}/units/${expiredUnitId}/properties`, cy.spy().as('saveProps'));
    cy.intercept('DELETE', `/api/workspaces/${wsId}/units/${expiredUnitId}/lock`).as('unlock');

    // only the date moves on: the timers of the page run as they do, and the tab turns passive
    answerWithoutDate();
    cy.clock(Date.now(), ['Date']).tick(31 * 60 * 1000);

    cy.get('[data-cy="unit-lock-dialog-text"]')
      .should('contain.text', 'Ihr Bearbeitungsrecht für „EDIT3“ abgelaufen')
      .and('contain.text', 'Ihre Änderungen sind nicht gespeichert');
    cy.get('[data-cy="unit-lock-dialog-continue"]').click();
    description().should('be.enabled').and('have.value', 'weiter');
    lockedUnits().should('include', Number(expiredUnitId));

    // the tab looks at its last input once a second: moved on before it saw the click, it would still count as passive,
    // and would not turn passive anew
    cy.wait(UI_BAR_REFRESH_INTERVAL_MS + 500);
    cy.tick(31 * 60 * 1000);

    cy.get('[data-cy="unit-lock-dialog-discard"]').click();
    cy.wait('@unlock').its('response.statusCode').should('equal', 200);
    description().should('be.disabled').and('have.value', '');
    cy.get('[data-cy="workspace-unit-edit-button"]').should('exist');
    lockedUnits().should('not.include', Number(expiredUnitId));
    cy.get('@saveProps').should('not.have.been.called');
  });

  // The list asks every minute, and at once when the tab is shown again: that is the way taken here, as a held
  // clock trips the timers of rxjs. The minute itself is checked in unit-lock.service.spec.
  it('marks a unit in the list once another session edits it, and unmarks it once it is given back', () => {
    openUnit();
    const lockInTheList = () => cy.contains('studio-lite-unit-table mat-row', 'EDIT5')
      .find('[data-cy="unit-table-lock"]');
    lockInTheList().should('not.exist');

    cy.loginAPI(standardUser.username, standardUser.password).then(session => {
      expect(session.status, 'login of the other session').to.equal(201);
      const token = session.body.accessToken;
      cy.requestWorkspaceAPI('POST', `${wsId}/units/${polledUnitId}/lock`, token)
        .its('status').should('equal', 201);
      showTabAgain();
      lockInTheList().should('exist');

      cy.requestWorkspaceAPI('DELETE', `${wsId}/units/${polledUnitId}/lock`, token)
        .its('status').should('equal', 200);
      showTabAgain();
      lockInTheList().should('not.exist');
    });
  });

  it('marks a unit another session edits in the lists, and keeps it out of a deletion and its items', () => {
    lockForAnotherSession(markedUnitId);
    openUnit(markedUnitId);

    cy.contains('studio-lite-unit-table mat-row', 'EDIT3')
      .find('[data-cy="unit-table-lock"]').should('not.exist');
    cy.contains('studio-lite-unit-table mat-row', 'EDIT4')
      .find('[data-cy="unit-table-lock"]').trigger('mouseenter');
    cy.get('.mat-mdc-tooltip').should('contain.text', standardUser.username);

    // a comment can be written, but not linked to items: the server refuses that while the unit is held
    clickIndexTabWorkspace('comments');
    cy.get('[data-cy="comment-editor-link-to-item"]').should('contain.text', 'Aufgabe wird bearbeitet');

    cy.get('[data-cy="workspace-delete-unit-button"]').click();
    cy.contains('studio-lite-select-unit-list mat-row', 'EDIT4')
      .find('[data-cy="workspace-select-unit-list-lock"]').should('exist');
    cy.get('[data-cy="workspace-select-unit-list-checkbox-EDIT4"] input').should('be.disabled');
    cy.get('[data-cy="selection-scope-toggle-all"]').click();
    cy.get('[data-cy="workspace-select-unit-list-checkbox-EDIT3"] input').should('be.checked');
    cy.get('[data-cy="workspace-select-unit-list-checkbox-EDIT4"] input').should('not.be.checked');
  });
});
