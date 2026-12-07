import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../support/testData';
import { buildDownloadQuery } from '../../support/api';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';

// A comment about an item that an export leaves out: the export dialog lets comments go without the items
// (JSON) or without the metadata that carry them (XML), and the JSON export drops an item without an id. The
// import of such a file ended with a 500 and a unit without its replies and coding scheme (#2312). The base:
// the first user, an admin in both workspaces of the group; a unit in the first with two items, one of them
// without an id, a coding scheme, and a comment about both items with a reply. Each test imports an export
// of it into the second workspace.
describe('Comments about items an export leaves out (#2312)', () => {
  const unit: UnitData = { shortname: 'C2312', name: 'Kommentar an Items', group: '' };
  const ids = {
    wsId: '', secondaryWsId: '', unitId: '', itemWithId: '', itemWithoutId: '', comment: ''
  };
  let token = '';
  let scheme = '';

  interface ImportedComment {
    id: number;
    body: string;
    parentId: number | null;
    itemUuids: string[];
  }

  interface Imported {
    status: number;
    messages: unknown[];
    comments: ImportedComment[];
    // the id of each item of the imported unit, by its uuid
    itemIds: Record<string, string>;
    scheme: string;
  }

  // Imports the zip into the second workspace and reads what the unit got there. The unit is deleted again
  // before anything is asserted, so that the next test can import it as well.
  const importIntoSecondWorkspace = (zip: string): Cypress.Chainable<Imported> => {
    const imported: Imported = {
      status: 0, messages: [], comments: [], itemIds: {}, scheme: ''
    };
    cy.importUnitsAPI(ids.secondaryWsId, zip, token).then(resp => {
      imported.status = resp.status;
      imported.messages = resp.body.messages ?? [];
    });
    cy.getUnitsByWsAPI(ids.secondaryWsId, token).then(units => {
      const copy = (units.body as { id: number, key: string }[]).find(({ key }) => key === unit.shortname);
      expect(copy, 'imported unit').not.to.equal(undefined);
      const copyId = String(copy?.id);
      cy.getCommentsAPI(ids.secondaryWsId, copyId, token).then(resp => {
        imported.comments = resp.body;
      });
      cy.getUnitItemsAPI(ids.secondaryWsId, copyId, token, true).then(resp => {
        (resp.body as { uuid: string, id: string }[]).forEach(item => {
          imported.itemIds[item.uuid] = item.id;
        });
      });
      cy.getUnitSchemeAPI(copyId, ids.secondaryWsId, token).then(resp => {
        imported.scheme = resp.body.scheme;
      });
      cy.deleteUnitsAPI([copyId], ids.secondaryWsId, token).its('status').should('equal', 200);
    });
    return cy.then(() => imported);
  };

  const commentWithReply = (comments: ImportedComment[]) => {
    const root = comments.find(({ parentId }) => !parentId);
    const replies = comments.filter(({ parentId }) => !!parentId);
    expect(root?.body, 'comment').to.equal('Zu beiden Items');
    expect(replies.map(({ body, parentId }) => [body, parentId]), 'reply').to.deep.equal([['Antwort', root?.id]]);
    return root as ImportedComment;
  };

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      token = base.token;
      ids.wsId = base.wsId;
      ids.secondaryWsId = base.secondaryWsId;
    });
    cy.then(() => {
      cy.createUnitAPI(ids.wsId, unit, token).then(resp => {
        expect(resp.status, unit.shortname).to.equal(201);
        ids.unitId = String(resp.body);
      });
    });
    cy.then(() => {
      // Saved with the metadata, as the editor saves them: the export takes the items of the tables only from a
      // unit whose metadata were saved there, and items created on their own leave it reading its old column.
      cy.requestWorkspaceAPI(
        'PATCH',
        `${ids.wsId}/units/${ids.unitId}/metadata`,
        token,
        { profiles: [], items: [{ id: 'item_1', profiles: [] }, { id: '', profiles: [] }] }
      ).then(resp => {
        expect(resp.status, 'items').to.equal(200);
        const items = resp.body.items as { uuid: string, id: string | null }[];
        ids.itemWithId = items.find(({ id }) => id === 'item_1')?.uuid ?? '';
        ids.itemWithoutId = items.find(({ id }) => !id)?.uuid ?? '';
      });
      cy.updateUnitSchemeAPI(ids.unitId, ids.wsId, token).its('status').should('equal', 200);
      cy.getUnitSchemeAPI(ids.unitId, ids.wsId, token).then(resp => {
        scheme = resp.body.scheme;
      });
      cy.postCommentAPI(ids.wsId, ids.unitId, { body: 'Zu beiden Items', userName: 'Admin' }, token).then(resp => {
        expect(resp.status, 'comment').to.equal(201);
        ids.comment = String(resp.body);
      });
    });
    cy.then(() => {
      cy.postCommentAPI(
        ids.wsId,
        ids.unitId,
        { body: 'Antwort', userName: 'Admin', parentId: Number(ids.comment) },
        token
      ).its('status').should('equal', 201);
      cy.patchCommentItemsAPI(ids.wsId, ids.unitId, ids.comment, [ids.itemWithId, ids.itemWithoutId], token)
        .its('status').should('equal', 200);
      // the route answers 200 also when it could not make a link
      cy.getUnitItemCommentsAPI(ids.wsId, ids.unitId, token).then(resp => {
        expect(resp.body.map((link: { unitItemUuid: string }) => link.unitItemUuid), 'links of the comment')
          .to.have.members([ids.itemWithId, ids.itemWithoutId]);
      });
    });
  });

  it('201 positive test: should import the comment of a JSON export with the link to the item it brings', () => {
    const settings = JSON.stringify({ ...JSON.parse(buildDownloadQuery([ids.unitId])), addComments: true });
    cy.downloadUnitsByPostAPI(ids.wsId, settings, token).then(exported => {
      expect(exported.status, 'export').to.equal(201);
      importIntoSecondWorkspace(exported.body).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.messages).to.deep.equal([]);
        // the item without an id stays out of the export
        expect(Object.values(imported.itemIds)).to.deep.equal(['item_1']);
        const comment = commentWithReply(imported.comments);
        expect(comment.itemUuids.map(uuid => imported.itemIds[uuid])).to.deep.equal(['item_1']);
        expect(JSON.parse(imported.scheme)).to.deep.equal(JSON.parse(scheme));
      });
    });
  });

  it('201 positive test: should import the comment of an XML export without metadata, without its links', () => {
    const settings = JSON.stringify({
      ...JSON.parse(buildDownloadQuery([ids.unitId])),
      addComments: true,
      addMetadata: false
    });
    cy.exportUnitsAPI(ids.wsId, settings, token).then(exported => {
      expect(exported.status, 'export').to.equal(200);
      // the zip lists its file names uncompressed: the comments are in, the items are not
      expect(exported.body).to.include(`${unit.shortname}.vouc`);
      expect(exported.body).not.to.include(`${unit.shortname}.vomd`);
      importIntoSecondWorkspace(exported.body).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.messages).to.deep.equal([]);
        expect(imported.itemIds).to.deep.equal({});
        expect(commentWithReply(imported.comments).itemUuids).to.deep.equal([]);
        expect(JSON.parse(imported.scheme)).to.deep.equal(JSON.parse(scheme));
      });
    });
  });
});
