import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, UnitData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT, startEditing } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Begleitmaterial" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): three categories of the group, two of them with material, the third still empty,
// in a unit being edited. Categories, workspaces and units are invented.
describe('The help chapter on supplementary material', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    unit: UnitData;
    /** under the first category, then under the second */
    notes: [string, string];
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      unit: { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' },
      notes: [
        'Erst gleiche Nenner, dann ungleiche.',
        'Vergleicht Brüche mit Hilfe von Bildern und durch Erweitern.'
      ]
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      unit: { shortname: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' },
      notes: [
        'First equal denominators, then different ones.',
        'Compares fractions with the help of pictures and by expanding them.'
      ]
    }
  ];
  const tag = (id: string, de: string, en: string) => ({
    id, label: [{ lang: 'de', value: de }, { lang: 'en', value: en }]
  });
  const richNoteTags = [
    tag('explanations', 'Erläuterungen', 'Explanations'),
    tag('competences', 'Kompetenzen', 'Competences'),
    tag('sources', 'Quellen', 'Sources')
  ];
  const ids: Record<string, { wsId: string; unitId: string }> = {};

  beforeEach(() => {
    cy.viewport(1000, 720);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(base => {
      const { token } = base;
      cy.getWsGroupsAPI(token).then(groups => {
        const groupId = String((groups.body as { id: number; name: string }[])
          .find(group => group.name === baseGroup)?.id);
        cy.updateGroupSettingsAPI(groupId, { richNoteTags }, token).its('status').should('equal', 200);
      });
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const {
          language, workspace, unit, notes
        } = scenes[i];
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        // the tab is hidden in a new workspace
        cy.updateWsSettingsAPI(wsId, { hiddenRoutes: [] }, token).its('status').should('equal', 200);
        cy.createUnitAPI(wsId, unit, token).then(created => {
          expect(created.status, unit.shortname).to.equal(201);
          const unitId = String(created.body);
          ids[language] = { wsId, unitId };
          notes.forEach((content, category) => {
            cy.requestWorkspaceAPI('POST', `${wsId}/units/${unitId}/rich-notes`, token, {
              unitId: Number(unitId), tagId: richNoteTags[category].id, content: `<p>${content}</p>`
            }).its('status').should('equal', 201);
          });
        });
      });
    });
  });

  scenes.forEach(({ language, prefix }) => {
    describe(language, () => {
      it('shows material under two of three categories', () => {
        const { wsId, unitId } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/rich-notes`).as('loadNotes');
        openIn(prefix, `/a/${wsId}/${unitId}/notes`);
        cy.wait('@loadNotes', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        // being edited, as the buttons to add, change and delete show
        startEditing();
        cy.get('[data-cy="rich-note-edit"]').should('have.length', 2);
        // the list fills the tab: down to the last category
        shoot(cy.get('studio-lite-unit-rich-notes .rich-notes-container'), language, 'rich-notes', container => {
          const box = container.getBoundingClientRect();
          const cards = container.querySelectorAll('.node-card');
          const last = cards[cards.length - 1].getBoundingClientRect();
          return {
            x: box.left, y: box.top, width: box.width, height: last.bottom - box.top + 16
          };
        });
      });
    });
  });
});
