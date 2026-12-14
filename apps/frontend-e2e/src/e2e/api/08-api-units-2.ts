import type {
  UnitInViewDto, UnitPropertiesDto, WorkspaceInListDto, WorkspaceReportDto
} from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  groupVera,
  group2,
  noId,
  unit1,
  unit2,
  unit3,
  userGroupAdmin,
  user3,
  ws1,
  ws2,
  ws3
} from '../../support/util-api';
import { buildDownloadQuery } from '../../support/api';
import { MyData, ReviewData } from '../../support/testData';

describe('Unit API tests part II', () => {
  describe('75. GET /api/workspaces/{workspace_id}/users/{user_id}', () => {
    it('401 negative test: should deny access to workspace data when no authentication token is provided', () => {
      cy.getWsForUserAPI(
        Cypress.expose(ws1.id),
        Cypress.expose(`id_${Cypress.expose('username')}`),
        noId
      ).then(resp => {
        expect(resp.status).to.equal(401);
      });
    });

    it('404 negative test: should return a not found error when requesting data for a non-existent workspace', () => {
      cy.getWsForUserAPI(
        noId,
        Cypress.expose(`id_${Cypress.expose('username')}`),
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(404);
      });
    });

    it('404 negative test: should return a not found error when providing an invalid user ID', () => {
      cy.getWsForUserAPI(
        Cypress.expose(ws1.id),
        noId,
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(404);
      });
    });

    it('200 positive test: should successfully retrieve workspace information for an authorized user', () => {
      cy.getWsForUserAPI(
        Cypress.expose(ws1.id),
        Cypress.expose(`id_${Cypress.expose('username')}`),
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });
  });

  // The interface builds the Excel file from these figures, in its own language (#2181).
  describe('76. GET /api/workspace-groups/report', () => {
    it('200 positive test: should give an administrator the report over the workspaces of every group', () => {
      cy.getReportAPI(
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        const report = resp.body as WorkspaceReportDto[];
        expect(report.map(row => row.workspaceId))
          .to.include.members([Number(Cypress.expose(ws1.id)), Number(Cypress.expose(ws3.id))]);
      });
    });

    it('403 negative test: should deny workspace report retrieval to a regular user', () => {
      cy.getReportAPI(Cypress.expose(`token_${userGroupAdmin.username}`)).then(
        resp => {
          expect(resp.status).to.equal(403);
        }
      );
    });

    it('401 negative test: should deny workspace report retrieval when no authentication is provided', () => {
      cy.getReportAPI(noId).then(resp => {
        expect(resp.status).to.equal(401);
      });
    });
  });

  describe('77. GET /api/workspace-groups/{workspace_group_id}/report', () => {
    // The database counts the units since #2288; the numbers are those of the units themselves.
    it('200 positive test: should count the units of each workspace of the group', () => {
      const token = Cypress.expose(`token_${Cypress.expose('username')}`);
      cy.getGroupReportAPI(Cypress.expose(groupVera.id), token).then(resp => {
        expect(resp.status).to.equal(200);
        const report = resp.body as WorkspaceReportDto[];
        expect(report).to.have.length.greaterThan(0);
        expect(report.every(row => row.groupId === Number(Cypress.expose(groupVera.id)))).to.equal(true);
        const row = report.find(workspace => workspace.workspaceId === Number(Cypress.expose(ws1.id)));
        cy.generateMetadataReportAPI(Cypress.expose(ws1.id), token).then(unitsResp => {
          const units = unitsResp.body as UnitPropertiesDto[];
          expect(units, 'units of ws1').to.have.length.greaterThan(0);
          expect(row?.unitCount).to.equal(units.length);
          // a unit without a module counts under ''
          const countBy = (moduleOf: (unit: UnitPropertiesDto) => string | undefined) => units
            .reduce<Record<string, number>>((counts, unit) => {
              const module = moduleOf(unit) || '';
              return { ...counts, [module]: (counts[module] ?? 0) + 1 };
            }, {});
          expect(row?.editors, 'editors').to.deep.equal(countBy(unit => unit.editor));
          expect(row?.players, 'players').to.deep.equal(countBy(unit => unit.player));
          expect(row?.schemers, 'schemers').to.deep.equal(countBy(unit => unit.schemer));
          // the newest of the three changes over all units, not the change of the last one (#1983)
          const changes = units
            .flatMap(unit => [unit.lastChangedMetadata, unit.lastChangedDefinition, unit.lastChangedScheme])
            .filter(changed => !!changed)
            .map(changed => new Date(changed as Date).getTime());
          expect(row?.lastChange).to.equal(changes.length ? new Date(Math.max(...changes)).toISOString() : null);
        });
      });
    });

    it('200 positive test: should list the workspaces of the group with the number of their units', () => {
      const token = Cypress.expose(`token_${Cypress.expose('username')}`);
      cy.getWsByGroupAPI(Cypress.expose(groupVera.id), token).then(resp => {
        expect(resp.status).to.equal(200);
        const workspaces = resp.body as WorkspaceInListDto[];
        expect(workspaces).to.have.length.greaterThan(0);
        workspaces.forEach(workspace => {
          cy.getUnitsByWsAPI(String(workspace.id), token).then(units => {
            expect(workspace.unitsCount, workspace.name).to.equal(units.body.length);
          });
        });
      });
    });

    it('401 negative test: should deny the report when no valid credentials are provided', () => {
      cy.getGroupReportAPI(Cypress.expose(group2.id), noId).then(resp => {
        expect(resp.status).to.equal(401);
      });
    });

    it('200 positive test: should give an empty report for a group that does not exist', () => {
      cy.getGroupReportAPI(
        noId,
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body).to.deep.equal([]);
      });
    });

    // Until #1712 the report asked for nothing but a valid token.
    it('200 positive test: should let the admin of the group read its report', () => {
      cy.getGroupReportAPI(
        Cypress.expose(groupVera.id),
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    it('403 negative test: should deny the group to a user with no workspace in it', () => {
      cy.getGroupPropertiesAPI(
        Cypress.expose(groupVera.id),
        Cypress.expose(`token_${user3.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    describe('a member of a workspace in the group (#1712)', () => {
      before(() => {
        cy.setUsersOfWsAPI(
          Cypress.expose(ws2.id),
          [
            { id: Cypress.expose(`id_${Cypress.expose('username')}`), access: AccessLevel.Super },
            { id: Cypress.expose(`id_${userGroupAdmin.username}`), access: AccessLevel.Super },
            { id: Cypress.expose(`id_${user3.username}`), access: AccessLevel.Developer }
          ],
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
        });
      });

      after(() => {
        // ws2 goes back to the two users the following specs count on.
        cy.setUsersOfWsAPI(
          Cypress.expose(ws2.id),
          [
            { id: Cypress.expose(`id_${Cypress.expose('username')}`), access: AccessLevel.Super },
            { id: Cypress.expose(`id_${userGroupAdmin.username}`), access: AccessLevel.Super }
          ],
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
        });
      });

      it('200 positive test: should let a member read the group, which the workspace needs for its states', () => {
        cy.getGroupPropertiesAPI(
          Cypress.expose(groupVera.id),
          Cypress.expose(`token_${user3.username}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
        });
      });

      it('403 negative test: should deny the report to a member who does not administer the group', () => {
        cy.getGroupReportAPI(
          Cypress.expose(groupVera.id),
          Cypress.expose(`token_${user3.username}`)
        ).then(resp => {
          expect(resp.status).to.equal(403);
        });
      });
    });
  });

  // System administrators open every unit as commenters without an individual assignment, and
  // none is written for it -- a row would list them among the workspace's users (#1571).
  describe('a system administrator without an assignment (#1571)', () => {
    before(() => {
      cy.setUsersOfWsAPI(
        Cypress.expose(ws2.id),
        [{ id: Cypress.expose(`id_${userGroupAdmin.username}`), access: AccessLevel.Super }],
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    after(() => {
      // ws2 goes back to the two users the following specs count on.
      cy.setUsersOfWsAPI(
        Cypress.expose(ws2.id),
        [
          { id: Cypress.expose(`id_${Cypress.expose('username')}`), access: AccessLevel.Super },
          { id: Cypress.expose(`id_${userGroupAdmin.username}`), access: AccessLevel.Super }
        ],
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    it('200 positive test: should open the workspace with the commenter level', () => {
      // This answered "workspace not found" before, and the frontend showed nothing.
      cy.getUserWorkspaceAPI(
        Cypress.expose(ws2.id),
        Cypress.expose(`id_${Cypress.expose('username')}`),
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body.userAccessLevel).to.equal(AccessLevel.Commenter);
      });
    });

    it('200 positive test: should list the units of the workspace', () => {
      cy.getUnitsByWsAPI(
        Cypress.expose(ws2.id),
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    it('200 positive test: should leave the administrator out of the workspace\'s users', () => {
      cy.getUsersOfWsAPI(
        Cypress.expose(ws2.id),
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body.map((user: { id: number }) => user.id))
          .not.to.include(Cypress.expose(`id_${Cypress.expose('username')}`));
      });
    });

    it('403 negative test: should not let the administrator write without an assignment that allows it', () => {
      cy.createUnitAPI(
        Cypress.expose(ws2.id),
        unit3,
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });
  });

  // Renaming a workspace, choosing its drop box and creating, changing or deleting its reviews
  // asked WorkspaceGuard alone, so a member with the lowest level could do all of it (#1715).
  describe('a commenter and the routes that change the workspace (#1715)', () => {
    // The guard refuses before the review is looked up, so its id does not have to exist.
    const anyReview: ReviewData = {
      id: parseInt(noId, 10), link: '', name: 'Commenter review', units: []
    };

    before(() => {
      cy.setUsersOfWsAPI(
        Cypress.expose(ws2.id),
        [
          { id: Cypress.expose(`id_${Cypress.expose('username')}`), access: AccessLevel.Super },
          { id: Cypress.expose(`id_${userGroupAdmin.username}`), access: AccessLevel.Super },
          { id: Cypress.expose(`id_${user3.username}`), access: AccessLevel.Commenter }
        ],
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    after(() => {
      // ws2 goes back to the two users the following specs count on.
      cy.setUsersOfWsAPI(
        Cypress.expose(ws2.id),
        [
          { id: Cypress.expose(`id_${Cypress.expose('username')}`), access: AccessLevel.Super },
          { id: Cypress.expose(`id_${userGroupAdmin.username}`), access: AccessLevel.Super }
        ],
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    it('200 positive test: should still let the commenter read the reviews of the workspace', () => {
      cy.getAllReviewAPI(Cypress.expose(ws2.id), Cypress.expose(`token_${user3.username}`)).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    it('403 negative test: should not let a commenter rename the workspace', () => {
      cy.renameWsAPI(Cypress.expose(ws2.id), 'Renamed by a commenter', Cypress.expose(`token_${user3.username}`))
        .then(resp => {
          expect(resp.status).to.equal(403);
        });
    });

    it('403 negative test: should not let a commenter choose the drop box', () => {
      cy.dropboxWsAPI(Cypress.expose(ws2.id), Cypress.expose(ws1.id), Cypress.expose(`token_${user3.username}`))
        .then(resp => {
          expect(resp.status).to.equal(403);
        });
    });

    it('403 negative test: should not let a commenter create a review', () => {
      cy.addReviewAPI(Cypress.expose(ws2.id), 'Commenter review', Cypress.expose(`token_${user3.username}`))
        .then(resp => {
          expect(resp.status).to.equal(403);
        });
    });

    it('403 negative test: should not let a commenter change a review', () => {
      cy.updateReviewAPI(Cypress.expose(ws2.id), anyReview, Cypress.expose(`token_${user3.username}`))
        .then(resp => {
          expect(resp.status).to.equal(403);
        });
    });

    it('403 negative test: should not let a commenter delete a review', () => {
      cy.deleteReviewAPI(Cypress.expose(ws2.id), noId, Cypress.expose(`token_${user3.username}`))
        .then(resp => {
          expect(resp.status).to.equal(403);
        });
    });
  });

  // ***************** IMPORTANT: changes MUST be reported to METHOD TEAM **********************
  describe('78. GET /api/workspaces/{workspace_id} download=true', () => {
    it('200 positive test: should allow downloading unit data from a workspace by ID', () => {
      const unitIds = [Cypress.expose(unit2.shortname)];
      cy.downloadWsUnitsAPI(
        Cypress.expose(ws2.id),
        buildDownloadQuery(unitIds),
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    // An import test, but it has to run here: section 79 deletes the unit it exports.
    it(
      '201 positive test: an export with test takers imports again without a booklet unit (#1710)',
      { defaultCommandTimeout: 100000 },
      () => {
        const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
        const settings = JSON.stringify({
          ...JSON.parse(buildDownloadQuery([Cypress.expose(unit2.shortname)])),
          addTestTakersHot: 1
        });
        cy.getUnitsByWsAPI(Cypress.expose(ws1.id), adminToken).then(before => {
          const idsBefore = before.body.map((u: { id: number }) => u.id);
          cy.exportUnitsAPI(
            Cypress.expose(ws2.id),
            settings,
            Cypress.expose(`token_${userGroupAdmin.username}`)
          ).then(exported => {
            expect(exported.status).to.equal(200);
            // the zip lists its file names uncompressed: the export does contain the test center files
            expect(exported.body).to.include('booklet1.xml');
            expect(exported.body).to.include('booklet1_testtaker.xml');
            cy.importUnitsAPI(Cypress.expose(ws1.id), exported.body, adminToken).then(imported => {
              cy.getUnitsByWsAPI(Cypress.expose(ws1.id), adminToken).then(after => {
                const imports = after.body.filter((u: { id: number }) => !idsBefore.includes(u.id));
                // cleaned up before anything is asserted, so that a failure leaves ws1 as it was
                if (imports.length) {
                  cy.deleteUnitsAPI(
                    imports.map((u: { id: number }) => String(u.id)),
                    Cypress.expose(ws1.id),
                    adminToken
                  );
                }
                cy.then(() => {
                  expect(imported.status).to.equal(201);
                  // the object key is the path inside the zip, e.g. 'export.zip/booklet1_testtaker.xml'
                  const aboutBooklet = imported.body.messages
                    .filter((m: { objectKey: string }) => /(^|\/)booklet1(_testtaker)?\.xml$/.test(m.objectKey));
                  expect(aboutBooklet).to.deep.equal([]);
                  expect(imports.map((u: { key: string }) => u.key)).to.deep.equal([unit2.shortname]);
                });
              });
            });
          });
        });
      }
    );

    // Metadata and coding scheme became optional (#1729): an export without the flags keeps them,
    // one that sets them to false leaves them out, and the dialog's question answers in advance.
    it(
      '200 positive test: should leave out metadata and coding scheme only when asked to (#1729)',
      { defaultCommandTimeout: 100000 },
      () => {
        const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
        const wsId = Cypress.expose(ws1.id);
        cy.getUnitsByWsAPI(wsId, adminToken).then(before => {
          const idsBefore = before.body.map((u: { id: number }) => u.id);
          cy.uploadUnitsAPI(wsId, 'variable_metadata.zip', adminToken).then(() => {
            cy.getUnitsByWsAPI(wsId, adminToken).then(after => {
              const importedIds = after.body
                .filter((u: { id: number }) => !idsBefore.includes(u.id))
                .map((u: { id: number }) => String(u.id));
              const query = JSON.parse(buildDownloadQuery(importedIds));
              cy.getUnitExportContentsAPI(wsId, adminToken).then(contents => {
                cy.exportUnitsAPI(wsId, JSON.stringify(query), adminToken).then(withFiles => {
                  cy.exportUnitsAPI(
                    wsId,
                    JSON.stringify({ ...query, addMetadata: false, addCodingScheme: false }),
                    adminToken
                  ).then(withoutFiles => {
                    // cleaned up before anything is asserted, so that a failure leaves ws1 as it was
                    if (importedIds.length) cy.deleteUnitsAPI(importedIds, wsId, adminToken);
                    cy.then(() => {
                      expect(importedIds).to.have.length(1);
                      expect(contents.status).to.equal(200);
                      expect(contents.body.find((c: { unitId: number }) => String(c.unitId) === importedIds[0]))
                        .to.include({ metadata: true, codingScheme: true });
                      // the zip lists its file names uncompressed
                      expect(withFiles.status).to.equal(200);
                      expect(withFiles.body).to.include('MA_01.vomd');
                      expect(withFiles.body).to.include('MA_01.vocs');
                      expect(withoutFiles.status).to.equal(200);
                      expect(withoutFiles.body).to.include('MA_01.xml');
                      expect(withoutFiles.body).not.to.include('MA_01.vomd');
                      expect(withoutFiles.body).not.to.include('MA_01.vocs');
                    });
                  });
                });
              });
            });
          });
        });
      }
    );

    it('401 negative test: should deny unit download when an invalid authentication token is provided', () => {
      const unitIds = [Cypress.expose(unit2.shortname)];
      cy.downloadWsUnitsAPI(
        Cypress.expose(ws2.id),
        buildDownloadQuery(unitIds),
        noId
      ).then(resp => {
        expect(resp.status).to.equal(401);
      });
    });

    it(
      '404 negative test: should return error when attempting to download a unit ' +
        'that does not exist in the workspace',
      () => {
        const unitIds = [
          Cypress.expose(unit2.shortname),
          Cypress.expose(unit3.shortname)
        ];
        cy.downloadWsUnitsAPI(
          Cypress.expose(ws2.id),
          buildDownloadQuery(unitIds),
          Cypress.expose(`token_${userGroupAdmin.username}`)
        ).then(resp => {
          expect(resp.status).to.equal(404);
        });
      }
    );

    // An unknown id answered 404 and a foreign workspace 403, which told anyone which ids exist.
    it(
      '403 negative test: should refuse a download from a workspace that does not exist' +
        ' like one from a foreign workspace (#1930)',
      () => {
        const unitIds = [Cypress.expose(unit2.shortname)];
        cy.downloadWsUnitsAPI(
          noId,
          buildDownloadQuery(unitIds),
          Cypress.expose(`token_${userGroupAdmin.username}`)
        ).then(resp => {
          expect(resp.status).to.equal(403);
        });
      }
    );

    it('403 negative test: should deny access to workspace downloads for a user without sufficient permissions', () => {
      const unitIds: string[] = [];
      cy.downloadWsUnitsAPI(
        Cypress.expose(ws3.id),
        buildDownloadQuery(unitIds),
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });
  });

  describe('79. DELETE /api/workspaces/{workspace_id}/units', () => {
    it("403 negative test: should deny unit deletion when attempting to delete another user's unit", () => {
      cy.deleteUnitsAPI(
        [Cypress.expose(unit1.shortname)],
        Cypress.expose(ws1.id),
        Cypress.expose(`token_${user3.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    it('401 negative test: should deny unit deletion when no authentication token is provided', () => {
      cy.deleteUnitsAPI(
        [Cypress.expose(unit1.shortname)],
        Cypress.expose(ws1.id),
        noId
      ).then(resp => {
        expect(resp.status).to.equal(401);
      });
    });

    it(
      '403 negative test: should be refused when attempting to delete units ' +
        'from a non-existent workspace',
      () => {
        cy.deleteUnitsAPI(
          [Cypress.expose(unit2.shortname)],
          noId,
          Cypress.expose(`token_${userGroupAdmin.username}`)
        ).then(resp => {
          expect(resp.status).to.equal(403);
        });
      }
    );

    it('403 negative test: should deny unit deletion when providing the wrong workspace for a specific unit', () => {
      cy.deleteUnitsAPI(
        [Cypress.expose(unit2.shortname)],
        Cypress.expose(ws1.id),
        Cypress.expose(`token_${user3.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    it('200 positive test: should allow a regular user to successfully delete multiple units they own', () => {
      // Delete 2 units at time
      const ids = [
        Cypress.expose(unit2.shortname),
        Cypress.expose(unit1.shortname)
      ];

      cy.deleteUnitsAPI(
        ids,
        Cypress.expose(ws2.id),
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });

    it('200 positive test: should delete a selection that did not fit into the query (#2333)', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      const wsId = Cypress.expose(ws1.id);
      const created: string[] = [];
      ['D2333A', 'D2333B', 'D2333C'].forEach(key => {
        cy.createUnitAPI(wsId, { shortname: key, name: key, group: '' }, adminToken).then(resp => {
          expect(resp.status, key).to.equal(201);
          created.push(String(resp.body));
        });
      });
      cy.then(() => {
        // the three units over and over, as every id has to be in the workspace: 2 000 of them made
        // a request line too long for the server, and nothing was deleted
        const ids = Array.from({ length: 2000 }, (_, index) => created[index % created.length]);
        cy.deleteUnitsAPI(ids, wsId, adminToken).its('status').should('equal', 200);
        cy.getUnitsByWsAPI(wsId, adminToken).then(resp => {
          expect(resp.status).to.equal(200);
          const left = (resp.body as { id: number }[]).map(unit => String(unit.id));
          expect(created.filter(id => left.includes(id))).to.deep.equal([]);
        });
      });
    });
  });

  describe('Admin home API tests', () => {
    describe('80. GET /api/my-data', () => {
      it('200 positive test: should allow an authorized user to retrieve their own account profile data', () => {
        cy.getMyData(
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
          expect(resp.body.description).to.equal('first initial user');
        });
      });

      it('401 negative test: should deny access to account data when no valid credentials are provided', () => {
        cy.getMyData(noId).then(resp => {
          expect(resp.status).to.equal(401);
        });
      });

      it('200 positive test: should let a user without any privileges read their own account data', () => {
        // Nothing about this route is privileged -- it answers with the account of whoever the
        // token belongs to. It read 401 while `token_${user3.username}` held no token at all.
        cy.getMyData(Cypress.expose(`token_${user3.username}`)).then(resp => {
          expect(resp.status).to.equal(200);
        });
      });

      it('200 positive test: should allow a superuser to successfully retrieve their own personal data', () => {
        cy.getMyData(Cypress.expose(`token_${userGroupAdmin.username}`)).then(
          resp => {
            expect(resp.status).to.equal(200);
            expect(resp.body.description).to.equal(null);
          }
        );
      });
    });

    describe('81. PATCH /api/my-data', () => {
      let data: MyData;
      let data1: MyData;
      before(() => {
        data = {
          id: `${Cypress.expose(`id_${Cypress.expose('username')}`)}`,
          description: '',
          email: 'first@user.es',
          lastName: 'First',
          firstName: 'User',
          emailPublishApproved: false
        };
        data1 = {
          id: `${Cypress.expose(`id_${userGroupAdmin.username}`)}`,
          description: '',
          email: 'second@user.es',
          lastName: 'Second',
          firstName: 'User',
          emailPublishApproved: false
        };
      });

      it('200 positive test: should allow an authorized user to successfully update their personal data', () => {
        cy.updateMyData(
          Cypress.expose(`token_${Cypress.expose('username')}`),
          data
        ).then(resp => {
          expect(resp.status).to.equal(200);
        });
      });

      // #2134: a comment is signed "last name, first name" -- up to 202 characters, where its column
      // held 100. Section 79 deleted the units of ws2, so the comment gets a unit of its own.
      it('201 positive test: should take a comment from a user whose names come to more than 100 characters', () => {
        const token = Cypress.expose(`token_${Cypress.expose('username')}`);
        const wsId = Cypress.expose(ws2.id);
        const author = `${'L'.repeat(60)}, ${'F'.repeat(60)}`;
        cy.createUnitAPI(wsId, { shortname: 'NAMES2134', name: 'Lange Namen', group: '' }, token).then(unit => {
          expect(unit.status, 'unit').to.equal(201);
          const unitId = String(unit.body);
          cy.updateMyData(token, { ...data, lastName: 'L'.repeat(60), firstName: 'F'.repeat(60) }).then(names => {
            cy.postCommentAPI(wsId, unitId, { body: '<p>Lange Namen</p>', unitId: Number(unitId) }, token)
              .then(comment => {
                cy.getCommentsAPI(wsId, unitId, token).then(comments => {
                  // cleaned up before anything is asserted, so that a failure leaves the account and ws2 as they were
                  cy.deleteUnitsAPI([unitId], wsId, token);
                  cy.updateMyData(token, data);
                  cy.then(() => {
                    expect(names.status, 'names').to.equal(200);
                    expect(comment.status).to.equal(201);
                    expect(comments.body.map((c: { userName: string }) => c.userName)).to.deep.equal([author]);
                  });
                });
              });
          });
        });
      });

      // #2133: a value longer than its column failed in the database, and the user saw a server problem
      it('400 negative test: should refuse a last name longer than the 100 characters of its column', () => {
        cy.updateMyData(
          Cypress.expose(`token_${Cypress.expose('username')}`),
          { ...data, lastName: 'L'.repeat(101) }
        ).then(resp => {
          expect(resp.status).to.equal(400);
        });
      });

      it('403 negative test: should deny a superadmin from updating data belonging to another account', () => {
        cy.updateMyData(
          Cypress.expose(`token_${Cypress.expose('username')}`),
          data1
        ).then(resp => {
          expect(resp.status).to.equal(403);
        });
      });

      it('403 negative test: should deny data updates when attempting to modify a non-existent user record', () => {
        data.id = noId;
        cy.updateMyData(
          Cypress.expose(`token_${Cypress.expose('username')}`),
          data
        ).then(resp => {
          expect(resp.status).to.equal(403);
        });
      });

      it('401 negative test: should deny profile updates when no authentication token is provided', () => {
        cy.updateMyData(noId, data).then(resp => {
          expect(resp.status).to.equal(401);
        });
      });
    });
  });

  describe('82. GET /api/workspace-groups/{workspace_group_id}/users/{user_id}/workspaces', () => {
    before(() => {
      cy.updateWsByUserAPI(
        Cypress.expose(`id_${Cypress.expose('username')}`),
        Cypress.expose(group2.id),
        [4],
        [Cypress.expose(ws3.id)],
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
      });
    });
    // The workspaces of the group in the path, not of every group (#1216): ws3 is group2's only one.
    it('200 positive test: should successfully retrieve the workspace list for an administrator user', () => {
      cy.getWsByUserAPI(
        Cypress.expose(group2.id),
        Cypress.expose(`id_${Cypress.expose('username')}`),
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body.length).to.equal(1);
        expect(resp.body[0].userAccessLevel).to.equal(4);
      });
    });

    it('200 positive test: should successfully retrieve the workspace list for a regular user profile', () => {
      cy.getWsByUserAPI(
        Cypress.expose(groupVera.id),
        Cypress.expose(`id_${userGroupAdmin.username}`),
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        expect(resp.body.length).to.equal(2);
      });
    });

    it(
      '200 positive test: should list only the workspaces in groups the requester administers',
      () => {
        // The administrator works in ws1 and ws2 (groupVera, which userGroupAdmin administers)
        // and in ws3 (group2, which it does not). ws3 used to be handed out as well (#1650).
        cy.getWsByUserAPI(
          Cypress.expose(groupVera.id),
          Cypress.expose(`id_${Cypress.expose('username')}`),
          Cypress.expose(`token_${userGroupAdmin.username}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
          expect(resp.body.length).to.equal(2);
          expect(resp.body.map((workspace: { id: number }) => workspace.id))
            .not.to.include(parseInt(Cypress.expose(ws3.id), 10));
        });
      }
    );

    // The group is in the path, so the guard refuses a group the requester does not administer (#1650, #1216)
    it('403 negative test: should deny the workspaces of a user in a group the requester does not administer', () => {
      cy.getWsByUserAPI(
        Cypress.expose(group2.id),
        Cypress.expose(`id_${Cypress.expose('username')}`),
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    it('401 negative test: should deny access to the user workspace list when no authentication is provided', () => {
      cy.getWsByUserAPI(
        Cypress.expose(groupVera.id),
        Cypress.expose(`id_${Cypress.expose('username')}`),
        noId
      ).then(resp => {
        expect(resp.status).to.equal(401);
      });
    });

    it('404/200 negative test: should return error when requesting workspaces for a non-existent user ID', () => {
      // This test should be negative 404, but it returns an empty array
      cy.getWsByUserAPI(
        Cypress.expose(groupVera.id),
        noId,
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        // expect(resp.status).to.equal(404); should
      });
    });
  });

  describe('83. UPDATE /api/workspace-groups/{workspace_group_id}/users/{user_id}/workspaces', () => {
    it(
      '200 positive test: should allow a group administrator to update workspace ' +
        'access levels for managed users',
      () => {
        // The body structure id different to sweagger.
        cy.updateWsByUserAPI(
          Cypress.expose(`id_${userGroupAdmin.username}`),
          Cypress.expose(groupVera.id),
          [2],
          [Cypress.expose(ws2.id)],
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
        });
      }
    );

    it(
      '403 negative test: should deny workspace access modifications to a user' +
        ' without group administrator role',
      () => {
        cy.updateWsByUserAPI(
          Cypress.expose(`id_${Cypress.expose('username')}`),
          Cypress.expose(groupVera.id),
          [2],
          [Cypress.expose(ws1.id)],
          Cypress.expose(`token_${user3.username}`)
        ).then(resp => {
          expect(resp.status).to.equal(403);
        });
      }
    );

    // It answered 200 until #1005: the group stood in the body and the path named a user, so the
    // guard had nothing to read and asked only whether the caller administers any group at all. The
    // group is in the path since #1216, where the guard reads it.
    it('403 negative test: should deny a group administrator from modifying ' +
      'access in a group they do not manage', () => {
      cy.updateWsByUserAPI(
        Cypress.expose(`id_${Cypress.expose('username')}`),
        Cypress.expose(group2.id),
        [1],
        [Cypress.expose(ws3.id)],
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    it('403 negative test: should deny a workspace that belongs to another group', () => {
      // The ids ride in the same body: administering groupVera must not become the key to ws3,
      // which is group2's.
      cy.updateWsByUserAPI(
        Cypress.expose(`id_${user3.username}`),
        Cypress.expose(groupVera.id),
        [1],
        [Cypress.expose(ws3.id)],
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    it('500 negative test: should return a server error when attempting to modify' +
      ' access without a valid group ID', () => {
      cy.updateWsByUserAPI(
        Cypress.expose(`id_${Cypress.expose('username')}`),
        noId,
        [2],
        [Cypress.expose(ws1.id)],
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(500);
      });
    });

    it(
      '500 negative test: should return a server error when attempting to modify access ' +
        'for a non-existent user record',
      () => {
        cy.updateWsByUserAPI(
          noId,
          Cypress.expose(groupVera.id),
          [4],
          [Cypress.expose(ws1.id)],
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(500);
        });
      }
    );
  });

  describe('84. POST /api/workspaces/{workspace_id}', () => {
    const units = 'test_studio_units_download.zip';
    it(
      '401/500 negative test: should return authentication or server error when uploading units without a token',
      { defaultCommandTimeout: 100000 },
      () => {
        cy.uploadUnitsAPI(Cypress.expose(ws1.id), units, noId).then(resp => {
          expect(resp.status).to.be.oneOf([401, 500]);
        });
      }
    );

    it(
      '404 negative test: should refuse to upload units into a workspace that does not exist',
      { defaultCommandTimeout: 100000 },
      () => {
        cy.uploadUnitsAPI(
          noId,
          units,
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          // a server error until #2357, from the first unit the database refused
          expect(resp.status).to.equal(404);
        });
      }
    );

    it(
      '201 positive test: should allow an authorized administrator to successfully upload unit packages',
      { defaultCommandTimeout: 100000 },
      () => {
        cy.uploadUnitsAPI(
          Cypress.expose(ws1.id),
          units,
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(201);
        });
      }
    );

    // The archive names the date of a scheme for units that bring none, and of a definition for units
    // without content. Taken along, it stood beside "no coding scheme" in the unit (#2261).
    it('200 positive test: should keep the date of a change only for a definition or scheme a unit brings (#2261)',
      () => {
        const token = Cypress.expose(`token_${Cypress.expose('username')}`);
        const wsId = Cypress.expose(ws1.id);
        cy.getUnitsByWsAPI(wsId, token).then(resp => {
          const idOf = (key: string) => {
            const unit = (resp.body as { id: number; key: string }[]).find(u => u.key === key);
            expect(unit, `unit ${key} in the workspace`).to.not.equal(undefined);
            return String(unit?.id);
          };
          // M6_AK0011 brings definition and scheme, M6_AK0013 a definition only, M6_AK0014 neither
          cy.getUnitPropertiesAPI(wsId, idOf('M6_AK0011'), token).then(unit => {
            expect(unit.body.lastChangedDefinition).to.be.a('string');
            expect(unit.body.lastChangedScheme).to.be.a('string');
          });
          cy.getUnitPropertiesAPI(wsId, idOf('M6_AK0013'), token).then(unit => {
            expect(unit.body.lastChangedDefinition).to.be.a('string');
            expect(unit.body.lastChangedScheme).to.equal(null);
          });
          cy.getUnitPropertiesAPI(wsId, idOf('M6_AK0014'), token).then(unit => {
            expect(unit.body.lastChangedDefinition).to.equal(null);
            expect(unit.body.lastChangedScheme).to.equal(null);
          });
        });
      });

    it(
      '201 positive test: should allow unit package uploads for group admin, although' +
        ' they only have developer credentials on the workspace',
      { defaultCommandTimeout: 100000 },
      () => {
        cy.uploadUnitsAPI(
          Cypress.expose(ws2.id),
          units,
          Cypress.expose(`token_${userGroupAdmin.username}`)
        ).then(resp => {
          expect(resp.status).to.be.oneOf([201]);
        });
      }
    );

    it(
      '500/403 negative test: should deny unit package uploads for a user with only developer level permissions',
      { defaultCommandTimeout: 100000 },
      () => {
        cy.updateUsersOfWsAPI(
          Cypress.expose(ws3.id),
          AccessLevel.Developer,
          Cypress.expose(`id_${user3.username}`),
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
        });
        cy.uploadUnitsAPI(
          Cypress.expose(ws3.id),
          units,
          Cypress.expose(`token_${user3.username}`)
        ).then(resp => {
          expect(resp.status).to.be.oneOf([403, 500]);
        });
      }
    );

    it(
      '403/500 negative test: should deny unit package uploads when providing credentials' +
        ' belonging to a different group',
      { defaultCommandTimeout: 100000 },
      () => {
        cy.uploadUnitsAPI(
          Cypress.expose(ws3.id),
          units,
          Cypress.expose(`token_${userGroupAdmin.username}`)
        ).then(resp => {
          expect(resp.status).to.be.oneOf([403, 500]);
        });
      }
    );
  });

  // The admin view links each item to /a/<workspace>/<unit>. Before #1709 the list carried no
  // workspace, and the link put the unit id in its place (#1698).
  describe('GET /api/unit-items', () => {
    it('200 positive test: names the workspace each item\'s unit is in', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      // section 84 imported M6_AK0011, which brings an item, into ws1 and ws2
      cy.getAdminUnitItemsAPI(adminToken).then(resp => {
        expect(resp.status).to.equal(200);
        const items = resp.body.filter((i: { unitKey: string }) => i.unitKey === 'M6_AK0011');
        expect(items.map((i: { workspaceId: number }) => String(i.workspaceId)).sort())
          .to.deep.equal([String(Cypress.expose(ws1.id)), String(Cypress.expose(ws2.id))].sort());
        items.forEach((item: { unitId: number, workspaceId: number }) => {
          cy.getUnitsByWsAPI(String(item.workspaceId), adminToken).then(units => {
            const unit = units.body.find((u: { id: number }) => u.id === item.unitId);
            expect(unit?.key, `unit ${item.unitId} in workspace ${item.workspaceId}`).to.equal('M6_AK0011');
          });
        });
      });
    });

    it('403 negative test: is kept from a user without admin rights', () => {
      cy.getAdminUnitItemsAPI(Cypress.expose(`token_${userGroupAdmin.username}`)).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });
  });

  // The admin view exports the list as CSV, whose column for the workspace stayed empty (#2012).
  describe('GET /api/units', () => {
    it('200 positive test: names the workspace each unit is in', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      // section 84 imported M6_AK0011 into ws1 and ws2, and section 39 renamed ws1
      cy.getAdminUnitsAPI(adminToken).then(resp => {
        expect(resp.status).to.equal(200);
        const units = resp.body.filter((u: { key: string }) => u.key === 'M6_AK0011');
        expect(units.map((u: { workspaceId: number }) => String(u.workspaceId)).sort())
          .to.deep.equal([String(Cypress.expose(ws1.id)), String(Cypress.expose(ws2.id))].sort());
        units.forEach((unit: { workspaceId: number, workspaceName: string }) => {
          cy.getWsNormalAPI(String(unit.workspaceId), adminToken).then(workspace => {
            expect(workspace.body.name, `name of workspace ${unit.workspaceId}`).to.be.a('string').and.not.equal('');
            expect(unit.workspaceName, `workspace of unit ${unit.workspaceId}`).to.equal(workspace.body.name);
          });
        });
      });
    });

    // The list shows the size of each definition, counted in bytes by the database (#2285)
    it('200 positive test: gives the size of each unit\'s definition, and none without one', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      // section 84 imported M6_AK0011, which brings a definition, and M6_AK0014, which brings none, into ws1 and ws2
      cy.getAdminUnitsAPI(adminToken).then(resp => {
        expect(resp.status).to.equal(200);
        const units = resp.body as UnitInViewDto[];
        const withDefinition = units.filter(unit => unit.key === 'M6_AK0011');
        const withoutDefinition = units.filter(unit => unit.key === 'M6_AK0014');
        expect(withDefinition, 'M6_AK0011').to.have.length(2);
        expect(withoutDefinition, 'M6_AK0014').to.have.length(2);
        const [first] = withDefinition;
        cy.getUnitDefinitionAPI(String(first.id), String(first.workspaceId), adminToken).then(definition => {
          const bytes = new Blob([definition.body.definition]).size;
          expect(bytes, 'bytes of the definition').to.be.greaterThan(0);
          expect(withDefinition.map(unit => unit.definitionSize)).to.deep.equal([bytes, bytes]);
          expect(withoutDefinition.map(unit => unit.definitionSize)).to.deep.equal([null, null]);
        });
      });
    });
  });

  describe('a variable list in the VariableInfo 2.0 spelling (#1606, #1708)', () => {
    // What the schemer gets: the 1.x spelling, and `page` back as the empty value that 2.0 dropped.
    // Compared as text, so that a failure shows which variable came back in which spelling
    const inV1 = 'text_1 no-value "" "" | geogebra_1 string "ggb-file" ""';
    const spelling = (variables: { id: string, type: string, format: string, page: string }[]) => variables
      .map(v => `${v.id} ${v.type} ${JSON.stringify(v.format)} ${JSON.stringify(v.page)}`)
      .join(' | ');
    // What is stored, and read back with the definition: the spelling it was sent in (#1708)
    const storedInV2 = 'text_1 NO_VALUE "" | geogebra_1 STRING "GGB_FILE"';
    const typesAndFormats = (variables: { id: string, type: string, format: string }[]) => variables
      .map(v => `${v.id} ${v.type} ${JSON.stringify(v.format)}`)
      .join(' | ');

    it('200 positive test: is stored as sent and handed to the schemer in 1.x when saved from the editor', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      const unit = { shortname: 'VI2_SAVE', name: 'VariableInfo 2.0', group: '' };
      cy.createUnitAPI(Cypress.expose(ws1.id), unit, adminToken).then(created => {
        const unitId = String(created.body);
        cy.updateUnitVariablesAPI(unitId, Cypress.expose(ws1.id), [
          {
            id: 'text_1', alias: 'text_1', type: 'NO_VALUE', format: '', multiple: false, nullable: false
          },
          {
            id: 'geogebra_1', alias: 'geogebra_1', type: 'STRING', format: 'GGB_FILE', multiple: false, nullable: false
          }
        ], adminToken).then(saved => {
          cy.getUnitSchemeAPI(unitId, Cypress.expose(ws1.id), adminToken).then(read => {
            cy.getUnitDefinitionAPI(unitId, Cypress.expose(ws1.id), adminToken).then(stored => {
              cy.deleteUnitsAPI([unitId], Cypress.expose(ws1.id), adminToken);
              cy.then(() => {
                expect(saved.status).to.equal(200);
                expect(spelling(read.body.variables)).to.equal(inV1);
                expect(typesAndFormats(stored.body.variables)).to.equal(storedInV2);
              });
            });
          });
        });
      });
    });

    it('201 positive test: is stored as sent and handed to the schemer in 1.x when imported', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      cy.uploadUnitFilesAPI(
        Cypress.expose(ws1.id),
        ['variable-info-2/VI2_IMPORT.xml', 'variable-info-2/VI2_IMPORT.voud'],
        adminToken
      ).then(imported => {
        cy.getUnitsByWsAPI(Cypress.expose(ws1.id), adminToken).then(units => {
          const unit = units.body.find((u: { key: string }) => u.key === 'VI2_IMPORT');
          expect(unit, 'imported unit').not.to.equal(undefined);
          const unitId = String(unit.id);
          cy.getUnitSchemeAPI(unitId, Cypress.expose(ws1.id), adminToken).then(read => {
            cy.getUnitDefinitionAPI(unitId, Cypress.expose(ws1.id), adminToken).then(stored => {
              // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
              cy.deleteUnitsAPI([unitId], Cypress.expose(ws1.id), adminToken);
              cy.then(() => {
                expect(imported.status).to.equal(201);
                expect(imported.body.messages).to.deep.equal([]);
                expect(spelling(read.body.variables)).to.equal(inV1);
                expect(typesAndFormats(stored.body.variables)).to.equal(storedInV2);
              });
            });
          });
        });
      });
    });
  });

  // A unit without a definition answered 500 when its variables came alone, and kept none of them (#2479). Nor do
  // they date a definition it does not have (#2261).
  describe('a variable list sent without a definition', () => {
    it('200 positive test: is stored for a unit that has no definition, which keeps no date of one', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      const unit = { shortname: 'VARS_ONLY', name: 'Variables only', group: '' };
      cy.createUnitAPI(Cypress.expose(ws1.id), unit, adminToken).then(created => {
        const unitId = String(created.body);
        const variables = [{
          id: 'text_1', alias: 'text_1', type: 'no-value', format: '', multiple: false, nullable: false
        }];
        cy.updateUnitVariablesAPI(unitId, Cypress.expose(ws1.id), variables, adminToken, false).then(saved => {
          cy.getUnitSchemeAPI(unitId, Cypress.expose(ws1.id), adminToken).then(read => {
            cy.getUnitPropertiesAPI(Cypress.expose(ws1.id), unitId, adminToken).then(properties => {
              // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
              cy.deleteUnitsAPI([unitId], Cypress.expose(ws1.id), adminToken);
              cy.then(() => {
                expect(saved.status).to.equal(200);
                expect(read.body.variables.map((v: { id: string }) => v.id)).to.deep.equal(['text_1']);
                expect(properties.body.lastChangedDefinition).to.equal(null);
                expect(properties.body.lastChangedDefinitionUser).to.equal(null);
              });
            });
          });
        });
      });
    });
  });

  // A definition written into the unit XML itself, `<Definition>` instead of `<DefinitionRef>`, was
  // dropped on import together with the variables (#1839).
  describe('an inline definition of an XML unit', () => {
    it('201 positive test: is stored with its variables when imported', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      cy.uploadUnitFilesAPI(Cypress.expose(ws1.id), ['inline-definition/INLINE_DEF.xml'], adminToken).then(imported => {
        cy.getUnitsByWsAPI(Cypress.expose(ws1.id), adminToken).then(units => {
          const unit = units.body.find((u: { key: string }) => u.key === 'INLINE_DEF');
          expect(unit, 'imported unit').not.to.equal(undefined);
          const unitId = String(unit.id);
          cy.getUnitDefinitionAPI(unitId, Cypress.expose(ws1.id), adminToken).then(read => {
            // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
            cy.deleteUnitsAPI([unitId], Cypress.expose(ws1.id), adminToken);
            cy.then(() => {
              expect(imported.status).to.equal(201);
              expect(imported.body.messages).to.deep.equal([]);
              expect(read.body.definition).to.equal('{"type":"aspect-unit-definition","inline":true}');
              expect(read.body.variables.map((v: { id: string }) => v.id)).to.deep.equal(['text_1']);
            });
          });
        });
      });
    });
  });

  // The XML import read the attribute as `schemetype`; the parser runs in XML mode and tells it from
  // the `schemeType` that the export and unit-xml 17.6 write, so every imported unit lost it (#1759).
  describe('the coding scheme type of an XML unit', () => {
    it('201 positive test: is kept when the unit is imported', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      cy.uploadUnitFilesAPI(
        Cypress.expose(ws1.id),
        ['scheme-type/ST_IMPORT.xml', 'scheme-type/ST_IMPORT.voud', 'scheme-type/ST_IMPORT.vocs'],
        adminToken
      ).then(imported => {
        cy.getUnitsByWsAPI(Cypress.expose(ws1.id), adminToken).then(units => {
          const unit = units.body.find((u: { key: string }) => u.key === 'ST_IMPORT');
          expect(unit, 'imported unit').not.to.equal(undefined);
          const unitId = String(unit.id);
          cy.getUnitSchemeAPI(unitId, Cypress.expose(ws1.id), adminToken).then(read => {
            // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
            cy.deleteUnitsAPI([unitId], Cypress.expose(ws1.id), adminToken);
            cy.then(() => {
              expect(imported.status).to.equal(201);
              expect(imported.body.messages).to.deep.equal([]);
              expect(read.body.schemeType).to.equal('iqb-standard@3.2');
            });
          });
        });
      });
    });
  });

  // The import took `complete` over as text, and "false" counted as true (#1987).
  describe('whether the values of an imported XML variable are complete', () => {
    it('201 positive test: is stored as a boolean', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      cy.uploadUnitFilesAPI(
        Cypress.expose(ws1.id),
        ['values-complete/VC_IMPORT.xml', 'values-complete/VC_IMPORT.voud'],
        adminToken
      ).then(imported => {
        cy.getUnitsByWsAPI(Cypress.expose(ws1.id), adminToken).then(units => {
          const unit = units.body.find((u: { key: string }) => u.key === 'VC_IMPORT');
          expect(unit, 'imported unit').not.to.equal(undefined);
          const unitId = String(unit.id);
          cy.getUnitDefinitionAPI(unitId, Cypress.expose(ws1.id), adminToken).then(read => {
            // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
            cy.deleteUnitsAPI([unitId], Cypress.expose(ws1.id), adminToken);
            cy.then(() => {
              expect(imported.status).to.equal(201);
              expect(imported.body.messages).to.deep.equal([]);
              expect(read.body.variables.map((v: { id: string, valuesComplete: unknown }) => [v.id, v.valuesComplete]))
                .to.deep.equal([['open', false], ['closed', true]]);
            });
          });
        });
      });
    });
  });

  // The scheme endpoint refuses a scheme without a list of codings, and on import its error failed
  // the whole upload (#1986).
  describe('a coding scheme without a list of codings', () => {
    it('201 positive test: is reported, and its unit is imported without it beside the others', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      const fixtures = ['IS_BROKEN.xml', 'IS_BROKEN.voud', 'IS_BROKEN.vocs', 'IS_INTACT.xml', 'IS_INTACT.voud',
        'IS_INTACT.vocs'].map(file => `invalid-scheme/${file}`);
      cy.uploadUnitFilesAPI(Cypress.expose(ws1.id), fixtures, adminToken).then(imported => {
        cy.getUnitsByWsAPI(Cypress.expose(ws1.id), adminToken).then(units => {
          const broken = units.body.find((u: { key: string }) => u.key === 'IS_BROKEN');
          const intact = units.body.find((u: { key: string }) => u.key === 'IS_INTACT');
          expect(broken, 'unit with the broken scheme').not.to.equal(undefined);
          expect(intact, 'unit with the intact scheme').not.to.equal(undefined);
          cy.getUnitSchemeAPI(String(broken.id), Cypress.expose(ws1.id), adminToken).then(brokenScheme => {
            cy.getUnitSchemeAPI(String(intact.id), Cypress.expose(ws1.id), adminToken).then(intactScheme => {
              // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
              cy.deleteUnitsAPI([String(broken.id), String(intact.id)], Cypress.expose(ws1.id), adminToken);
              cy.then(() => {
                expect(imported.status).to.equal(201);
                expect(imported.body.messages).to.deep.equal([
                  { objectKey: 'IS_BROKEN.vocs', messageKey: 'unit-upload.api-warning.coding-scheme' }
                ]);
                expect(brokenScheme.body.scheme ?? '').to.equal('');
                expect(JSON.parse(intactScheme.body.scheme)).to.deep.equal({ version: '3.2', variableCodings: [] });
              });
            });
          });
        });
      });
    });
  });

  const jsonSchemeFixtures = ['JS_SCHEME.json', 'JS_SCHEME.voud', 'JS_SCHEME.vocs.json']
    .map(file => `json-scheme/${file}`);

  // The JSON format names no schemer: a unit from a JSON import had none, and its scheme could not be
  // edited until one was chosen for it. It gets the default of the workspace now, as a unit created in
  // the studio does (#2058); ws1 has one since 34.
  describe('the schemer of a unit from a JSON import', () => {
    it('201 positive test: is the default schemer of the workspace', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      const wsId = Cypress.expose(ws1.id);
      cy.getWsNormalAPI(wsId, adminToken).then(workspace => {
        const defaultSchemer = workspace.body.settings?.defaultSchemer;
        expect(defaultSchemer, 'default schemer of ws1').to.be.a('string').and.not.equal('');
        cy.uploadUnitFilesAPI(wsId, jsonSchemeFixtures, adminToken).then(uploaded => {
          cy.getUnitsByWsAPI(wsId, adminToken).then(units => {
            const imported = units.body.find((u: { key: string }) => u.key === 'JS_SCHEME');
            expect(imported, 'unit imported from JSON').not.to.equal(undefined);
            cy.getUnitPropertiesAPI(wsId, String(imported.id), adminToken).then(properties => {
              // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
              cy.deleteUnitsAPI([String(imported.id)], wsId, adminToken);
              cy.then(() => {
                expect(uploaded.status).to.equal(201);
                expect(properties.body.schemer).to.equal(defaultSchemer);
              });
            });
          });
        });
      });
    });
  });

  // The JSON format names no schemer, and the XML export referred to the scheme only with one: a unit
  // from a JSON import, exported as XML and imported again, lost its scheme (#1990).
  describe('the coding scheme of a unit without a schemer', () => {
    it('201 positive test: is imported again from the XML export', () => {
      const adminToken = Cypress.expose(`token_${Cypress.expose('username')}`);
      const wsId = Cypress.expose(ws1.id);
      cy.uploadUnitFilesAPI(wsId, jsonSchemeFixtures, adminToken).then(uploaded => {
        cy.getUnitsByWsAPI(wsId, adminToken).then(units => {
          const fromJson = units.body.find((u: { key: string }) => u.key === 'JS_SCHEME');
          expect(fromJson, 'unit imported from JSON').not.to.equal(undefined);
          // The import gives it the default schemer of ws1 (#2058); taken away again, so that the export
          // runs without one, as for a unit of a workspace without a default
          cy.requestWorkspaceAPI(
            'PATCH',
            `${wsId}/units/${fromJson.id}/properties`,
            adminToken,
            { id: fromJson.id, schemer: '' }
          ).its('status').should('equal', 200);
          cy.exportUnitsAPI(wsId, buildDownloadQuery([String(fromJson.id)]), adminToken).then(exported => {
            cy.deleteUnitsAPI([String(fromJson.id)], wsId, adminToken);
            cy.importUnitsAPI(wsId, exported.body, adminToken).then(reimported => {
              cy.getUnitsByWsAPI(wsId, adminToken).then(after => {
                const fromXml = after.body.find((u: { key: string }) => u.key === 'JS_SCHEME');
                expect(fromXml, 'unit imported from the XML export').not.to.equal(undefined);
                cy.getUnitSchemeAPI(String(fromXml.id), wsId, adminToken).then(read => {
                  // cleaned up before anything else is asserted, so that a failure leaves ws1 as it was
                  cy.deleteUnitsAPI([String(fromXml.id)], wsId, adminToken);
                  cy.then(() => {
                    expect(uploaded.status).to.equal(201);
                    expect(uploaded.body.messages).to.deep.equal([]);
                    expect(exported.status).to.equal(200);
                    expect(reimported.status).to.equal(201);
                    expect(reimported.body.messages).to.deep.equal([]);
                    expect(JSON.parse(read.body.scheme)).to.deep.equal({ version: '3.2', variableCodings: [] });
                  });
                });
              });
            });
          });
        });
      });
    });
  });

  describe('85. GET /api/users/{id}/administered-groups', () => {
    it(
      '200 positive test: should successfully retrieve the list of workspace groups' +
        ' associated with an administrator ID',
      () => {
        cy.getGroupsByUserAPI(
          Cypress.expose(`id_${Cypress.expose('username')}`),
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
          expect(resp.body[0].name).to.equal(group2.name);
        });
      }
    );

    it('403 negative test: should deny workspace group listing to a user with regular profile privileges', () => {
      cy.getGroupsByUserAPI(
        Cypress.expose(`id_${userGroupAdmin.username}`),
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    it(
      '401 negative test: should deny access to the user group list ' +
        'when no valid authentication token is provided',
      () => {
        cy.getGroupsByUserAPI(
          Cypress.expose(`id_${Cypress.expose('username')}`),
          noId
        ).then(resp => {
          expect(resp.status).to.equal(401);
        });
      }
    );

    it('200/404 negative test: should return success but no results when providing a non-existent user ID', () => {
      cy.getGroupsByUserAPI(
        noId,
        Cypress.expose(`token_${Cypress.expose('username')}`)
      ).then(resp => {
        expect(resp.status).to.equal(200);
        // expect(resp.status).to.equal(404); should
        // This test should be negative 404, but it returns an empty array
        expect(resp.body.length).to.equal(0);
      });
    });
  });

  describe('86. PATCH /api/users/{id}/administered-groups', () => {
    it(
      '200 positive test: should allow an administrator to successfully update ' +
        "a user's assigned workspace groups",
      () => {
        cy.updateGroupsByUserAPI(
          Cypress.expose(`id_${Cypress.expose('username')}`),
          [Cypress.expose(group2.id)],
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(200);
        });
      }
    );

    it('403 negative test: should deny regular users from updating workspace group assignments', () => {
      cy.updateGroupsByUserAPI(
        Cypress.expose(`id_${Cypress.expose('username')}`),
        [Cypress.expose(group2.id)],
        Cypress.expose(`token_${userGroupAdmin.username}`)
      ).then(resp => {
        expect(resp.status).to.equal(403);
      });
    });

    it(
      '401 negative test: should deny workspace group updates when no valid authentication credentials' +
        ' are provided',
      () => {
        cy.updateGroupsByUserAPI(
          Cypress.expose(`id_${Cypress.expose('username')}`),
          [Cypress.expose(groupVera.id)],
          noId
        ).then(resp => {
          expect(resp.status).to.equal(401);
        });
      }
    );

    it(
      '500 negative test: should return a server error when attempting to update groups' +
        ' with missing group information',
      () => {
        cy.updateGroupsByUserAPI(
          Cypress.expose(`id_${Cypress.expose('username')}`),
          [noId],
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(500);
        });
      }
    );

    it(
      '500 negative test: should return a server error when attempting to update ' +
        'groups for an invalid user ID',
      () => {
        cy.updateGroupsByUserAPI(
          noId,
          [Cypress.expose(groupVera.id)],
          Cypress.expose(`token_${Cypress.expose('username')}`)
        ).then(resp => {
          expect(resp.status).to.equal(500);
        });
      }
    );
  });
});
