import type { MetadataValuesEntry, UnitMetadataValues } from '@studio-lite-lib/api-dto';
import { RegistryProfile } from '../../../support/metadata/iqbProfile';
import { primaryWorkspace, UnitData } from '../../../support/testData';
import {
  clickIndexTabWorkspace, selectUnit, startEditing, waitForSuccess
} from '../../../support/helpers';
import { createTestBaseAPI } from '../../../support/helpers/test-base';

// A vocabulary field nothing was chosen in is not stored: it starts as an empty list and was saved as an
// entry with the value [] (#2483). A switch left at "no" is an answer and stays.
describe('Metadata vocabulary fields left empty', () => {
  const unit: UnitData = { shortname: 'LEER1', name: 'Leere Felder', group: '' };
  const developer = 'Ana';
  let token = '';
  let wsId = '';
  let unitId = '';

  const openMetadata = (shortname: string): void => {
    cy.intercept({ method: 'GET', pathname: '/api/metadata/vocabularies' }).as('vocabs');
    cy.visitWs(primaryWorkspace);
    selectUnit(shortname);
    startEditing();
    clickIndexTabWorkspace('metadata');
    cy.wait('@vocabs');
  };

  const save = (): void => {
    cy.intercept('PATCH', '/api/workspaces/*/units/*/metadata').as('saveMetadata');
    cy.get('[data-cy="workspace-unit-save-button"]').click();
    waitForSuccess('@saveMetadata');
    // what the server stored is what the form shows: nothing left to save
    cy.get('[data-cy="workspace-unit-save-button"]').should('be.disabled');
  };

  const storedEntries = (id: string): Cypress.Chainable<MetadataValuesEntry[]> => cy
    .getUnitMetadataAPI(wsId, id, token)
    .then(resp => {
      expect(resp.status, 'unit metadata').to.equal(200);
      return ((resp.body as UnitMetadataValues).profiles || []).flatMap(profile => profile.entries || []);
    });

  before(() => {
    createTestBaseAPI({ units: [unit] }).then(base => {
      ({ token, wsId } = base);
      [unitId] = base.unitIds;
    });
    cy.then(() => {
      cy.updateWsSettingsAPI(wsId, {
        defaultEditor: '',
        defaultPlayer: '',
        defaultSchemer: '',
        unitGroups: [],
        stableModulesOnly: true,
        unitMDProfile: RegistryProfile.get('uMA') as string,
        itemMDProfile: ''
      }, token).its('status').should('equal', 200);
    });
  });

  it('stores no vocabulary field nothing was chosen in', () => {
    openMetadata(unit.shortname);
    cy.get('mat-label:contains("Entwickler:in")').type(developer);
    save();

    storedEntries(unitId).then(entries => {
      const unchosen = entries
        .filter(entry => Array.isArray(entry.value) && !entry.value.length)
        .map(entry => entry.id);
      expect(unchosen, 'vocabulary fields nothing was chosen in').to.deep.equal([]);
      const developerEntry = entries.find(entry => entry.label.some(label => label.value === 'Entwickler:in'));
      expect(developerEntry?.value, 'developer').to.deep.equal([{ lang: 'de', value: developer }]);
      // the switches, left at "no"
      const answeredNo = entries
        .filter(entry => (entry.value as unknown as { raw?: string })?.raw === 'false');
      expect(answeredNo, 'switches left at "no"').to.not.have.length(0);
    });
  });
});
