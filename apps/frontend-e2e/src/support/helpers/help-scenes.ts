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

/**
 * A time the scenes give to what the studio shows of when something happened, such as an upload or a comment, so that
 * a screenshot is the same in every run.
 */
export const SCENE_TIME = '2026-03-02T09:30:00.000Z';

/** Changes what the server answers to a GET, in full: not "not modified" to the browser that has the answer already. */
export function answering(url: RegExp, change: (body: unknown) => unknown): void {
  cy.intercept('GET', url, req => {
    Reflect.deleteProperty(req.headers, 'if-none-match');
    Reflect.deleteProperty(req.headers, 'if-modified-since');
    req.continue(res => {
      res.body = change(res.body);
    });
  });
}

/** The fields of an entry that hold a time, those that hold one at all, at the time given. */
function timed(entry: Record<string, unknown>, fields: string[], time: string): Record<string, unknown> {
  return { ...entry, ...Object.fromEntries(fields.filter(field => entry[field]).map(field => [field, time])) };
}

/**
 * What the studio shows of when something happened at the scenes' time, so that a screenshot is the same on every day
 * it is taken: the comments of a unit, a minute apart in the order they were written; when each part of a unit was
 * changed last; when the reviews of a workspace were created and changed. In a workspace and in a review alike.
 */
export function atSceneTime(): void {
  const ofUnit = (part: string) => new RegExp(`/api/(workspaces|reviews)/\\d+/units/\\d+/${part}$`);
  const serverTimes = new Map<string, string>();
  answering(ofUnit('comments'), body => {
    const comments = body as { createdAt: string; changedAt: string }[];
    const times = [...new Set(comments.flatMap(comment => [comment.createdAt, comment.changedAt]))].sort();
    const at = (time: string) => {
      const sceneTime = new Date(Date.parse(SCENE_TIME) + times.indexOf(time) * 60000).toISOString();
      serverTimes.set(sceneTime, time);
      return sceneTime;
    };
    return comments.map(comment => ({
      ...comment, createdAt: at(comment.createdAt), changedAt: at(comment.changedAt)
    }));
  });
  // the comment read last, which the studio sends back, at the server's time: else the unit's comments stay new
  cy.intercept('PATCH', ofUnit('comments'), req => {
    const seen = (req.body as { lastSeenCommentChangedAt?: string }).lastSeenCommentChangedAt;
    if (seen && serverTimes.has(seen)) req.body = { ...req.body, lastSeenCommentChangedAt: serverTimes.get(seen) };
  });
  answering(ofUnit('properties'), body => timed(
    body as Record<string, unknown>,
    ['lastChangedMetadata', 'lastChangedDefinition', 'lastChangedScheme'],
    SCENE_TIME
  ));
  answering(/\/api\/workspaces\/\d+\/reviews$/, body => (body as Record<string, unknown>[])
    .map(review => timed(review, ['createdAt', 'changedAt'], SCENE_TIME)));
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
