import type { MetadataValuesEntry, UnitMetadataValues } from '@studio-lite-lib/api-dto';
import { RegistryProfile } from '../../../support/metadata/iqbProfile';
import { primaryWorkspace, UnitData } from '../../../support/testData';
import {
  clickIndexTabWorkspace, selectUnit, startEditing, waitForSuccess
} from '../../../support/helpers';
import { createTestBaseAPI } from '../../../support/helpers/test-base';

// A field that holds nothing is not stored: a vocabulary field starts as an empty list and was saved as an entry
// with the value [] (#2483), a text emptied again as an empty text (#2495), a time set back to 0:00 as 0 (#2496).
// Every switch starts at "no": once a field of the profile holds a value they are stored, until then not. A profile
// left without entries is not stored either.
describe('Metadata fields left empty', () => {
  const unit: UnitData = { shortname: 'LEER1', name: 'Leere Felder', group: '' };
  const emptiedUnit: UnitData = { shortname: 'LEER2', name: 'Geleerte Felder', group: '' };
  const developer = 'Ana';
  let token = '';
  let wsId = '';
  let unitId = '';
  let emptiedUnitId = '';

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

  const storedProfiles = (id: string): Cypress.Chainable<NonNullable<UnitMetadataValues['profiles']>> => cy
    .getUnitMetadataAPI(wsId, id, token)
    .then(resp => {
      expect(resp.status, 'unit metadata').to.equal(200);
      return (resp.body as UnitMetadataValues).profiles || [];
    });

  const storedEntries = (id: string): Cypress.Chainable<MetadataValuesEntry[]> => storedProfiles(id)
    .then(profiles => profiles.flatMap(profile => profile.entries || []));

  before(() => {
    createTestBaseAPI({ units: [unit, emptiedUnit] }).then(base => {
      ({ token, wsId } = base);
      [unitId, emptiedUnitId] = base.unitIds;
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

  it('stores no text emptied again, no time set back to 0:00, and then no switch at "no"', () => {
    const named = ['Entwickler:in', 'Aufgabenzeit'];
    // the fields of the two named, by the name the entry is stored with
    const storedNames = () => storedEntries(emptiedUnitId).then(entries => entries
      .flatMap(entry => entry.label.map(label => label.value))
      .filter(name => named.includes(name)));
    const seconds = () => cy.get('mat-form-field:contains("Aufgabenzeit")').last().find('input').eq(1);

    openMetadata(emptiedUnit.shortname);
    cy.get('mat-label:contains("Entwickler:in")').type(developer);
    seconds().type('30');
    save();
    storedNames().should('have.members', named);

    cy.get('mat-label:contains("Entwickler:in")').closest('mat-form-field').find('input')
      .clear();
    seconds().clear().type('0');
    save();
    // nothing else holds a value: the switches, at "no" as they started, go too, and the profile with them
    storedProfiles(emptiedUnitId).should('deep.equal', []);
  });
});
