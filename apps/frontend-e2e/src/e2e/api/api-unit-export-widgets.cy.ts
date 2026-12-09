import { UnitExportContentsDto } from '@studio-lite-lib/api-dto';
import { UnitData } from '../../support/testData';
import { buildDownloadQuery } from '../../support/api';
import { createTestBaseAPI, deleteTestBaseAPI } from '../../support/helpers/test-base';

// The widgets a unit names travel with the export when asked for (#2435): each once, beside the units,
// as the file the module list serves. A widget that is not installed stays out and stops nothing.
describe('The widgets of an export (#2435)', () => {
  const withWidgets: UnitData = {
    shortname: 'W2435', name: 'With widgets', group: '', player: 'verona-test-player@2.0'
  };
  const without: UnitData = {
    shortname: 'N2435', name: 'Without widgets', group: '', player: 'verona-test-player@2.0'
  };
  const widgetFile = 'verona-test-widget-1.0.0.html';
  let wsId = '';
  let token = '';
  let unitIds: string[] = [];

  // the text of a file in the archive, empty when the archive has no such file
  const exportedFile = (settings: object, name: string) => cy
    .downloadUnitsByPostAPI(wsId, JSON.stringify({
      ...JSON.parse(buildDownloadQuery(unitIds)),
      ...settings
    }), token)
    .then(exported => {
      expect(exported.status, 'export').to.equal(201);
      return cy.task<string>('zipEntryText', { zip: exported.body, name });
    });

  before(() => {
    createTestBaseAPI({ units: [withWidgets, without] }).then(base => {
      token = base.token;
      wsId = base.wsId;
      unitIds = base.unitIds;
      cy.addModuleAPI('verona-test-player-2.0.0.html', token).its('status').should('equal', 201);
      cy.addModuleAPI(widgetFile, token, ['WIDGET']).its('status').should('equal', 201);
    });
    cy.then(() => {
      // the order in which createTestBaseAPI created them
      cy.updateUnitDefinitionAPI(unitIds[0], wsId, token, {
        dependenciesToPlay: [{ id: 'CALC', type: 'WIDGET' }, { id: 'MOLECULE_EDITOR', type: 'WIDGET' }],
        dependenciesToEdit: []
      }).its('status').should('equal', 200);
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  it('200 positive test: should tell the export dialog which units name a widget', () => {
    cy.getUnitExportContentsAPI(wsId, token).then(answer => {
      expect(answer.status).to.equal(200);
      const contents = answer.body as UnitExportContentsDto[];
      expect(contents.find(unit => String(unit.unitId) === unitIds[0])?.widgets, withWidgets.shortname)
        .to.equal(true);
      expect(contents.find(unit => String(unit.unitId) === unitIds[1])?.widgets, without.shortname)
        .to.equal(false);
    });
  });

  ['xml', 'json'].forEach(exportFormat => {
    it(`201 positive test: should lay the widget that is installed beside the units in ${exportFormat}`, () => {
      exportedFile({ exportFormat, addWidgets: true }, widgetFile)
        .should('contain', '"model": "CALC"');
    });
  });

  it('201 positive test: should lay no widget beside the units when only the players are asked for', () => {
    exportedFile({ exportFormat: 'xml', addPlayers: true }, 'verona-test-player-2.0.0.html')
      .should('not.equal', '');
    exportedFile({ exportFormat: 'xml', addPlayers: true }, widgetFile)
      .should('equal', '');
  });
});
