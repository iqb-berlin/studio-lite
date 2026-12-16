import { AccessLevel } from '@studio-lite/shared-code';
import { baseGroup, UnitData, UserData } from '../../../support/testData';
import { clickIndexTabWsgAdmin, FIRST_WORKSPACE_REQUEST_TIMEOUT, startEditing } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';

// The scenes of the help chapter on the edit lock (#2524), in every language of the help: each takes a screenshot
// the chapter shows. `npm run help-screenshots` copies them into apps/frontend/help/img; in any other run they only
// check that the ways the chapter shows can still be taken. The people, workspaces and units are invented, one
// workspace for each language. The browser is logged in as the first user, the group's admin; the other person
// edits a unit through the API.
describe('The help chapter on the edit lock', () => {
  const otherPerson: UserData = {
    username: 'mklein', password: '5678', firstName: 'Mara', lastName: 'Klein'
  };
  interface Scene {
    language: string;
    /** of the studio's addresses in the language */
    prefix: string;
    workspace: string;
    units: UnitData[];
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      units: [
        { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: '' },
        { shortname: 'BRUCH02', name: 'Brüche kürzen', group: '' },
        { shortname: 'BRUCH03', name: 'Dezimalzahlen ordnen', group: '' }
      ]
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [
        { shortname: 'FRAC01', name: 'Comparing fractions', group: '' },
        { shortname: 'FRAC02', name: 'Reducing fractions', group: '' },
        { shortname: 'FRAC03', name: 'Ordering decimals', group: '' }
      ]
    }
  ];
  // of each language: the workspace, and the units in their order
  const ids: Record<string, { wsId: string; unitIds: string[] }> = {};

  // The studio takes its language from the address when the page loads. A visit that changes only the part after the
  // hash loads nothing, and the router writes the address back in the language of the page: it is replaced and loaded
  // anew, as the language menu does (LanguageService.reloadAt).
  const openIn = (prefix: string, path: string) => cy.window().then(win => {
    win.history.replaceState(null, '', `#${prefix}${path}`);
    win.location.reload();
  });
  const openUnit = ({ language, prefix }: Scene, unit = 0) => {
    const { wsId, unitIds } = ids[language];
    cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[unit]}/properties`).as('loadProps');
    openIn(prefix, `/a/${wsId}/${unitIds[unit]}/properties`);
    cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
  };
  const description = () => cy.get('textarea[formcontrolname="description"]');
  // Every answer of the server sets the studio's clock to the server's, as in unit-edit-lock.cy.ts
  const answerWithoutDate = () => cy.intercept('/api/**', req => {
    req.on('response', res => {
      Reflect.deleteProperty(res.headers, 'date');
    });
  });
  // The part of the window the element covers, once a dialog has come to rest, and without the focus ring of the
  // button clicked last. A screenshot of the element itself scrolls to it first, and misses the band, which hangs
  // below the fixed header. Material ends its animations by taking their class away, which rejects `finished`.
  const shoot = (
    subject: Cypress.Chainable<JQuery<HTMLElement>>,
    language: string,
    name: string,
    box: (element: HTMLElement) => Cypress.ScreenshotOptions['clip'] = element => {
      const rect = element.getBoundingClientRect();
      return {
        x: rect.left, y: rect.top, width: rect.width, height: rect.height
      };
    }
  ) => {
    cy.document().then(doc => {
      (doc.activeElement as HTMLElement | null)?.blur();
      const overlay = doc.querySelector('.cdk-overlay-container');
      return Promise.all((overlay?.getAnimations({ subtree: true }) ?? [])
        .map(animation => animation.finished.catch(() => undefined)));
    });
    subject.then(element => {
      cy.screenshot(`help/${language}/${name}`, { capture: 'viewport', overwrite: true, clip: box(element[0]) });
    });
  };
  // ends the editing of a unit with changes, discarding them
  const endEditingUnsaved = (language: string) => {
    cy.intercept('DELETE', '/api/workspaces/*/units/*/lock').as('unlock');
    cy.get('[data-cy="workspace-unit-end-edit-button"]').click();
    cy.translate(language).then(json => cy.clickDialogButton(json.workspace['reject-changes-label']));
    cy.wait('@unlock').its('response.statusCode').should('equal', 200);
  };

  // the same pictures whatever viewport a run is configured with
  beforeEach(() => {
    cy.viewport(1600, 900);
  });

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: otherPerson, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      const workspaces = [base.wsId, base.secondaryWsId];
      expect(scenes.length, 'a workspace of the test base for each language').to.be.at.most(workspaces.length);
      workspaces.slice(0, scenes.length).forEach((wsId, i) => {
        const { language, workspace, units } = scenes[i];
        ids[language] = { wsId, unitIds: [] };
        cy.renameWsAPI(wsId, workspace, base.token).its('status').should('equal', 200);
        units.forEach(unit => {
          cy.createUnitAPI(wsId, unit, base.token).then(created => {
            expect(created.status, unit.shortname).to.equal(201);
            ids[language].unitIds.push(String(created.body));
          });
        });
      });
    });
    cy.loginAPI(otherPerson.username, otherPerson.password).then(session => {
      expect(session.status, 'login of the other person').to.equal(201);
      scenes.forEach(({ language }) => {
        const { wsId, unitIds } = ids[language];
        cy.requestWorkspaceAPI('POST', `${wsId}/units/${unitIds[1]}/lock`, session.body.accessToken)
          .its('status').should('equal', 201);
      });
    });
  });

  scenes.forEach(scene => {
    const { language, prefix, units } = scene;
    describe(language, () => {
      it('shows a unit opened for reading: the band below the header and the bar above the list', () => {
        openUnit(scene);
        cy.get('[data-cy="unit-lock-notice-edit"]').should('be.visible');
        // the band as high as it is, as far as its text and "Edit" go
        shoot(cy.get('.unit-lock-notice-start'), language, 'read-only-band', start => {
          const band = start.closest('.unit-lock-notice')!.getBoundingClientRect();
          return {
            x: band.left, y: band.top, width: start.getBoundingClientRect().right - band.left + 12, height: band.height
          };
        });
        cy.get('[data-cy="units-area-no-access-level"]').should('be.visible');
        shoot(cy.get('studio-lite-units-area .save-area'), language, 'read-only-bar');
      });

      it('shows the bar while editing, after a change', () => {
        openUnit(scene);
        startEditing();
        description().type(language === 'de' ? 'Für die 4. Klasse' : 'For year 4');
        cy.get('[data-cy="workspace-unit-save-button"]').should('be.enabled');
        shoot(cy.get('studio-lite-units-area .save-area'), language, 'editing-bar');
        endEditingUnsaved(language);
      });

      it('shows a unit someone else edits: the lock in the list and the message after "Edit"', () => {
        openUnit(scene);
        cy.contains('studio-lite-unit-table mat-row', units[1].shortname)
          .find('[data-cy="unit-table-lock"]').should('be.visible');
        shoot(cy.contains('studio-lite-unit-table', units[1].shortname), language, 'held-list');

        openUnit(scene, 1);
        // the message names when the lock was taken, which the refusal (423) carries: a fixed time, so that the
        // screenshot is the same in every run
        cy.intercept('POST', '/api/workspaces/*/units/*/lock', req => {
          req.continue(res => {
            expect(res.statusCode, 'the lock refused').to.equal(423);
            res.body.custom.acquiredAt = '2026-03-09T07:15:00.000Z';
          });
        });
        cy.get('[data-cy="workspace-unit-edit-button"]').click();
        cy.get('[data-cy="unit-lock-dialog-holder"]').should('contain.text', otherPerson.lastName);
        shoot(cy.get('mat-dialog-container'), language, 'held-dialog');
        cy.get('[data-cy="unit-lock-dialog-close"]').click();
      });

      it('shows the question after 30 minutes without input, with changes unsaved', () => {
        openUnit(scene);
        startEditing();
        description().type(language === 'de' ? 'Noch nicht gespeichert' : 'Not saved yet');
        // only the date moves on, as in unit-edit-lock.cy.ts: the timers of the page run as they do
        answerWithoutDate();
        cy.clock(Date.now(), ['Date']).tick(31 * 60 * 1000);
        cy.get('[data-cy="unit-lock-dialog-discard"]').should('be.visible');
        shoot(cy.get('mat-dialog-container'), language, 'unsaved-question');

        cy.intercept('DELETE', '/api/workspaces/*/units/*/lock').as('unlock');
        cy.get('[data-cy="unit-lock-dialog-discard"]').click();
        cy.wait('@unlock').its('response.statusCode').should('equal', 200);
        cy.get('[data-cy="workspace-unit-edit-button"]').should('exist');
      });

      it('shows the lock in the group administration', () => {
        openIn(prefix, '/home');
        cy.get(`[data-cy="home-group-settings-${baseGroup}"]`).click();
        clickIndexTabWsgAdmin('units');
        // the table holds the units of the whole group, of both languages: only the one someone edits is left
        cy.get('[data-cy="search-filter-input"]').type(units[1].shortname);
        cy.get('studio-lite-units tbody tr').should('have.length', 1)
          .find('[data-cy="wsg-admin-unit-lock"]').should('be.visible');
        // the columns up to the lock: the table is wider than the window
        shoot(cy.get('studio-lite-units table'), language, 'group-admin-locks', table => {
          const { left, top } = table.getBoundingClientRect();
          return {
            x: left,
            y: top,
            width: table.querySelector('th.mat-column-lock')!.getBoundingClientRect().right - left + 16,
            height: table.querySelector('tbody tr')!.getBoundingClientRect().bottom - top
          };
        });
      });
    });
  });
});
