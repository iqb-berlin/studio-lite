import { Interception } from 'cypress/types/net-stubbing';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  primaryWorkspace, baseGroup, lightUnit, richNotesTestNames
} from '../../../support/testData';
import {
  clickIndexTabWorkspace,
  selectUnit,
  startEditing,
  openWorkspaceSettingsDialog,
  setRouteVisibility,
  saveWorkspaceSettings,
  clickIndexTabWsgAdmin,
  createRichNote,
  editRichNote,
  waitForSuccess
} from '../../../support/helpers';
import {
  createTestBaseAPI, deleteTestBaseAPI, importZipAPI, TestBase
} from '../../../support/helpers/test-base';

describe('Unit Rich Notes', () => {
  let base: TestBase;

  before(() => {
    createTestBaseAPI({ zip: 'test_studio_units_download.zip' }).then(created => {
      base = created;
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  beforeEach(() => {
    cy.intercept('GET', '/api/workspaces/*/units/*/rich-notes').as('getRichNotes');
  });

  it('activates Rückmeldung in primaryWorkspace', () => {
    openWorkspaceSettingsDialog(baseGroup, primaryWorkspace);
    setRouteVisibility('notes', true);
    saveWorkspaceSettings();
  });

  it('creates multiple rich notes', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(lightUnit.shortname);
    startEditing();
    clickIndexTabWorkspace('notes');
    cy.wait('@getRichNotes');

    createRichNote('Erste Rich Note', -1);
    createRichNote('Zweite Rich Note', 0);

    cy.get('.note-content').should('have.length', '2');
  });

  it('edits a rich note', () => {
    cy.intercept('PATCH', '/api/workspaces/*/units/*/rich-notes/*').as('editNote');
    editRichNote(' (bearbeitet)');
    waitForSuccess('@editNote');
    cy.contains('.note-content', '(bearbeitet)').should('exist');
  });

  it('creates rich note linked to specific item', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(lightUnit.shortname);
    startEditing();
    clickIndexTabWorkspace('notes');
    cy.wait('@getRichNotes');

    createRichNote('Neue Rich Note zur Item 01', -1, '01');
    cy.get('.note-content').should('have.length', '3');
  });

  it('exports unit with rich notes', () => {
    cy.visitWs(primaryWorkspace);
    cy.get('[data-cy="workspace-edit-unit-menu"]').click({ force: true });
    cy.get('[data-cy="workspace-edit-unit-download-unit"]').should('be.visible').click();

    cy.get(`mat-cell:contains("${lightUnit.shortname}")`)
      .parent()
      .find('mat-checkbox')
      .click();

    // the unit has a rich note, so the box is offered and already checked (#1729)
    cy.get('[data-cy="export-file-addRichNotes"] input').should('be.enabled').and('be.checked');

    cy.intercept('POST', '/api/workspaces/*/download-units').as('exportDownload');
    cy.get('[data-cy="workspace-export-unit-button"]').click({ force: true });

    waitForSuccess('@exportDownload');
    cy.get<Interception>('@exportDownload').then(interception => {
      const bodyStr = Buffer.from(interception.response?.body, 'binary').toString('utf8');
      expect(bodyStr).to.include(`${lightUnit.shortname}.vorn`);
    });
  });

  it('deletes a rich note', () => {
    cy.visitWs(primaryWorkspace);
    selectUnit(lightUnit.shortname);
    startEditing();
    clickIndexTabWorkspace('notes');
    cy.wait('@getRichNotes');

    cy.get('.note-item-actions')
      .eq(0)
      .contains('mat-icon', 'delete')
      .click({ force: true });

    cy.clickButtonWithResponseCheck(
      'Löschen',
      [200],
      '/api/workspaces/*/units/*/rich-notes/*',
      'DELETE',
      'deleteNote'
    );

    cy.get('.note-content').should('have.length', '2');
  });

  // #2359: under "unassigned", the card says which tag the note had where it came from
  it('names the former tag of an imported note under a tag the group does not know', () => {
    cy.uploadUnitFilesAPI(base.wsId, ['unit-import/T2359.xml', 'unit-import/T2359.vorn'], base.token)
      .its('body.messages').should('deep.equal', []);
    cy.visitWs(primaryWorkspace);
    selectUnit('T2359');
    clickIndexTabWorkspace('notes');
    cy.wait('@getRichNotes');
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.contains('.node-card', json.workspace['unassigned-rich-notes'])
        .find('[data-cy="rich-note-former-tag"]')
        .should('contain.text', 'Hinweis aus anderer Gruppe');
    });
  });

  // As in comments, pasted labels become a list, kept in the style a note writes (#2100)
  it('turns pasted lettered labels into a list', () => {
    cy.intercept('POST', '/api/workspaces/*/units/*/rich-notes').as('addNote');
    cy.visitWs(primaryWorkspace);
    selectUnit(lightUnit.shortname);
    startEditing();
    clickIndexTabWorkspace('notes');
    cy.wait('@getRichNotes');

    cy.get('[data-cy="rich-note-add"]').first().click({ force: true });
    cy.get('mat-select[formControlName="tagId"]').click();
    cy.get('mat-option').last().click();
    cy.get('tiptap-editor .ProseMirror').click().trigger('paste', {
      clipboardData: { getData: (type: string) => (type === 'text/plain' ? 'a. Alpha\nb. Beta' : '') }
    });
    cy.get('tiptap-editor .ProseMirror ol li').should('have.length', 2);
    cy.get('[data-cy="rich-note-dialog-save"]').click({ force: true });

    waitForSuccess('@addNote');
    cy.get<Interception>('@addNote').then(interception => {
      expect(interception.request.body.content).to.include('<ol style="list-style: lower-latin;">');
    });

    // Opened again, the stored note goes through the browser's parser and keeps its style when saved
    cy.contains('.note-item', 'Alpha').find('ol').should('have.css', 'list-style-type', 'lower-latin');
    cy.intercept('PATCH', '/api/workspaces/*/units/*/rich-notes/*').as('editListNote');
    cy.contains('.note-item', 'Alpha').find('[data-cy="rich-note-edit"]').click({ force: true });
    cy.get('mat-dialog-container')
      .should('have.class', 'mdc-dialog--open')
      .and('not.have.class', 'mdc-dialog--opening');
    cy.get('tiptap-editor .ProseMirror ol').should('have.css', 'list-style-type', 'lower-latin');
    cy.get('tiptap-editor .ProseMirror').click().type('{moveToEnd} (bearbeitet)');
    cy.get('[data-cy="rich-note-dialog-save"]').click({ force: true });
    waitForSuccess('@editListNote');
    cy.get<Interception>('@editListNote').then(interception => {
      expect(interception.request.body.content).to.include('<ol style="list-style: lower-latin;">');
      expect(interception.request.body.content).to.include('Beta (bearbeitet)');
    });
  });

  // Short words, so that the first line runs to the right edge, where the edit and delete buttons stand (#2547)
  it('wraps the first line of a note before its buttons', () => {
    const longText = 'Brüche mit gleichen Nennern werden verglichen und der Größe nach geordnet. '.repeat(4).trim();
    cy.intercept('POST', '/api/workspaces/*/units/*/rich-notes').as('addLongNote');
    cy.visitWs(primaryWorkspace);
    selectUnit(lightUnit.shortname);
    startEditing();
    clickIndexTabWorkspace('notes');
    cy.wait('@getRichNotes');
    createRichNote(longText);
    waitForSuccess('@addLongNote');

    cy.contains('.note-item', longText).should($item => {
      const textNodes = (node: Node): Node[] => (node.nodeType === Node.TEXT_NODE ?
        [node] :
        Array.from(node.childNodes).flatMap(textNodes));
      const range = $item[0].ownerDocument.createRange();
      const lines = textNodes($item.find('.note-content')[0]).flatMap(node => {
        range.selectNodeContents(node);
        return Array.from(range.getClientRects());
      });
      const buttons = $item.find('.note-item-actions button').toArray().map(button => button.getBoundingClientRect());
      const covered = lines.filter(line => buttons.some(button => line.left < button.right &&
        line.right > button.left && line.top < button.bottom && line.bottom > button.top));
      expect(buttons, 'edit and delete').to.have.length(2);
      expect(lines.length, 'lines of the note').to.be.greaterThan(1);
      expect(lines[0].top, 'first line beside the buttons').to.be.lessThan(buttons[0].bottom);
      expect(covered, 'lines under the buttons').to.have.length(0);
    });
  });

  describe('Block configures personalised rich note tags', () => {
    // A group of its own, as the tag config belongs to the group, with a workspace and units in it.
    // The base's teardown deletes it with every other group.
    before(() => {
      cy.loginAPI(Cypress.expose('username'), Cypress.expose('password')).then(session => {
        expect(session.status, 'login').to.equal(201);
        const token: string = session.body.accessToken;
        cy.getUserIdAPI(token).then(authData => {
          expect(authData.status, 'id of the first user').to.equal(200);
          cy.createGroupAPI({ id: '', name: richNotesTestNames.customGroup }, token).then(group => {
            expect(group.status, richNotesTestNames.customGroup).to.equal(201);
            cy.createWsAPI(String(group.body), { id: '', name: richNotesTestNames.customWs }, token).then(ws => {
              expect(ws.status, richNotesTestNames.customWs).to.equal(201);
              cy.setUsersOfWsAPI(String(ws.body), [
                { id: String(authData.body.userId), access: AccessLevel.Super }
              ], token)
                .its('status').should('equal', 200);
              importZipAPI(String(ws.body), 'test2_studio_units_download.zip', token);
            });
          });
        });
      });
    });

    it('activates Rückmeldung in the new workspace', () => {
      openWorkspaceSettingsDialog(richNotesTestNames.customGroup, richNotesTestNames.customWs);
      setRouteVisibility('notes', true);
      saveWorkspaceSettings();
    });

    it('offers the rich note tags configured for the group', () => {
      cy.visit('/');
      cy.findAdminGroupSettings(richNotesTestNames.customGroup).click();
      clickIndexTabWsgAdmin('settings');
      cy.get('studio-lite-unit-rich-note-tags-config .add-tag-button').click();
      cy.get('studio-lite-unit-rich-note-tags-config input')
        .last()
        .clear({ force: true })
        .type('https://w3id.org/iqb/v06/t1/index.json', { force: true });
      cy.intercept('PATCH', '/api/workspace-groups/*').as('saveTagConfig');
      cy.get('[data-cy="wsg-admin-settings-save-button"]').click();
      waitForSuccess('@saveTagConfig');

      cy.visitWs(`${richNotesTestNames.customWs}`);

      cy.get('mat-cell.mat-column-key')
        .first()
        .invoke('text')
        .then(shortname => {
          selectUnit(shortname.trim());
          cy.get('.unit-row.selected').should('contain.text', shortname.trim());
          startEditing();
          clickIndexTabWorkspace('notes');
          cy.wait('@getRichNotes');
          cy.get('.loading-spinner', { timeout: 15000 }).should('not.exist');
          // a tag of the second branch, which the dialog below must not offer
          cy.contains('.node-card h3', 'Didaktische Handreichungen 2').should('exist');

          cy.get('[data-cy="rich-note-add"]', { timeout: 20000 })
            .first()
            .click({ force: true });
          cy.get('mat-select[formControlName="tagId"]').click();

          cy.get('mat-option').should('have.length.greaterThan', 0);
          cy.get('mat-option').contains('Transkript 2 der Originalquelle').should('exist');
          // Added under the first tag, a note is offered the tags of that branch only: the
          // vocabulary's ids are URLs, which the dialog once could not find a branch for (#2006)
          cy.contains('mat-option', 'Didaktische Handreichungen 2').should('not.exist');
          cy.translate(Cypress.expose('locale')).then(json => {
            cy.get('mat-dialog-actions button')
              .contains(json.cancel, { matchCase: false })
              .click({ force: true });
          });
        });
    });

    // Notes opened by a link ask for the tags before the workspace is in, so without a group; when
    // that answer, the standard vocabulary, came last, it replaced the group's (#2008).
    it('keeps the tags of the group for notes opened by a link', () => {
      const text = 'Notiz unter einem Tag der Gruppe';
      cy.visitWs(`${richNotesTestNames.customWs}`);
      cy.get('mat-cell.mat-column-key').then(keys => {
        const [unit, otherUnit] = [keys.eq(0).text().trim(), keys.eq(1).text().trim()];
        selectUnit(unit);
        startEditing();
        clickIndexTabWorkspace('notes');
        cy.wait('@getRichNotes');
        createRichNote(text, 0);
        cy.contains('.node-card', 'Transkript 3 für das Haupt-Audio').should('contain.text', text);

        cy.intercept({ method: 'GET', pathname: '/api/settings/unit-rich-note-tags' }, req => {
          if (req.url.includes('workspaceGroupId=')) return;
          req.alias = 'getTagsWithoutGroup';
          req.on('response', res => { res.setDelay(2000); });
        });
        // Loaded anew on the link of the notes, the app starts as it does for a link opened from outside
        cy.reload();
        cy.wait('@getTagsWithoutGroup').its('response.body').then(tags => {
          // Were the standard tags the group's, a late answer could not be told apart
          expect(JSON.stringify(tags)).not.to.contain('/v06/t1/');
        });
        // Drawn again after the late answer, the notes show the tags held by then
        cy.intercept('GET', '/api/workspaces/*/units/*/rich-notes').as('getRichNotesAgain');
        selectUnit(otherUnit);
        cy.wait('@getRichNotesAgain');
        selectUnit(unit);
        cy.wait('@getRichNotesAgain');
        cy.contains('.node-card', 'Transkript 3 für das Haupt-Audio').should('contain.text', text);
        cy.translate(Cypress.expose('locale')).then(json => {
          cy.contains(json.workspace['unassigned-rich-notes']).should('not.exist');
        });
      });
    });
  });
});
