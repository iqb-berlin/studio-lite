import type { RequestReportDto, UnitInListDto } from '@studio-lite-lib/api-dto';
import { buildDownloadQuery } from '../../support/api';
import { createTestBaseAPI } from '../../support/helpers/test-base';

// What the import of unit files reports, and what it creates. Each block has keys of its own.
describe('The unit import', () => {
  let token = '';
  let wsId = '';

  type Message = RequestReportDto['messages'][number];
  const unitsOfWorkspace = () => cy.getUnitsByWsAPI(wsId, token).then(units => {
    expect(units.status, 'units of the workspace').to.equal(200);
    return units.body as UnitInListDto[];
  });
  const idOf = (key: string) => unitsOfWorkspace()
    .then(units => String(units.find(unit => unit.key === key)?.id ?? ''));

  before(() => {
    createTestBaseAPI().then(base => {
      ({ token, wsId } = base);
    });
  });

  // #2358: the report named files that belong to a unit, and what a zip holds besides its files
  describe('report', () => {
    it('names a unit the workspace has once, and none of its files, on importing its export again', () => {
      const files = ['unit-import/R2358.xml', 'unit-import/R2358.voud', 'unit-import/R2358.vocs'];
      cy.uploadUnitFilesAPI(wsId, files, token).then(imported => {
        expect(imported.status, 'first import').to.equal(201);
        expect(imported.body.messages, 'first import').to.deep.equal([]);
      });
      idOf('R2358').then(unitId => {
        cy.exportUnitsAPI(wsId, buildDownloadQuery([unitId]), token).then(exported => {
          expect(exported.status, 'export').to.equal(200);
          cy.importUnitsAPI(wsId, exported.body, token).then(imported => {
            expect(imported.status).to.equal(201);
            expect(imported.body.messages).to.deep.equal([
              { objectKey: 'export.zip/R2358.xml', messageKey: 'unit-patch.duplicate-unit-id' }
            ]);
          });
        });
      });
    });

    it('does not say that the name of a unit the workspace has was shortened', () => {
      cy.uploadUnitFilesAPI(wsId, ['unit-import/R2358_LONGNAME.xml'], token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages).to.deep.equal([
          { objectKey: 'R2358_LONGNAME.xml', messageKey: 'unit-patch.duplicate-unit-id' }
        ]);
      });
    });

    it('passes over the folders of a zip and what a Mac packs beside the files', () => {
      cy.fixture('unit-import/M2358_MAC.zip', 'binary').then(zip => {
        cy.importUnitsAPI(wsId, zip, token).then(imported => {
          expect(imported.status).to.equal(201);
          expect(imported.body.messages).to.deep.equal([]);
        });
      });
      unitsOfWorkspace().then(units => {
        expect(units.map(unit => unit.key)).to.include('M2358');
      });
    });

    it('names a broken companion file as unreadable, and a module as not installed by the import', () => {
      const files = ['unit-import/B2358.xml', 'unit-import/B2358.vouc', 'iqb-player-aspect-3.1.0.html'];
      cy.uploadUnitFilesAPI(wsId, files, token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages as Message[]).to.have.deep.members([
          { objectKey: 'B2358.vouc', messageKey: 'unit-upload.api-warning.file-unreadable' },
          { objectKey: 'iqb-player-aspect-3.1.0.html', messageKey: 'unit-upload.api-warning.module-not-installed' }
        ]);
      });
    });
  });
});
