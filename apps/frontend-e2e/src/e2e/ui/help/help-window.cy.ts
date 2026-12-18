import { AccessLevel } from '@studio-lite/shared-code';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { baseGroup, primaryWorkspace } from '../../../support/testData';
import { createGroupAdminBaseAPI, GroupAdminBase } from '../../../support/helpers/test-base';

// The help window (#2525): the studio's help beside the page, opened from the header and from the band below it. What
// the help pages say is not checked here (help-files.spec.ts), only that the window shows the page asked for.
describe('The help window', () => {
  // the page the window shows, with its title, once the frame has loaded it: before the end of the loading, a click
  // in its search field may leave the field without the focus, which Cypress reports as a disabled element (#2594)
  const shows = (path: string, title: string) => cy.get('[data-cy="help-window-frame"]').should(frame => {
    const page = frame[0] as HTMLIFrameElement;
    expect(`${page.contentWindow?.location.pathname}${page.contentWindow?.location.hash}`).to.equal(path);
    expect(page.contentDocument?.querySelector('h1')?.textContent).to.equal(title);
    expect(page.contentDocument?.readyState, 'the page loaded').to.equal('complete');
  });
  // the group with its workspaces, built for the first test that needs it: the reset before the spec, not before each
  // test, empties the database, and the browser stays logged in from one test to the next
  let built: GroupAdminBase | undefined;
  const base = (): Cypress.Chainable<GroupAdminBase> => (built ? cy.wrap(built) :
    createGroupAdminBaseAPI({ users: [], firstUserAccess: AccessLevel.Super }).then(created => {
      built = created;
      return created;
    }));

  it('opens at the chapter on the login before the login, also in another language, and a chapter at its title', () => {
    cy.visit('/');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/account.html#login', 'Anmelden, Sitzung und Konto');

    // a change of language reloads the studio, as the language menu does
    cy.window().then(win => {
      win.history.replaceState(null, '', '#/en/');
      win.location.reload();
    });
    shows('/help/en/account.html#login', 'Logging in, session and account');

    // the window is narrow, and the list of chapters stands above the text: the start page opens at the top, a
    // chapter without a section at its title, below the list (#2565)
    const frameDocument = (frame: JQuery<HTMLElement>): Document => (frame[0] as HTMLIFrameElement).contentDocument!;
    cy.get('[data-cy="help-window-home"]').click();
    shows('/help/en/index.html', 'Studio help');
    cy.get('[data-cy="help-window-frame"]').should(frame => {
      expect(frameDocument(frame).defaultView?.scrollY, 'the start page scrolled').to.equal(0);
    });
    cy.get('[data-cy="help-window-frame"]').then(frame => {
      cy.wrap(frameDocument(frame).body).find('nav a[href="unit-lock.html"]').click();
    });
    shows('/help/en/unit-lock.html', 'Edit lock');
    cy.get('[data-cy="help-window-frame"]').should(frame => {
      const page = frameDocument(frame);
      expect(page.querySelector('nav')?.getBoundingClientRect().bottom, 'the list of chapters ends').to.be.at.most(0);
      expect(page.querySelector('h1')?.getBoundingClientRect().top, 'the title').to.be.within(0, 20);
    });

    cy.get('[data-cy="help-window-close"]').click();
    cy.get('[data-cy="help-window"]').should('not.exist');
  });

  // The search over the whole help lives in the help's pages (#2575): its list of sections comes with the help's
  // build, and its hits are links that the frame follows. Which sections a query finds, and in which order,
  // help-search.spec.ts checks.
  it('finds sections of the whole help and opens the page at the one chosen, also on the page shown', () => {
    const inFrame = (selector: string) => cy.get('[data-cy="help-window-frame"]')
      .its('0.contentDocument.body').find(selector);
    // the list of sections arrives late, so that Enter comes before it
    cy.intercept('GET', /\/help\/de\/search\.json/, request => {
      request.on('response', response => {
        response.setDelay(1000);
      });
    });
    cy.visit('/');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/account.html#login', 'Anmelden, Sitzung und Konto');

    // Enter opens the first hit once the list is there, here a section of the page shown: the page comes back, at
    // that section
    inFrame('.search-field').type('Kennwort ändern{enter}');
    shows('/help/de/account.html#password', 'Anmelden, Sitzung und Konto');
    inFrame('.search-results').should('not.be.visible');
    inFrame('.page').should('be.visible');
    inFrame('.search-field').should('have.value', '');
    // the window keeps the section, though it loaded no page
    cy.reload();
    shows('/help/de/account.html#password', 'Anmelden, Sitzung und Konto');

    inFrame('.search-field').type('xyzzy');
    inFrame('.search-results').should('be.visible').and('have.text', 'Keine Treffer');
    inFrame('.page').should('not.be.visible');

    inFrame('.search-field').clear().type('Kennwort ändern');
    inFrame('.search-results li a').first().should('have.text', 'Anmelden, Sitzung und Konto › Kennwort ändern');
    inFrame('.search-results mark').should('exist');

    // the start page up to its list of chapters, here where it tells how the window is moved
    inFrame('.search-field').clear().type('Titelleiste verschieben');
    inFrame('.search-results li a').first().should('have.attr', 'href', 'index.html');

    inFrame('.search-field').clear().type('Bearbeitungssperre');
    inFrame('.search-results li a').first().should('have.attr', 'href', 'unit-lock.html').click();
    shows('/help/de/unit-lock.html', 'Bearbeitungssperre');
    cy.get('[data-cy="help-window-close"]').click();
  });

  it('opens where the help tells more about the band, and stays open in the studio, which stays usable', () => {
    const unitIds: string[] = [];
    let workspace = '';
    base().then(({ wsId, token }) => {
      workspace = wsId;
      ['BRUCH01', 'BRUCH02'].forEach(shortname => {
        cy.createUnitAPI(wsId, { shortname, name: shortname, group: '' }, token).then(created => {
          expect(created.status, shortname).to.equal(201);
          unitIds.push(String(created.body));
        });
      });
      cy.then(() => {
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitIds[0]}/properties`).as('loadProps');
        cy.visit(`/#/a/${wsId}/${unitIds[0]}/properties`);
        cy.wait('@loadProps', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
      });
    });

    // a unit opened to read by someone who may edit it
    cy.get('[data-cy="unit-lock-notice-help"]').click();
    shows('/help/de/unit-lock.html#read-only', 'Bearbeitungssperre');
    // the window opens below the band, whose close button stays free
    cy.get('[data-cy="unit-lock-notice-close"]').should(close => {
      const box = close[0].getBoundingClientRect();
      const middle = close[0].ownerDocument.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      expect(close[0].contains(middle), 'the close button at its middle').to.equal(true);
    });

    // the page behind it is used while the window is open
    cy.contains('studio-lite-unit-table mat-row', 'BRUCH02').click();
    cy.location('hash').should(hash => expect(hash).to.contain(`/${unitIds[1]}/`));
    cy.get('[data-cy="help-window"]').should('be.visible');

    cy.reload();
    shows('/help/de/unit-lock.html#read-only', 'Bearbeitungssperre');

    cy.visit('/#/home');
    cy.get('[data-cy="help-window"]').should('be.visible');
    cy.get('[data-cy="app-help"]').click();
    cy.get('[data-cy="help-window"]').should('not.exist');

    // the header opens the chapter of the page it is on (#2524)
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/start-page.html', 'Startseite');
    cy.get('[data-cy="help-window-close"]').click();
    cy.then(() => cy.visit(`/#/a/${workspace}`));
    cy.contains('studio-lite-unit-table mat-row', 'BRUCH01').should('be.visible');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/workspace.html', 'Der Arbeitsbereich');

    // with a unit open, its tab decides the chapter
    cy.get('[data-cy="help-window-close"]').click();
    cy.then(() => cy.visit(`/#/a/${workspace}/${unitIds[0]}/preview`));
    cy.get('[data-cy="unit-preview-iframe"]').should('exist');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/modules.html#preview', 'Editor, Vorschau und Kodierung');

    // above the page, also above what the page lifts with a z-index of its own, as the filter of the comments: in the
    // view of 1600 x 900 px (cypress.config.ts), the window stands at its first place over the filter
    cy.then(() => cy.visit(`/#/a/${workspace}/${unitIds[0]}/comments`));
    cy.get('studio-lite-comment-filter').should(filter => {
      const box = filter[0].getBoundingClientRect();
      const middle = filter[0].ownerDocument.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      expect(middle?.closest('[data-cy="help-window"]'), 'the help window at the filter\'s middle').to.not.equal(null);
    });
    // the window stays open from one page to the next, and from one test to the next
    cy.get('[data-cy="help-window-close"]').click();
  });

  // In the administrations the tab decides the chapter, and its section (#2524).
  it('opens in the workspace group administration the chapter on the tab shown', () => {
    base().then(({ token }) => {
      cy.getWsGroupsAPI(token).then(groups => {
        expect(groups.status, 'groups').to.equal(200);
        const group = (groups.body as { id: number; name: string }[]).find(({ name }) => name === baseGroup);
        expect(group, baseGroup).to.not.equal(undefined);
        cy.visit(`/#/wsg-admin/${group?.id}/workspaces`);
      });
    });
    cy.contains('mat-row', primaryWorkspace).should('be.visible');
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/group-workspaces.html', 'Arbeitsbereiche der Gruppe');
    cy.get('[data-cy="help-window-close"]').click();

    cy.get('[data-cy="wsg-admin-routes-unit-items"]').click();
    cy.location('hash').should('match', /\/unit-items$/);
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/group-units.html#items', 'Aufgaben und Items der Gruppe');
    cy.get('[data-cy="help-window-close"]').click();
  });

  // Whoever reviews by the link of a review is not in the studio: of its help, the window shows the chapter on
  // reviewing alone, with an account as well, and offers no module (#2524). The button lies beside the review's own
  // button for comments, which the review lays over the header (#2256).
  it('shows in a review the chapter on reviewing alone, and the button beside the one for comments', () => {
    base().then(({ secondaryWsId: wsId, token }) => {
      cy.createUnitAPI(wsId, { shortname: 'BRUCH01', name: 'BRUCH01', group: '' }, token).then(unit => {
        expect(unit.status, 'unit').to.equal(201);
        cy.addReviewAPI(wsId, 'Brüche', token).then(review => {
          expect(review.status, 'review').to.equal(201);
          cy.requestWorkspaceAPI('PATCH', `${wsId}/reviews/${review.body}`, token, {
            id: Number(review.body),
            name: 'Brüche',
            settings: { reviewConfig: { canComment: true }, bookletConfig: {} },
            units: [Number(unit.body)]
          }).its('status').should('equal', 200);
          cy.visit(`/#/review/${review.body}`);
        });
      });
    });
    cy.get('.continue-button a').click();
    cy.get('studio-lite-add-comment-button button').should('be.enabled');

    // the comment button lies left of the help button, and the help button is free at its middle
    cy.get('studio-lite-add-comment-button button').then(comment => {
      cy.get('[data-cy="app-help"]').should(help => {
        const box = help[0].getBoundingClientRect();
        expect(comment[0].getBoundingClientRect().right, 'the comment button ends').to.be.at.most(box.left);
        const middle = help[0].ownerDocument.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        expect(help[0].contains(middle), 'the help button at its middle').to.equal(true);
      });
    });
    cy.get('[data-cy="app-help"]').click();
    shows('/help/de/review.html', 'Eine Aufgabenfolge durchsehen');
    cy.get('[data-cy="help-window-frame"]').should(frame => {
      const page = (frame[0] as HTMLIFrameElement).contentDocument;
      expect(page?.querySelector('nav'), 'the list of chapters').to.equal(null);
      expect(page?.querySelector('header a.home'), 'the link to the start page').to.equal(null);
      expect(page?.querySelector('header .search'), 'the search over all chapters').to.equal(null);
    });
  });
});
