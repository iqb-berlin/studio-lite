import type { RequestReportDto, UnitInListDto } from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData } from '../../support/testData';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';

// A key a workspace has, in any spelling, is refused on every way into it (#2335): the studio compares
// keys without case and without blanks, tabs and line breaks around them, but copying, importing and
// submitting took "b2335" beside "B2335". Within one request, the first of two units with the same key
// is taken and the second refused.
// Each case has a key of its own: the workspace holds it in capitals, the secondary one in small letters,
// and a third workspace holds none of them.
describe('A key the workspace has in another spelling', () => {
  const ids = { wsId: '', secondaryWsId: '', emptyWsId: '' };
  const unitIds = new Map<string, string>();
  const idOf = (key: string): string => unitIds.get(key) ?? '';
  let token = '';
  const duplicate = 'unit-patch.duplicate-unit-id';

  const createUnit = (wsId: string, shortname: string) => cy
    .createUnitAPI(wsId, { shortname, name: shortname, group: '' } as UnitData, token);
  const givenUnit = (wsId: string, shortname: string) => createUnit(wsId, shortname).then(created => {
    expect(created.status, shortname).to.equal(201);
    unitIds.set(shortname, String(created.body));
  });
  // the keys of the workspace that are the given one in some spelling
  const spellingsIn = (wsId: string, key: string) => cy.getUnitsByWsAPI(wsId, token).then(units => {
    expect(units.status, 'units of the workspace').to.equal(200);
    return (units.body as UnitInListDto[])
      .map(unit => unit.key)
      .filter(other => other.trim().toUpperCase() === key)
      .sort();
  });
  const copy = (wsId: string, unitIdsToCopy: string[]) => cy.requestWorkspaceAPI(
    'POST', `${wsId}/units`, token, { ids: unitIdsToCopy.map(Number), addComments: false }
  );

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      token = base.token;
      ids.wsId = base.wsId;
      ids.secondaryWsId = base.secondaryWsId;
    });
    cy.then(() => {
      // "\nH2335\n" as an import stored the key of an indented <Id> before
      ['A2335', 'B2335', 'C2335', 'E2335', 'F2335', 'G2335', '\nH2335\n'].forEach(key => givenUnit(ids.wsId, key));
      ['b2335', 'e2335', 'f2335'].forEach(key => givenUnit(ids.secondaryWsId, key));
      cy.requestWorkspaceAPI('GET', ids.wsId, token).then(ws => {
        expect(ws.status, 'workspace').to.equal(200);
        cy.createWsAPI(String(ws.body.groupId), { id: '', name: 'Ohne die Kurznamen' }, token).then(created => {
          expect(created.status, 'third workspace').to.equal(201);
          ids.emptyWsId = String(created.body);
        });
      });
      cy.getUserIdAPI(token).then(authData => {
        expect(authData.status, 'id of the first user').to.equal(200);
        const access = [{ id: String(authData.body.userId), access: AccessLevel.Super }];
        cy.setUsersOfWsAPI(ids.emptyWsId, access, token).its('status').should('equal', 200);
      });
    });
  });

  ['a2335', ' A2335 '].forEach(key => {
    it(`is refused on creating "${key}"`, () => {
      createUnit(ids.wsId, key).then(created => {
        expect(created.status).to.equal(201);
        expect(created.body, 'id of a new unit').to.equal(0);
      });
      spellingsIn(ids.wsId, 'A2335').should('deep.equal', ['A2335']);
    });
  });

  it('is refused on copying', () => {
    copy(ids.wsId, [idOf('b2335')]).then(copied => {
      expect(copied.status).to.equal(201);
      expect((copied.body as RequestReportDto).messages).to.deep.equal([{ objectKey: 'b2335', messageKey: duplicate }]);
    });
    spellingsIn(ids.wsId, 'B2335').should('deep.equal', ['B2335']);
  });

  it('is refused on importing', () => {
    cy.uploadUnitFilesAPI(ids.wsId, ['unit-keys/C2335_LOWER.xml'], token).then(imported => {
      expect(imported.status).to.equal(201);
      expect(imported.body.messages).to.deep.equal([{ objectKey: 'C2335_LOWER.xml', messageKey: duplicate }]);
    });
    spellingsIn(ids.wsId, 'C2335').should('deep.equal', ['C2335']);
  });

  it('is refused on importing between the line breaks of an indented <Id>', () => {
    cy.uploadUnitFilesAPI(ids.wsId, ['unit-keys/G2335_LINES.xml'], token).then(imported => {
      expect(imported.status).to.equal(201);
      expect(imported.body.messages).to.deep.equal([{ objectKey: 'G2335_LINES.xml', messageKey: duplicate }]);
    });
    spellingsIn(ids.wsId, 'G2335').should('deep.equal', ['G2335']);
  });

  it('is refused on creating beside the key with line breaks around it', () => {
    createUnit(ids.wsId, 'H2335').then(created => {
      expect(created.status).to.equal(201);
      expect(created.body, 'id of a new unit').to.equal(0);
    });
    spellingsIn(ids.wsId, 'H2335').should('deep.equal', ['\nH2335\n']);
  });

  it('is refused on submitting', () => {
    cy.dropboxWsAPI(ids.secondaryWsId, ids.wsId, token).its('status').should('equal', 200);
    cy.submitUnitsAPI(ids.secondaryWsId, ids.wsId, idOf('e2335'), token).then(submitted => {
      expect(submitted.status).to.equal(200);
      expect((submitted.body as RequestReportDto).messages)
        .to.deep.equal([{ objectKey: 'e2335', messageKey: duplicate }]);
    });
    spellingsIn(ids.wsId, 'E2335').should('deep.equal', ['E2335']);
    spellingsIn(ids.secondaryWsId, 'E2335').should('deep.equal', ['e2335']);
  });

  describe('within one request', () => {
    it('copies the first of two units with the same key and refuses the second', () => {
      copy(ids.emptyWsId, [idOf('F2335'), idOf('f2335')]).then(copied => {
        expect(copied.status).to.equal(201);
        expect((copied.body as RequestReportDto).messages)
          .to.deep.equal([{ objectKey: 'f2335', messageKey: duplicate }]);
      });
      spellingsIn(ids.emptyWsId, 'F2335').should('deep.equal', ['F2335']);
    });

    // the third file has the key of the first exactly, and was passed over without a word in the report
    it('imports the first of three units with the same key and refuses the others', () => {
      const files = ['unit-keys/D2335.xml', 'unit-keys/D2335_LOWER.xml', 'unit-keys/D2335_COPY.xml'];
      cy.uploadUnitFilesAPI(ids.emptyWsId, files, token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages).to.have.deep.members([
          { objectKey: 'D2335_LOWER.xml', messageKey: duplicate },
          { objectKey: 'D2335_COPY.xml', messageKey: duplicate }
        ]);
      });
      // the unit of the first file, by its name
      cy.getUnitsByWsAPI(ids.emptyWsId, token).then(units => {
        expect(units.status, 'units of the workspace').to.equal(200);
        const ofTheKey = (units.body as UnitInListDto[])
          .filter(unit => unit.key.trim().toUpperCase() === 'D2335')
          .map(unit => [unit.key, unit.name]);
        expect(ofTheKey, 'units of the key').to.deep.equal([['D2335', 'Key D2335']]);
      });
    });
  });
});
