import { ACTIVITY_SYNC_THROTTLE_MS } from '@studio-lite/shared-code';
import { primaryWorkspace, UnitData } from '../../../support/testData';
import { clickIndexTabWorkspace, selectUnit, startEditing } from '../../../support/helpers';
import { createTestBaseAPI, deleteTestBaseAPI, TestBase } from '../../../support/helpers/test-base';
import { sessionIdOf } from '../../../support/util-api';

/**
 * The studio as host of an editor written against the editor API 5.0. The editor is a test module
 * after the pattern of #1763, so what is tested is the studio as host, not a release of a real
 * editor. The form of the messages is checked in the unit tests of UnitEditorComponent; here only
 * that they arrive.
 */
describe('Editor API 5.0 in the editor tab', () => {
  const unit: UnitData = {
    shortname: 'EDITOR_API',
    name: 'Editor API',
    group: '',
    editor: 'verona-test-editor@1.0',
    player: 'verona-test-player@2.0'
  };
  // only read: no test before takes its lock, which the session would still hold, and the unit would open for
  // editing (#2485)
  const readUnit: UnitData = { ...unit, shortname: 'READ_API', name: 'Read API' };
  const editorFrame = 'studio-lite-unit-editor iframe';
  let base: TestBase;

  before(() => {
    createTestBaseAPI({ units: [unit, readUnit] }).then(created => {
      base = created;
      cy.addModuleAPI('verona-test-editor-1.0.0.html', base.token).its('status').should('equal', 201);
      cy.addModuleAPI('verona-test-player-2.0.0.html', base.token).its('status').should('equal', 201);
      cy.addModuleAPI('verona-test-widget-1.0.0.html', base.token, ['WIDGET']).its('status').should('equal', 201);
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  // The metadata come as a string, as the API demands; reading the version threw on it (#2007).
  it('hands the unit to an editor that sends its metadata as a string', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(unit.shortname);
    clickIndexTabWorkspace('editor');
    cy.getIFrameBody(editorFrame).within(() => {
      cy.get('#status', { timeout: 30000 }).should('have.text', 'started');
    });
  });

  // The role came in lower case, which the editor API 5.0 no longer knows (#2065). A unit opens for
  // reading, with the role of a commenter, and the editor is started anew with the user's own once
  // "Bearbeiten" is clicked (#87).
  it('gives an editor of spec 5.0 the role in capitals, as a commenter until the unit is edited', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(unit.shortname);
    clickIndexTabWorkspace('editor');
    cy.getIFrameBody(editorFrame).within(() => {
      cy.get('#status', { timeout: 30000 }).should('have.text', 'started');
      cy.get('#role').should('have.text', 'COMMENTER');
    });
    startEditing();
    // asked of the iframe each time, since the one started for reading is replaced
    cy.get<HTMLIFrameElement>(editorFrame, { timeout: 30000 }).should(frame => {
      // the first user administers the workspace
      expect(frame[0].contentDocument?.querySelector('#role')?.textContent).to.equal('SUPER');
    });
  });

  // An editor that lets the user work on a unit only read lost the work unseen: the studio takes no change of it,
  // and the editor is started anew once "Bearbeiten" is clicked (#2443). The click on the editor's button is the
  // input, and the definition it reports the change. Before it, the band says only that the unit is opened for
  // reading, as it does on every page of the unit (#2467).
  it('says in a band below the header that a change made in a unit only read is not saved', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(readUnit.shortname);
    clickIndexTabWorkspace('editor');
    cy.getIFrameBody(editorFrame).within(() => {
      cy.get('#role', { timeout: 30000 }).should('have.text', 'COMMENTER');
    });
    cy.get('[data-cy="unit-lock-notice"]')
      .should('contain.text', 'Die Aufgabe „READ_API“ ist nur zum Lesen geöffnet.')
      .and('not.contain.text', 'Änderungen werden nicht gespeichert');

    cy.getIFrameBody(editorFrame).within(() => {
      cy.get('#report-dependencies').click();
    });

    cy.get('[data-cy="unit-lock-notice"]').should('contain.text',
      'Die Aufgabe „READ_API“ ist nur zum Lesen geöffnet. Änderungen werden nicht gespeichert.');
  });

  // The studio dropped what the editor reports the unit needs (#1602). The test widget is installed,
  // the GeoGebra package is not, and a file other than a package the studio never has.
  it('keeps what the unit needs and warns in the preview about what the studio lacks', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(unit.shortname);
    startEditing();
    clickIndexTabWorkspace('editor');
    cy.getIFrameBody(editorFrame).within(() => {
      cy.get('#status', { timeout: 30000 }).should('have.text', 'started');
      cy.get('#report-dependencies').click();
    });
    cy.intercept('PATCH', '**/units/*/definition').as('saveDefinition');
    cy.get('[data-cy="workspace-unit-save-button"]').should('not.be.disabled').click();
    cy.wait('@saveDefinition').its('response.statusCode').should('be.oneOf', [200, 204]);

    clickIndexTabWorkspace('preview');
    cy.get('[data-cy="unit-preview-dependency-warning"]', { timeout: 30000 })
      .should('be.visible')
      .and('contain.text', 'GeoGebra.itcr.zip')
      .and('contain.text', 'sheet.pdf')
      .and('not.contain.text', 'CALC');

    cy.getUnitDefinitionAPI(base.unitIds[0], base.wsId, base.token).then(stored => {
      expect(stored.body.dependenciesToPlay).to.deep.equal([
        { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' },
        { id: 'CALC', type: 'WIDGET' },
        { id: 'sheet.pdf', type: 'FILE' }
      ]);
      expect(stored.body.dependenciesToEdit).to.deep.equal([{ id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' }]);
    });
  });

  // Input in the editor's frame renewed the pulse in the browser only: whoever worked in the editor alone
  // looked idle to the server after 30 minutes, and another session could take the unit (#2415).
  it('reports input in the editor to the server as activity of the session', () => {
    type UserRow = { sessions?: { sessionId: string, lastActivity: string }[] };
    const lastActivityOf = (sessionId: string) => cy.getUsersFullAPI(true, base.token).then(resp => {
      expect(resp.status).to.equal(200);
      const session = (resp.body as UserRow[])
        .flatMap(user => user.sessions || [])
        .find(row => row.sessionId === sessionId);
      return new Date(session?.lastActivity || 0).getTime();
    });
    cy.visitWs(primaryWorkspace);
    selectUnit(unit.shortname);
    clickIndexTabWorkspace('editor');
    cy.getIFrameBody(editorFrame).within(() => {
      cy.get('#status', { timeout: 30000 }).should('have.text', 'started');
    });
    cy.window().then(win => sessionIdOf(win.localStorage.getItem('id_token') || '')).then(sessionId => {
      // as if the last input outside the frame had been 31 minutes ago
      cy.task('idleSession', { sessionId, minutes: 31 }).should('equal', 1);
      const idleUntil = Date.now() - 30 * 60 * 1000;
      cy.intercept('POST', '/api/activity').as('activity');
      // the click on the tab was reported; the next report goes out once the throttle lets it
      cy.wait(ACTIVITY_SYNC_THROTTLE_MS);
      cy.getIFrameBody(editorFrame).trigger('mousemove');
      cy.wait('@activity');
      lastActivityOf(sessionId).should('be.greaterThan', idleUntil);
    });
  });
});
