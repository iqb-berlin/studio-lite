import type {
  UnitExportContentsDto, UnitInListDto, UnitMetadataReportDto, UnitOverviewDto, UnitPropertiesDto
} from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  AccessUser, secondaryUser, standardUser, UnitData
} from '../../support/testData';
import { createGroupAdminBaseAPI } from '../../support/helpers/test-base';

// What the reports, the export dialog and the unit list read of the units of a workspace. They ask
// for all the units at once, where they asked for each unit on its own (#2288). The base: the
// first user, an admin in both workspaces of the group; a developer in both; a user in neither.
describe('What the reports and the unit list read of the units of a workspace', () => {
  const unitA: UnitData = {
    shortname: 'R2288A', name: 'Erste', group: '', player: 'iqb-player-aspect@2.4'
  };
  const unitB: UnitData = { shortname: 'R2288B', name: 'Zweite', group: '' };
  const unitC: UnitData = { shortname: 'R2288C', name: 'Dritte', group: '' };
  const unitD: UnitData = { shortname: 'R2288D', name: 'Im zweiten Bereich', group: '' };
  const ids = { wsId: '', secondaryWsId: '' };
  const unitIds: Record<string, string> = {};
  const tokens = { admin: '', developer: '', outsider: '' };
  const userIds = { admin: '', developer: '' };
  const unitPath = (unit: UnitData) => `${ids.wsId}/units/${unitIds[unit.shortname]}`;

  const createUnit = (wsId: string, unit: UnitData) => cy.createUnitAPI(wsId, unit, tokens.admin).then(resp => {
    expect(resp.status, unit.shortname).to.equal(201);
    unitIds[unit.shortname] = String(resp.body);
  });
  const titleEntry = (value: string) => ({
    id: 'title', label: [{ lang: 'de', value: 'Titel' }], value: [{ lang: 'de', value }]
  });
  const patchMetadata = (unit: UnitData, metadata: object) => cy
    .requestWorkspaceAPI('PATCH', `${unitPath(unit)}/metadata`, tokens.admin, metadata)
    .its('status').should('equal', 200);
  const patchProfiles = (unitMDProfile: string, itemMDProfile: string) => cy
    .requestWorkspaceAPI('PATCH', `${ids.wsId}/settings`, tokens.admin, { unitMDProfile, itemMDProfile })
    .its('status').should('equal', 200);

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: standardUser, access: AccessLevel.Developer }, { user: secondaryUser }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      tokens.admin = base.token;
      ids.wsId = base.wsId;
      ids.secondaryWsId = base.secondaryWsId;
    });
    cy.then(() => {
      [unitA, unitB, unitC].forEach(unit => createUnit(ids.wsId, unit));
      createUnit(ids.secondaryWsId, unitD);
      cy.getUserIdAPI(tokens.admin).then(authData => {
        expect(authData.status, 'id of the first user').to.equal(200);
        userIds.admin = String(authData.body.userId);
      });
      [[standardUser, 'developer'], [secondaryUser, 'outsider']].forEach(([user, key]) => {
        const { username, password } = user as typeof standardUser;
        cy.loginAPI(username, password).then(resp => {
          expect(resp.status, `login of ${username}`).to.equal(201);
          tokens[key as 'developer' | 'outsider'] = resp.body.accessToken;
        });
      });
    });
    cy.then(() => {
      cy.getUserIdAPI(tokens.developer).then(authData => {
        expect(authData.status, 'id of the developer').to.equal(200);
        userIds.developer = String(authData.body.userId);
      });
    });
  });

  describe('POST /api/workspaces/{workspace_id}/units/metadata', () => {
    // a POST, as the ids of a large workspace do not fit into the request line, and answered with 200
    const reportOf = (chosen: number[], token: string) => cy
      .requestWorkspaceAPI('POST', `${ids.wsId}/units/metadata`, token, chosen);

    before(() => {
      patchMetadata(unitB, {
        profiles: [{ profileId: 'unit-2288', entries: [titleEntry('Zweite')] }],
        items: [{ id: 'item_10', profiles: [] }, { id: 'item_2', profiles: [] }]
      });
      patchMetadata(unitA, { profiles: [{ profileId: 'unit-2288', entries: [titleEntry('Erste')] }], items: [] });
    });

    it('200 positive test: should give the metadata of the chosen units of the workspace, sorted by key', () => {
      const chosen = [unitB, unitD, unitA].map(unit => Number(unitIds[unit.shortname]));
      reportOf(chosen, tokens.developer).then(resp => {
        expect(resp.status).to.equal(200);
        const report = resp.body as UnitMetadataReportDto[];
        // the unit of the other workspace is left out
        expect(report.map(({ id, key }) => `${id} ${key}`)).to.deep.equal([
          `${unitIds[unitA.shortname]} ${unitA.shortname}`,
          `${unitIds[unitB.shortname]} ${unitB.shortname}`
        ]);
        expect(report.map(({ metadata }) => metadata.profiles?.map(profile => ({
          profileId: profile.profileId,
          values: profile.entries?.map(entry => entry.value)
        })))).to.deep.equal([
          [{ profileId: 'unit-2288', values: [[{ lang: 'de', value: 'Erste' }]] }],
          [{ profileId: 'unit-2288', values: [[{ lang: 'de', value: 'Zweite' }]] }]
        ]);
        expect(report[1].metadata.items?.map(item => item.id)).to.deep.equal(['item_2', 'item_10']);
      });
    });

    it('403 negative test: should keep them from a user who is not in the workspace', () => {
      reportOf([Number(unitIds[unitA.shortname])], tokens.outsider).its('status').should('equal', 403);
    });
  });

  describe('GET /api/workspaces/{workspace_id}/units/export-contents', () => {
    it('200 positive test: should name the player of each unit, as its properties do', () => {
      cy.requestWorkspaceAPI('GET', `${ids.wsId}/units/properties`, tokens.developer).then(properties => {
        expect(properties.status).to.equal(200);
        const playerOf = new Map((properties.body as UnitPropertiesDto[]).map(unit => [unit.id, unit.player]));
        cy.requestWorkspaceAPI('GET', `${ids.wsId}/units/export-contents`, tokens.developer).then(resp => {
          expect(resp.status).to.equal(200);
          const contents = resp.body as UnitExportContentsDto[];
          expect(contents).to.have.length(3);
          contents.forEach(unit => expect(unit.player, `player of ${unit.unitId}`).to.equal(playerOf.get(unit.unitId)));
          expect(contents.find(unit => String(unit.unitId) === unitIds[unitA.shortname])?.player)
            .to.equal(unitA.player);
        });
      });
    });
  });

  // what the overview of the workspace draws of each unit: the modules it names, whether it needs a coding and how
  // large it is
  describe('GET /api/workspaces/{workspace_id}/units/overview', () => {
    const geoGebra = { id: 'GeoGebra.itcr.zip', type: 'FILE_TO_UNPACK' };
    const codingNeededOf = (unit: UnitData) => cy
      .requestWorkspaceAPI('GET', `${ids.wsId}/units/overview`, tokens.developer)
      .then(resp => (resp.body as UnitOverviewDto[]).find(({ id }) => String(id) === unitIds[unit.shortname])
        ?.codingNeeded);

    before(() => {
      cy.updateUnitDefinitionAPI(unitIds[unitB.shortname], ids.wsId, tokens.admin).its('status').should('equal', 200);
      // unit C an information unit, its variables as the editor reports a text: nothing to code (#2135); its
      // definition empty, so that it has no size
      cy.requestWorkspaceAPI('PATCH', `${ids.wsId}/units/${unitIds[unitC.shortname]}/definition`, tokens.admin, {
        definition: '',
        // what a review of it brings along
        dependenciesToPlay: [geoGebra],
        variables: [{
          id: 'text_1',
          alias: 'text_1',
          type: 'no-value',
          format: '',
          multiple: false,
          nullable: false,
          values: [],
          valuePositionLabels: [],
          valuesComplete: false,
          page: ''
        }]
      }).its('status').should('equal', 200);
    });

    it('200 positive test: should name the modules, size and needs of each unit, empty or null without', () => {
      cy.getUnitDefinitionSummaryAPI(unitIds[unitB.shortname], ids.wsId, tokens.developer).then(summary => {
        // the size as the unit check reads it
        expect(summary.body.size, 'size of the definition').to.be.greaterThan(0);
        cy.requestWorkspaceAPI('GET', `${ids.wsId}/units/overview`, tokens.developer).then(resp => {
          expect(resp.status).to.equal(200);
          const overview = (resp.body as UnitOverviewDto[])
            .map(unit => ({ ...unit, id: String(unit.id) }))
            .sort((a, b) => Number(a.id) - Number(b.id));
          expect(overview).to.deep.equal([unitA, unitB, unitC].map(unit => ({
            id: unitIds[unit.shortname],
            editor: '',
            player: unit.player ?? '',
            schemer: '',
            // not known of A without variables; B has something to code, C nothing
            codingNeeded: unit !== unitC,
            definitionSize: unit === unitB ? summary.body.size : null,
            dependenciesToPlay: unit === unitC ? [geoGebra] : []
          })));
        });
      });
    });

    // whether a unit has a scheme, the database answers without sending it
    it('200 positive test: should say a unit with a scheme needs a coding, though it has nothing to code', () => {
      cy.updateUnitSchemeAPI(unitIds[unitC.shortname], ids.wsId, tokens.admin).its('status').should('equal', 200);
      codingNeededOf(unitC).should('equal', true);
    });

    it('403 negative test: should keep them from a user who is not in the workspace', () => {
      cy.requestWorkspaceAPI('GET', `${ids.wsId}/units/overview`, tokens.outsider).its('status').should('equal', 403);
    });
  });

  describe('GET /api/workspaces/{workspace_id}/units/coding-book', () => {
    it('200 positive test: should hold the chosen units of the workspace, and no other', () => {
      const settings = [
        'onlyManual', 'hasOnlyVarsWithCodes', 'generalInstructions', 'derived', 'closed', 'showScore',
        'hideItemVarRelation', 'codeLabelToUpper'
      ].map(setting => `${setting}=false`).join('&');
      const chosen = [unitC, unitD, unitA].map(unit => unitIds[unit.shortname]).join(',');
      cy.requestWorkspaceAPI(
        'GET',
        `${ids.wsId}/units/coding-book?format=json&missingsProfile=&${settings}&id=${chosen}`,
        tokens.developer
      ).then(resp => {
        expect(resp.status).to.equal(200);
        // sent as a docx whatever the format, so not taken for JSON on the way
        const book = (typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body) as { key: string }[];
        expect(book.map(({ key }) => key)).to.deep.equal([unitA.shortname, unitC.shortname]);
      });
    });
  });

  // The interface sends the ids in the body. In the request line of the GET, a selection of about
  // 1,500 six-digit ids was refused with 431, as Node takes no more than 16 KB with the headers (#2300).
  describe('POST /api/workspaces/{workspace_id}/units/coding-book', () => {
    const contentSetting = {
      exportFormat: 'json',
      missingsProfile: '',
      hasOnlyManualCoding: false,
      hasOnlyVarsWithCodes: false,
      hasGeneralInstructions: false,
      hasDerivedVars: false,
      hasClosedVars: false,
      showScore: false,
      hideItemVarRelation: false,
      codeLabelToUpper: false
    };
    // sent as a docx whatever the format, so not taken for JSON on the way, an error as well
    const bodyOf = (resp: Cypress.Response<unknown>) => (
      typeof resp.body === 'string' ? JSON.parse(resp.body) : resp.body
    );

    it('200 positive test: should hold the chosen units of the workspace out of 2,000 ids', () => {
      const ofNoUnit = Array.from({ length: 2000 }, (_, index) => 900000 + index);
      const chosen = [unitC, unitD, unitA].map(unit => Number(unitIds[unit.shortname]));
      cy.requestWorkspaceAPI('POST', `${ids.wsId}/units/coding-book`, tokens.developer, {
        ids: [...chosen, ...ofNoUnit],
        contentSetting
      }).then(resp => {
        expect(resp.status).to.equal(200);
        const book = bodyOf(resp) as { key: string }[];
        expect(book.map(({ key }) => key)).to.deep.equal([unitA.shortname, unitC.shortname]);
      });
    });

    // Taken unchecked, such settings made another book than asked for (#2338)
    [
      { name: 'without a switch', change: { hasDerivedVars: undefined }, field: 'hasDerivedVars' },
      { name: 'with a switch as text', change: { showScore: 'false' }, field: 'showScore' }
    ].forEach(({ name, change, field }) => {
      it(`400 negative test: should refuse settings ${name}, naming the field`, () => {
        cy.requestWorkspaceAPI('POST', `${ids.wsId}/units/coding-book`, tokens.developer, {
          ids: [Number(unitIds[unitA.shortname])],
          contentSetting: { ...contentSetting, ...change }
        }).then(resp => {
          expect(resp.status).to.equal(400);
          expect((bodyOf(resp) as { message: string }).message).to.contain(`contentSetting.${field}`);
        });
      });
    });
  });

  describe('GET /api/workspaces/{workspace_id}/units with the timestamps of the comments', () => {
    it('200 positive test: should date the last comment of someone else on each unit, and not one\'s own', () => {
      const byAdmin = '<p>Vom Admin (#2288)</p>';
      cy.postCommentAPI(ids.wsId, unitIds[unitA.shortname], { body: byAdmin, userName: 'Admin' }, tokens.admin)
        .its('status').should('equal', 201);
      // one's own comments come later, and on a unit without any other
      const ownComment = { body: '<p>Eigener</p>', userName: 'Dev' };
      [unitA, unitB].forEach(unit => {
        cy.postCommentAPI(ids.wsId, unitIds[unit.shortname], ownComment, tokens.developer)
          .its('status').should('equal', 201);
      });
      cy.requestWorkspaceAPI('GET', `${unitPath(unitA)}/comments`, tokens.developer).then(comments => {
        expect(comments.status).to.equal(200);
        const adminComment = (comments.body as { body: string, changedAt: string }[])
          .find(comment => comment.body === byAdmin);
        expect(adminComment, 'comment of the admin').not.to.equal(undefined);
        cy.requestWorkspaceAPI('GET', `${ids.wsId}/units?withLastSeenCommentTimeStamp=true`, tokens.developer)
          .then(resp => {
            expect(resp.status).to.equal(200);
            const lastChanged = (resp.body as UnitInListDto[])
              .map(unit => `${unit.key} ${unit.lastCommentChangedAt}`);
            const none = new Date(0).toISOString();
            expect(lastChanged).to.deep.equal([
              `${unitA.shortname} ${adminComment?.changedAt}`,
              `${unitB.shortname} ${none}`,
              `${unitC.shortname} ${none}`
            ]);
          });
      });
    });
  });

  // After the reads, as it changes the profiles of the workspace
  describe('PATCH /api/workspaces/{workspace_id}/settings with other metadata profiles', () => {
    const ordersOf = (unit: UnitData) => cy
      .requestWorkspaceAPI('GET', `${unitPath(unit)}/metadata`, tokens.developer)
      .then(resp => {
        expect(resp.status).to.equal(200);
        const metadata = resp.body as {
          profiles: { profileId: string, order: number }[],
          items: { profiles: { profileId: string, order: number }[] }[]
        };
        return [
          ...metadata.profiles.map(({ profileId, order }) => `${profileId} ${order}`),
          ...metadata.items[0].profiles.map(({ profileId, order }) => `${profileId} ${order}`)
        ];
      });

    before(() => {
      patchProfiles('unit-2288-a', 'item-2288-a');
      patchMetadata(unitC, {
        profiles: [{ profileId: 'unit-2288-a', entries: [] }, { profileId: 'unit-2288-b', entries: [] }],
        items: [{
          id: 'item_1',
          profiles: [{ profileId: 'item-2288-a', entries: [] }, { profileId: 'item-2288-b', entries: [] }]
        }]
      });
    });

    it('200 positive test: should make the new profiles the current ones of the stored metadata', () => {
      ordersOf(unitC).should('deep.equal', ['unit-2288-a 0', 'unit-2288-b -1', 'item-2288-a 0', 'item-2288-b -1']);
      patchProfiles('unit-2288-b', 'item-2288-b');
      ordersOf(unitC).should('deep.equal', ['unit-2288-a -1', 'unit-2288-b 0', 'item-2288-a -1', 'item-2288-b 0']);
    });
  });

  // The same from the user's side: the group administration saves all workspaces of a user in the
  // group at once. It forgot what the user had seen in every one of them (#2290). Changes who is in
  // the workspaces and ends with the developer back in both, as the block after it expects.
  describe('PATCH /api/workspace-groups/{workspace_group_id}/users/{user_id}/workspaces', () => {
    const seen = '2026-03-04T10:00:00.000Z';
    let groupId = '';
    const setWorkspacesOfDeveloper = (wsIds: string[]) => cy.updateWsByUserAPI(
      userIds.developer,
      groupId,
      wsIds.map(() => AccessLevel.Developer),
      wsIds,
      tokens.admin
    ).its('status').should('equal', 200);
    const lastSeenOfDeveloper = () => cy
      .requestWorkspaceAPI('GET', `${unitPath(unitA)}/comments/last-seen`, tokens.developer);

    before(() => {
      cy.requestWorkspaceAPI('GET', ids.wsId, tokens.admin).then(resp => {
        expect(resp.status, 'group of the workspace').to.equal(200);
        groupId = String(resp.body.groupId);
      });
    });

    it('200 positive test: should keep what a user has seen in a workspace they keep', () => {
      cy.requestWorkspaceAPI(
        'PATCH',
        `${unitPath(unitA)}/comments`,
        tokens.developer,
        { userId: Number(userIds.developer), lastSeenCommentChangedAt: seen }
      ).its('status').should('equal', 200);
      lastSeenOfDeveloper().its('body').should('equal', seen);
      setWorkspacesOfDeveloper([ids.wsId]);
      lastSeenOfDeveloper().its('body').should('equal', seen);
      setWorkspacesOfDeveloper([ids.wsId, ids.secondaryWsId]);
      lastSeenOfDeveloper().its('body').should('equal', seen);
    });

    it('200 positive test: should forget it for a workspace the user leaves and comes back to', () => {
      setWorkspacesOfDeveloper([ids.secondaryWsId]);
      setWorkspacesOfDeveloper([ids.wsId, ids.secondaryWsId]);
      lastSeenOfDeveloper().then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body).not.to.equal(seen);
      });
    });
  });

  // Near the end, as it changes who is in the workspace. It ends with the developer back in it, as
  // the block after it expects.
  describe('PATCH /api/workspaces/{workspace_id}/access', () => {
    const seen = '2026-03-03T10:00:00.000Z';
    const access = (withDeveloper: boolean): AccessUser[] => [
      { id: userIds.admin, access: AccessLevel.Super },
      ...(withDeveloper ? [{ id: userIds.developer, access: AccessLevel.Developer }] : [])
    ];
    const lastSeenOfDeveloper = () => cy
      .requestWorkspaceAPI('GET', `${unitPath(unitA)}/comments/last-seen`, tokens.developer);

    it('200 positive test: should keep what a user who stays has seen of the comments', () => {
      cy.requestWorkspaceAPI(
        'PATCH',
        `${unitPath(unitA)}/comments`,
        tokens.developer,
        { userId: Number(userIds.developer), lastSeenCommentChangedAt: seen }
      ).its('status').should('equal', 200);
      lastSeenOfDeveloper().its('body').should('equal', seen);
      cy.setUsersOfWsAPI(ids.wsId, access(true), tokens.admin).its('status').should('equal', 200);
      lastSeenOfDeveloper().its('body').should('equal', seen);
    });

    it('200 positive test: should forget it for a user who is taken out and comes back', () => {
      cy.setUsersOfWsAPI(ids.wsId, access(false), tokens.admin).its('status').should('equal', 200);
      cy.setUsersOfWsAPI(ids.wsId, access(true), tokens.admin).its('status').should('equal', 200);
      lastSeenOfDeveloper().then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body).not.to.equal(seen);
      });
    });
  });

  // A unit moved in from a workspace the user is not in comes without a row of what they have seen.
  // Reading its comments wrote none, and they stayed new for good (#2297). Last, as it takes the
  // developer out of the second workspace.
  describe('PATCH /api/workspaces/{workspace_id}/units/{unit_id}/comments on a unit moved in', () => {
    const unitE: UnitData = { shortname: 'R2297E', name: 'Verschoben', group: '' };
    const timeOf = (date?: Date) => new Date(date ?? 0).getTime();
    const unitEInList = () => cy
      .requestWorkspaceAPI('GET', `${ids.wsId}/units?withLastSeenCommentTimeStamp=true`, tokens.developer)
      .then(resp => {
        expect(resp.status).to.equal(200);
        return (resp.body as UnitInListDto[]).find(unit => unit.key === unitE.shortname);
      });

    before(() => {
      cy.setUsersOfWsAPI(ids.secondaryWsId, [{ id: userIds.admin, access: AccessLevel.Super }], tokens.admin)
        .its('status').should('equal', 200);
      createUnit(ids.secondaryWsId, unitE);
      cy.then(() => {
        cy.postCommentAPI(
          ids.secondaryWsId,
          unitIds[unitE.shortname],
          { body: '<p>Vor dem Verschieben (#2297)</p>', userName: 'Admin' },
          tokens.admin
        ).its('status').should('equal', 201);
        cy.moveToAPI(ids.secondaryWsId, ids.wsId, unitIds[unitE.shortname], tokens.admin)
          .its('status').should('equal', 200);
      });
    });

    it('200 positive test: should no longer show the comments as new once the user has read them', () => {
      unitEInList().then(unit => {
        expect(timeOf(unit?.lastCommentChangedAt), 'new before reading')
          .to.be.greaterThan(timeOf(unit?.lastSeenCommentChangedAt));
        cy.requestWorkspaceAPI(
          'PATCH',
          `${unitPath(unitE)}/comments`,
          tokens.developer,
          { userId: Number(userIds.developer), lastSeenCommentChangedAt: unit?.lastCommentChangedAt }
        ).its('status').should('equal', 200);
      });
      unitEInList().then(unit => {
        expect(timeOf(unit?.lastSeenCommentChangedAt), 'seen after reading')
          .to.equal(timeOf(unit?.lastCommentChangedAt));
      });
    });
  });

  // An admin outside a workspace has a row of what they have seen there as well (#2297). Saving who is
  // in the workspace, or the workspaces of the admin in the group, forgot it as if they had left it
  // (#2331). Last, as it takes the admin out of the second workspace.
  describe('What an admin outside the workspace has seen of its comments', () => {
    let groupId = '';
    const unitDPath = () => `${ids.secondaryWsId}/units/${unitIds[unitD.shortname]}`;
    const lastSeenOfAdmin = () => cy.requestWorkspaceAPI('GET', `${unitDPath()}/comments/last-seen`, tokens.admin);
    const readAsAdmin = (seen: string) => {
      cy.requestWorkspaceAPI(
        'PATCH',
        `${unitDPath()}/comments`,
        tokens.admin,
        { userId: Number(userIds.admin), lastSeenCommentChangedAt: seen }
      ).its('status').should('equal', 200);
      lastSeenOfAdmin().its('body').should('equal', seen);
    };
    const onlyTheDeveloper = (): AccessUser[] => [{ id: userIds.developer, access: AccessLevel.Developer }];

    before(() => {
      cy.setUsersOfWsAPI(ids.secondaryWsId, onlyTheDeveloper(), tokens.admin).its('status').should('equal', 200);
      cy.requestWorkspaceAPI('GET', ids.wsId, tokens.admin).then(resp => {
        expect(resp.status, 'group of the workspace').to.equal(200);
        groupId = String(resp.body.groupId);
      });
    });

    it('200 positive test: should keep it when the access to the workspace is saved', () => {
      const seen = '2026-03-05T10:00:00.000Z';
      readAsAdmin(seen);
      cy.setUsersOfWsAPI(ids.secondaryWsId, onlyTheDeveloper(), tokens.admin).its('status').should('equal', 200);
      lastSeenOfAdmin().its('body').should('equal', seen);
    });

    it('200 positive test: should keep it when the workspaces of the admin in the group are saved', () => {
      const seen = '2026-03-06T10:00:00.000Z';
      readAsAdmin(seen);
      cy.updateWsByUserAPI(userIds.admin, groupId, [AccessLevel.Super], [ids.wsId], tokens.admin)
        .its('status').should('equal', 200);
      lastSeenOfAdmin().its('body').should('equal', seen);
    });
  });
});
