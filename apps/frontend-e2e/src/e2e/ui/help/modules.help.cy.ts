import { AccessLevel } from '@studio-lite/shared-code';
import { importedUnit, modules } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI, deleteTestBaseAPI, importZipAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Editor, Vorschau und Kodierung" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the bar below the preview of a unit with three pages, as the player has reported
// them. The unit comes from the units of the fixtures; only the bar is shown.
describe('The help chapter on editor, preview and coding', () => {
  const zip = 'test_studio_units_download.zip';
  const scenes = [
    { language: 'de', prefix: '', workspace: 'Mathematik 4' },
    { language: 'en', prefix: '/en', workspace: 'Mathematics 4' }
  ];
  const ids: Record<string, { wsId: string; unitId: string }> = {};

  beforeEach(() => {
    cy.viewport(1280, 720);
  });

  before(() => {
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super, zip }).then(base => {
      const { token } = base;
      modules.forEach(module => cy.addModuleAPI(module, token).its('status').should('equal', 201));
      importZipAPI(base.secondaryWsId, zip, token);
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace } = scenes[i];
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        cy.getUnitsByWsAPI(wsId, token).then(units => {
          const unit = (units.body as { id: number; key: string }[])
            .find(({ key }) => key === importedUnit.shortname);
          expect(unit, importedUnit.shortname).to.not.equal(undefined);
          ids[language] = { wsId, unitId: String(unit?.id) };
        });
      });
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  scenes.forEach(({ language, prefix }) => {
    describe(language, () => {
      it('shows the bar below the preview of a unit with three pages', () => {
        const { wsId, unitId } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/properties`).as('loadProps');
        openIn(prefix, `/a/${wsId}/${unitId}/preview`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        cy.get('.wait-animation', { timeout: 30000 }).should('not.exist');
        cy.get('[data-cy="page-navigation-page"]', { timeout: 30000 }).should('have.length', 3);
        shoot(cy.get('studio-lite-preview-bar .page-footer'), language, 'preview-bar');
      });
    });
  });
});
