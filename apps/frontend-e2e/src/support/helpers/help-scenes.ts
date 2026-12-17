/**
 * What the scenes of the help's chapters share (#2524). A scene takes the screenshots a chapter shows, in every
 * language of the help, from invented people, workspaces and units. `npm run help-screenshots` copies the screenshots
 * into apps/frontend/help/img; in any other run the scenes only check that the ways the chapters show can still be
 * taken, and take no screenshot (see {@link shoot}).
 */

/** A language of the help, and the prefix of the studio's addresses in it. */
export interface HelpLanguage {
  language: string;
  prefix: string;
}

export const HELP_LANGUAGES: readonly HelpLanguage[] = [
  { language: 'de', prefix: '' },
  { language: 'en', prefix: '/en' }
];

/**
 * Opens a page of the studio in a language. The studio takes its language from the address when the page loads. A
 * visit that changes only the part after the hash loads nothing, and the router writes the address back in the
 * language of the page: it is replaced and loaded anew, as the language menu does (LanguageService.reloadAt).
 */
export function openIn(prefix: string, path: string): void {
  cy.window().then(win => {
    win.history.replaceState(null, '', `#${prefix}${path}`);
    win.location.reload();
  });
}

/** Every answer of the server leaves the studio's clock alone, which it sets to the server's otherwise. */
export function answerWithoutDate(): void {
  cy.intercept('/api/**', req => {
    req.on('response', res => {
      Reflect.deleteProperty(res.headers, 'date');
    });
  });
}

/** The part of the window an element covers. */
export function boxOf(element: HTMLElement): Cypress.ScreenshotOptions['clip'] {
  const rect = element.getBoundingClientRect();
  return {
    x: rect.left, y: rect.top, width: rect.width, height: rect.height
  };
}

/**
 * Takes the screenshot of the part of the window the element covers, once a dialog or a menu has come to rest, and
 * without the focus ring of the button clicked last. A screenshot of the element itself scrolls to it first, and
 * misses the band, which hangs below the fixed header. Material fades a dialog in only a frame after it opens and
 * moves the focus into it once it has faded in, so a dialog is waited for until it is open and a frame has passed. It
 * ends its animations by taking their class away, which rejects `finished`.
 * Only a run for the help's screenshots takes it: only that run makes the window larger than the viewport
 * (cypress.config.ts). A headless browser otherwise keeps 1280x720, smaller than the viewport of most scenes, and a
 * part of the window beyond it cannot be cut out. The browser learns of the run only through `cy.env`, as
 * `allowCypressEnv` is off.
 */
export function shoot(
  subject: Cypress.Chainable<JQuery<HTMLElement>>,
  language: string,
  name: string,
  box: (element: HTMLElement) => Cypress.ScreenshotOptions['clip'] = boxOf
): void {
  cy.document().should(doc => {
    doc.querySelectorAll('.mat-mdc-dialog-container').forEach(dialog => {
      const open = dialog.classList.contains('mdc-dialog--open') && !dialog.classList.contains('mdc-dialog--opening');
      expect(open, 'a dialog faded in').to.equal(true);
    });
  });
  cy.window().then(win => new Promise(resolve => {
    win.requestAnimationFrame(() => win.requestAnimationFrame(resolve));
  }));
  cy.document().then(doc => {
    (doc.activeElement as HTMLElement | null)?.blur();
    const overlay = doc.querySelector('.cdk-overlay-container');
    return Promise.all((overlay?.getAnimations({ subtree: true }) ?? [])
      .map(animation => animation.finished.catch(() => undefined)));
  });
  subject.then(element => {
    cy.env<{ helpScreenshots?: unknown }>(['helpScreenshots']).then(({ helpScreenshots }) => {
      if (helpScreenshots) {
        cy.screenshot(`help/${language}/${name}`, { capture: 'viewport', overwrite: true, clip: box(element[0]) });
      }
    });
  });
}

/**
 * Gives the first user, as whom the browser is logged in, an invented name: the studio shows it where it names who
 * changed or wrote something, and otherwise the login name of the test account.
 */
export function nameFirstUser(token: string): void {
  cy.getUserIdAPI(token).then(me => {
    cy.updateMyData(token, {
      id: String(me.body.userId), description: '', email: '', firstName: 'Jonas', lastName: 'Berger'
    }).its('status').should('be.oneOf', [200, 204]);
  });
}
