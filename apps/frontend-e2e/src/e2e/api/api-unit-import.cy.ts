import type {
  ProfileMetadataValues, ProfileValues, RequestReportDto, UnitInListDto, UnitMetadataValues, UnitRichNotesDto
} from '@studio-lite-lib/api-dto';
import { AccessLevel } from '@studio-lite/shared-code';
import { buildDownloadQuery } from '../../support/api';
import { createTestBaseAPI } from '../../support/helpers/test-base';

// What the import of unit files reports, and what it creates. Each block has keys of its own.
describe('The unit import', () => {
  let token = '';
  let userId = '';
  let wsId = '';

  type Message = RequestReportDto['messages'][number];
  const unitsOfWorkspace = () => cy.getUnitsByWsAPI(wsId, token).then(units => {
    expect(units.status, 'units of the workspace').to.equal(200);
    return units.body as UnitInListDto[];
  });
  const idOf = (key: string) => unitsOfWorkspace()
    .then(units => String(units.find(unit => unit.key === key)?.id ?? ''));
  const schemeOf = (key: string) => idOf(key).then(unitId => cy.getUnitSchemeAPI(unitId, wsId, token)
    .then(scheme => {
      expect(scheme.status, `scheme of ${key}`).to.equal(200);
      return scheme.body as { scheme: string | null };
    }));
  // the unit's export in the format given, with what is added; the unit is deleted, so that the export can come back
  const exportAndDelete = (key: string, format: 'xml' | 'json', added: object = {}) => idOf(key).then(unitId => {
    const settings = JSON.stringify({ ...JSON.parse(buildDownloadQuery([unitId])), exportFormat: format, ...added });
    return cy.downloadUnitsByPostAPI(wsId, settings, token).then(exported => {
      expect(exported.status, `${format} export`).to.equal(201);
      cy.deleteUnitsAPI([unitId], wsId, token).its('status').should('equal', 200);
      return cy.wrap(exported.body as string);
    });
  });

  // the names a unit's notes give their tags where the group does not know them (#2359)
  const unitIdIn = (workspaceId: string, key: string) => cy.getUnitsByWsAPI(workspaceId, token)
    .then(units => String((units.body as UnitInListDto[]).find(unit => unit.key === key)?.id ?? ''));
  const tagLabelsOf = (workspaceId: string, key: string) => unitIdIn(workspaceId, key)
    .then(unitId => cy.getUnitRichNotesAPI(workspaceId, unitId, token))
    .then(notes => {
      expect(notes.status, `rich notes of ${key}`).to.equal(200);
      return (notes.body as UnitRichNotesDto).notes.map(note => note.tagLabel);
    });

  before(() => {
    createTestBaseAPI().then(base => {
      ({ token, userId, wsId } = base);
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

  // #2357: an error in one unit failed the whole upload without its report, or cost the rest of the unit
  describe('errors', () => {
    const keys = () => unitsOfWorkspace().then(units => units.map(unit => unit.key));

    it('takes a date it cannot read for none', () => {
      const files = ['unit-import/D2357_DATE.xml', 'unit-import/D2357_EMPTY.xml'];
      cy.uploadUnitFilesAPI(wsId, files, token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages).to.deep.equal([]);
      });
      keys().then(imported => expect(imported).to.include.members(['D2357A', 'D2357B']));
    });

    it('names a comments or rich notes file that is no list as unreadable, and imports the unit without it', () => {
      const files = ['unit-import/L2357.xml', 'unit-import/L2357.vouc', 'unit-import/L2357.vorn'];
      cy.uploadUnitFilesAPI(wsId, files, token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages as Message[]).to.have.deep.members([
          { objectKey: 'L2357.vouc', messageKey: 'unit-upload.api-warning.file-unreadable' },
          { objectKey: 'L2357.vorn', messageKey: 'unit-upload.api-warning.file-unreadable' }
        ]);
      });
      keys().then(imported => expect(imported).to.include('L2357'));
    });

    it('names a unit index with a number as key as no index', () => {
      cy.uploadUnitFilesAPI(wsId, ['unit-import/N2357.json'], token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages).to.deep.equal([
          { objectKey: 'N2357.json', messageKey: 'unit-upload.api-warning.json-parse' }
        ]);
      });
    });

    it('names a damaged entry of a zip, and unpacks the others', () => {
      cy.fixture('unit-import/Z2357_BROKEN.zip', 'binary').then(zip => {
        cy.importUnitsAPI(wsId, zip, token).then(imported => {
          expect(imported.status).to.equal(201);
          expect(imported.body.messages).to.deep.equal([
            { objectKey: 'export.zip/Z2357B.xml', messageKey: 'unit-upload.api-warning.zip-entry' }
          ]);
        });
      });
      keys().then(imported => {
        expect(imported).to.include('Z2357A');
        expect(imported).not.to.include('Z2357B');
      });
    });

    it('names the file with a value too long, and imports the rest of the unit', () => {
      const files = ['unit-import/V2357.xml', 'unit-import/V2357.vomd', 'unit-import/V2357.vocs'];
      cy.uploadUnitFilesAPI(wsId, files, token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages).to.deep.equal([
          { objectKey: 'V2357.vomd', messageKey: 'unit-upload.api-warning.value-too-long' }
        ]);
      });
      schemeOf('V2357').then(scheme => expect(scheme.scheme).to.contain('variableCodings'));
    });

    it('names a file the database refuses, and imports the rest of the unit', () => {
      const files = ['unit-import/P2357.xml', 'unit-import/P2357.vomd', 'unit-import/P2357.vocs'];
      cy.uploadUnitFilesAPI(wsId, files, token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages).to.deep.equal([
          { objectKey: 'P2357.vomd', messageKey: 'unit-upload.api-warning.part-failed' }
        ]);
      });
      schemeOf('P2357').then(scheme => expect(scheme.scheme).to.contain('variableCodings'));
    });
  });

  // #2360: the export lays the files of such a key into a folder, and named them with it: the import, which looks
  // beside the unit file, found none of them, and the unit came back empty
  describe('a key with "/"', () => {
    const key = 'S2360/16';

    before(() => {
      const files = ['unit-import/S2360.xml', 'unit-import/S2360.voud', 'unit-import/S2360.vocs'];
      cy.uploadUnitFilesAPI(wsId, files, token).then(imported => {
        expect(imported.body.messages, 'import of the unit').to.deep.equal([]);
      });
    });

    (['xml', 'json'] as const).forEach(format => {
      it(`comes back whole from its ${format.toUpperCase()} export`, () => {
        exportAndDelete(key, format).then(zip => {
          cy.importUnitsAPI(wsId, zip, token).then(imported => {
            expect(imported.status).to.equal(201);
            expect(imported.body.messages).to.deep.equal([]);
          });
        });
        idOf(key).then(unitId => {
          cy.getUnitDefinitionAPI(unitId, wsId, token).then(definition => {
            expect(definition.body.definition, 'definition').to.contain('aspect-unit-definition');
          });
        });
        schemeOf(key).then(scheme => expect(scheme.scheme, 'scheme').to.contain('variableCodings'));
      });
    });
  });

  // #2483, #2495, #2496: a unit downloaded before them holds the fields that hold nothing as entries: vocabulary
  // fields nothing was chosen in with [], texts emptied again, times set back to 0:00. Such a download is
  // imported, and the import leaves them out. The XML download carries them as they were stored; the JSON
  // download has always left the [] out.
  describe('a unit downloaded with fields that hold nothing', () => {
    const key = 'V2483';
    const phones = {
      id: 'iqb_phones',
      label: [{ lang: 'de', value: 'Kopfhörereinsatz' }],
      value: [{
        id: 'https://w3id.org/iqb/v24/kh/b6h', label: [{ lang: 'de', value: 'optional' }], annotation: []
      }]
    };
    const unchosen = {
      id: 'iqb_school_type', label: [{ lang: 'de', value: 'Schulform' }], value: [], valueAsText: []
    };
    const emptied = {
      id: 'iqb_author', label: [{ lang: 'de', value: 'Entwickler:in' }], value: [{ lang: 'de', value: '' }]
    };
    const timeAtZero = {
      id: 'iqb_time_unit',
      label: [{ lang: 'de', value: 'Aufgabenzeit' }],
      value: { raw: '0', asText: [{ lang: 'de', value: '00:00' }] }
    };
    const entriesOf = (unitId: string) => cy.getUnitMetadataAPI(wsId, unitId, token).then(read => {
      expect(read.status, 'metadata of the unit').to.equal(200);
      return ((read.body as UnitMetadataValues).profiles || []).flatMap(profile => profile.entries || []);
    });

    // the unit as a save before #2483 left it: the API stores the metadata as they come
    before(() => {
      cy.createUnitAPI(wsId, { shortname: key, name: 'Leere Auswahl', group: '' }, token)
        .then(created => String(created.body))
        .then(unitId => {
          cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitId}/metadata`, token, {
            profiles: [{
              profileId: 'https://w3id.org/iqb/p2483/unit/', order: 0, entries: [unchosen, phones, emptied, timeAtZero]
            }]
          }).its('status').should('equal', 200);
          entriesOf(unitId).then(entries => expect(entries.map(entry => entry.id), 'stored before the export')
            .to.deep.equal(['iqb_school_type', 'iqb_phones', 'iqb_author', 'iqb_time_unit']));
        });
    });

    it('imports its XML download without them', () => {
      exportAndDelete(key, 'xml').then(zip => {
        cy.importUnitsAPI(wsId, zip, token).then(imported => {
          expect(imported.status).to.equal(201);
          expect(imported.body.messages).to.deep.equal([]);
        });
      });
      idOf(key).then(unitId => entriesOf(unitId)).then(entries => {
        expect(entries.map(entry => entry.id), 'imported').to.deep.equal(['iqb_phones']);
        expect(entries[0].value, 'the concept chosen, with its empty annotation').to.deep.equal(phones.value);
      });
    });
  });

  // #2484: an older studio wrote yes/no and numbers as plain strings, their only text beside them in valueAsText.
  // Such a download comes in with every text, though valueAsText itself is no longer stored.
  describe('a unit downloaded from an older studio', () => {
    const key = 'V2484';
    const german = (value: string) => [{ lang: 'de', value }];
    const texts = {
      unit: {
        iqb_spf: german('ja'),
        iqb_time_unit: german('01:02'),
        iqb_author: german('Ana'),
        iqb_phones: german('optional')
      },
      item: { iqb_time_item: german('01:02'), iqb_spf: german('nein') }
    };
    const metadataOf = (unitId: string) => cy.getUnitMetadataAPI(wsId, unitId, token).then(read => {
      expect(read.status, 'metadata of the unit').to.equal(200);
      return read.body as UnitMetadataValues;
    });
    const textsOf = (holder?: ProfileMetadataValues) => Object.fromEntries((holder?.profiles || [])
      .flatMap(profile => (profile.entries || []).map(entry => [entry.id, entry.valueAsText])));
    const showsEveryText = () => idOf(key).then(metadataOf).then(metadata => {
      expect(textsOf(metadata), 'texts of the unit').to.deep.equal(texts.unit);
      expect(textsOf(metadata.items?.[0]), 'texts of the item').to.deep.equal(texts.item);
    });
    // the item's profiles as they are stored: this endpoint adds no valueAsText
    const storedWithOwnTexts = () => idOf(key).then(unitId => metadataOf(unitId).then(metadata => cy
      .requestWorkspaceAPI('GET', `${wsId}/units/${unitId}/items/${metadata.items?.[0].uuid}/metadata`, token)
      .then(stored => {
        expect(stored.status, 'stored profiles of the item').to.equal(200);
        expect((stored.body as ProfileValues[]).flatMap(profile => profile.entries), 'stored entries').to.deep.equal([
          { id: 'iqb_time_item', label: german('Itemzeit'), value: { raw: '62', asText: german('01:02') } },
          { id: 'iqb_spf', label: german('Für SPF geeignet'), value: { raw: 'false', asText: german('nein') } }
        ]);
      })));
    const comesBackFrom = (format: 'xml' | 'json') => {
      exportAndDelete(key, format).then(zip => {
        cy.importUnitsAPI(wsId, zip, token).its('body.messages').should('deep.equal', []);
      });
      showsEveryText();
    };

    it('is imported with every text, stored in the values', () => {
      cy.uploadUnitFilesAPI(wsId, ['unit-import/V2484.xml', 'unit-import/V2484.vomd'], token).then(imported => {
        expect(imported.status).to.equal(201);
        expect(imported.body.messages).to.deep.equal([]);
      });
      showsEveryText();
      storedWithOwnTexts();
    });

    it('stores them the same way when its metadata are sent back as they were read', () => {
      idOf(key).then(unitId => metadataOf(unitId).then(metadata => {
        cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${unitId}/metadata`, token, metadata)
          .its('status').should('equal', 200);
      }));
      storedWithOwnTexts();
      showsEveryText();
    });

    it('comes back with every text from its XML and its JSON export', () => {
      comesBackFrom('xml');
      comesBackFrom('json');
    });
  });

  // #2359: a note under a tag its group does not know stood under "unassigned", with nothing to say what it had been
  describe('a note under a tag of another group', () => {
    const ownTag = { id: 'own-tag', label: [{ lang: 'de', value: 'Eigene Kategorie' }] };
    let otherWsId = '';

    // a group with a tag of its own, and a workspace in it with two units whose notes are filed under it
    before(() => {
      cy.createGroupAPI({ id: '', name: 'Gruppe 2359' }, token, { richNoteTags: [ownTag] }).then(group => {
        expect(group.status, 'group with a tag of its own').to.equal(201);
        cy.createWsAPI(String(group.body), { id: '', name: 'Bereich 2359' }, token).then(ws => {
          expect(ws.status, 'workspace in it').to.equal(201);
          otherWsId = String(ws.body);
          cy.setUsersOfWsAPI(otherWsId, [{ id: userId, access: AccessLevel.Super }], token)
            .its('status').should('equal', 200);
          const files = ['G2359', 'W2359'].flatMap(key => [`unit-import/${key}.xml`, `unit-import/${key}.vorn`]);
          cy.uploadUnitFilesAPI(otherWsId, files, token).then(imported => {
            expect(imported.body.messages, 'import of the units').to.deep.equal([]);
          });
        });
      });
    });

    it('keeps the name its source gave the tag, and its export passes it on', () => {
      cy.uploadUnitFilesAPI(wsId, ['unit-import/T2359.xml', 'unit-import/T2359.vorn'], token).then(imported => {
        expect(imported.body.messages, 'import').to.deep.equal([]);
      });
      tagLabelsOf(wsId, 'T2359').should('deep.equal', ['Hinweis aus anderer Gruppe']);
      exportAndDelete('T2359', 'json', { addRichNotes: true }).then(zip => {
        cy.importUnitsAPI(wsId, zip, token).its('body.messages').should('deep.equal', []);
      });
      tagLabelsOf(wsId, 'T2359').should('deep.equal', ['Hinweis aus anderer Gruppe']);
    });

    it('gives the notes of a unit moved into another group the name the group it left gives the tag', () => {
      unitIdIn(otherWsId, 'G2359').then(unitId => {
        cy.moveToAPI(otherWsId, wsId, unitId, token).its('body.messages').should('deep.equal', []);
      });
      tagLabelsOf(wsId, 'G2359').should('deep.equal', ['Eigene Kategorie']);
    });

    it('gives the notes of a workspace moved into another group the name the group it left gives the tag', () => {
      cy.createGroupAPI({ id: '', name: 'Gruppe 2359 ohne eigene Kategorien' }, token).then(group => {
        expect(group.status, 'group without tags of its own').to.equal(201);
        cy.moveWsAPI(otherWsId, String(group.body), token).its('status').should('equal', 200);
      });
      tagLabelsOf(otherWsId, 'W2359').should('deep.equal', ['Eigene Kategorie']);
    });
  });

  // #2368: a note whose tag its group gives up stood under "unassigned", with nothing to say what it had been
  describe('a note whose group gives up its tag', () => {
    const ownTag = { id: 'own-tag-2368', label: [{ lang: 'de', value: 'Bisherige Kategorie' }] };
    const newTag = { id: 'new-tag-2368', label: [{ lang: 'de', value: 'Neue Kategorie' }] };
    let globalTags: string[] | object[] | undefined;

    // the reset before each spec leaves the settings
    before(() => {
      cy.getRichNoteTagsConfigAPI(token).then(config => {
        expect(config.status, 'global tags').to.equal(200);
        globalTags = config.body;
      });
    });
    after(() => {
      if (globalTags) cy.patchRichNoteTagsConfigAPI(globalTags, token).its('status').should('equal', 200);
    });

    it('keeps the name when the group admin gives up the tag of the group', () => {
      cy.createGroupAPI({ id: '', name: 'Gruppe 2368' }, token, { richNoteTags: [ownTag] }).then(group => {
        expect(group.status, 'group with a tag of its own').to.equal(201);
        const groupId = String(group.body);
        cy.createWsAPI(groupId, { id: '', name: 'Bereich 2368' }, token).then(ws => {
          expect(ws.status, 'workspace in it').to.equal(201);
          const groupWsId = String(ws.body);
          cy.setUsersOfWsAPI(groupWsId, [{ id: userId, access: AccessLevel.Super }], token)
            .its('status').should('equal', 200);
          cy.uploadUnitFilesAPI(groupWsId, ['unit-import/B2368.xml', 'unit-import/B2368.vorn'], token)
            .its('body.messages').should('deep.equal', []);
          cy.updateGroupSettingsAPI(groupId, { richNoteTags: [newTag] }, token).its('status').should('equal', 200);
          tagLabelsOf(groupWsId, 'B2368').should('deep.equal', ['Bisherige Kategorie']);
        });
      });
    });

    it('keeps the name when the administrator gives up a tag of the groups without tags of their own', () => {
      cy.patchRichNoteTagsConfigAPI([ownTag], token).its('status').should('equal', 200);
      cy.uploadUnitFilesAPI(wsId, ['unit-import/S2368.xml', 'unit-import/S2368.vorn'], token)
        .its('body.messages').should('deep.equal', []);
      cy.patchRichNoteTagsConfigAPI([newTag], token).its('status').should('equal', 200);
      tagLabelsOf(wsId, 'S2368').should('deep.equal', ['Bisherige Kategorie']);
    });
  });
});
