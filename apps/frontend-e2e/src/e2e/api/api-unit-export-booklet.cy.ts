import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../support/testData';
import { buildDownloadQuery } from '../../support/api';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';

// The booklet of an export with logins lists the units in the order they were chosen. The export reads
// several units at the same time, and the booklet listed them in the order their reads finished (#2351):
// a unit with a large definition, chosen first, came after the small ones read beside it. The units are
// chosen neither in the order they were created nor in the order they are read.
describe('The booklet of an export (#2351)', () => {
  const small = ['S2351a', 'S2351b', 'S2351c'];
  const large = 'L2351';
  const unitIds = new Map<string, string>();
  const idOf = (key: string): string => unitIds.get(key) ?? '';
  let wsId = '';
  let token = '';

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      token = base.token;
      wsId = base.wsId;
    });
    cy.then(() => {
      [...small, large].forEach(shortname => {
        cy.createUnitAPI(wsId, { shortname, name: shortname, group: '' } as UnitData, token).then(created => {
          expect(created.status, shortname).to.equal(201);
          unitIds.set(shortname, String(created.body));
        });
      });
    });
    cy.then(() => {
      // read for far longer than a small unit
      cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${idOf(large)}/definition`, token, {
        definition: 'x'.repeat(20 * 1024 * 1024), variables: []
      }).its('status').should('equal', 200);
    });
  });

  it('201 positive test: should list the units in the order they were chosen', () => {
    const chosen = [large, small[1], small[0], small[2]];
    const settings = JSON.stringify({
      ...JSON.parse(buildDownloadQuery(chosen.map(idOf))),
      exportFormat: 'xml',
      addTestTakersHot: 1
    });
    cy.downloadUnitsByPostAPI(wsId, settings, token).then(exported => {
      expect(exported.status, 'export').to.equal(201);
      cy.task('zipEntryText', { zip: exported.body, name: 'booklet1.xml' }).then(booklet => {
        const listed = [...String(booklet).matchAll(/<Unit id="([^"]*)"/g)].map(match => match[1]);
        expect(listed).to.deep.equal(chosen);
      });
    });
  });
});
