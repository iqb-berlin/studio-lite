import { UnitData } from '../../support/testData';
import { buildDownloadQuery } from '../../support/api';
import { createTestBaseAPI } from '../../support/helpers/test-base';

// A term of a numbered vocabulary keeps its numbering outside the form, however it is stored (#2362).
// Since #2207 the views put the vocabulary's label in place of the stored text. An older value -- saved
// by the form before it kept the numbering apart, or imported from an XML export -- carries its
// numbering in that text only, and lost it in the views and in the export.
describe('The numbering of an older vocabulary value (#2362)', () => {
  const unit: UnitData = { shortname: 'NUM2362', name: 'Nummerierung', group: '' };
  const profile = 'https://w3id.org/iqb/p11/unit/';
  const vocabulary = 'https://w3id.org/iqb/v10/i1/';
  // the field "Leitidee" of the profile, and its first term
  const field = 'w8';
  const term = { id: `${vocabulary}t6h`, label: 'Leitidee Zahl und Operation' };
  const numbered = `1 ${term.label}`;
  let token = '';
  let wsId = '';
  let unitId = '';

  const german = (value: string) => [{ lang: 'de', value }];
  type Text = { lang: string; value: string };
  type Entry = { id: string; value: { id: string; label?: Text[]; annotation?: Text[] }[] };
  type Profiles = { profiles: { profileId: string; entries: Entry[] }[] };
  const fieldOf = (metadata: Profiles): Entry | undefined => metadata.profiles
    .find(stored => stored.profileId === profile)?.entries
    .find(entry => entry.id === field);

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
        unitMDProfile: profile,
        itemMDProfile: ''
      }, token).its('status').should('equal', 200);
      // the views read profile and vocabulary from the database only; this stores both
      cy.getVocabularyMetadataAPI(profile, token).then(resp => {
        expect(resp.status, 'vocabularies of the profile').to.equal(200);
        // a vocabulary that could not be loaded comes as null
        expect(resp.body.map((stored: { id: string } | null) => stored?.id), 'vocabularies of the profile')
          .to.include(vocabulary);
      });
      // as the form saved it before it kept the numbering apart: in the text, without annotation
      cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitId}/metadata`, token, {
        profiles: [{
          profileId: profile,
          order: 0,
          entries: [{
            id: field, label: german('Leitidee'), value: [{ id: term.id, label: german(numbered) }], valueAsText: []
          }]
        }]
      }).its('status').should('equal', 200);
    });
  });

  it('shows the numbering in the metadata', () => {
    cy.getUnitMetadataAPI(wsId, unitId, token).then(resp => {
      expect(resp.status).to.equal(200);
      const entry = fieldOf(resp.body as Profiles) as Entry & { valueAsText: Text[] };
      expect(entry, 'the field "Leitidee"').not.to.equal(undefined);
      expect(entry.valueAsText).to.deep.include({ lang: 'de', value: numbered });
      // resolved in the vocabulary: its label, and the numbering beside it. The stored text has the numbering too.
      expect(entry.value[0].label).to.deep.include({ lang: 'de', value: term.label });
      expect(entry.value[0].annotation).to.deep.equal(german('1'));
    });
  });

  it('writes the numbering into the XML export', () => {
    const settings = JSON.stringify({ ...JSON.parse(buildDownloadQuery([unitId])), exportFormat: 'xml' });
    cy.downloadUnitsByPostAPI(wsId, settings, token).then(exported => {
      expect(exported.status, 'export').to.equal(201);
      cy.task('zipEntryText', { zip: exported.body, name: `${unit.shortname}.vomd` }).then(text => {
        const entry = fieldOf(JSON.parse(String(text)) as Profiles);
        expect(entry, 'the field "Leitidee"').not.to.equal(undefined);
        expect(entry?.value[0].label).to.deep.include({ lang: 'de', value: numbered });
      });
    });
  });
});
