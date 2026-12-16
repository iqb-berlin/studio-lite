import { defineConfig } from 'cypress';
import { nxE2EPreset } from '@nx/cypress/plugins/cypress-preset';
import { copyFileSync, mkdirSync, readFileSync } from 'fs';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { join } from 'path';
import { Client } from 'pg';
import AdmZip from 'adm-zip';
import coverageTask from '@cypress/code-coverage/task';
// The release version, sent as the `app-version` header the API compares against (#1643)
import packageJson from '../../package.json';

const cypressJsonConfig = {
  fileServerFolder: '.',
  fixturesFolder: './src/fixtures',
  video: true,
  videosFolder: '../../dist/cypress/apps/frontend-e2e/videos',
  screenshotsFolder: '../../dist/cypress/apps/frontend-e2e/screenshots',
  chromeWebSecurity: false,
  specPattern: 'src/e2e/**/*.cy.{js,jsx,ts,tsx}',
  supportFile: 'src/support/e2e.ts'
};

/** A connection to the database the API under test uses; the caller ends it. */
async function connectDatabase(): Promise<Client> {
  // Destructured instead of accessed: process.env is an index signature,
  // so tsconfig's noPropertyAccessFromIndexSignature forbids the dot while
  // eslint's dot-notation forbids the bracket -- destructuring is the one
  // spelling both accept (#1590).
  const {
    DB_HOST, POSTGRES_HOST, DB_PORT, POSTGRES_PORT, DB_USER,
    POSTGRES_USER, DB_PASSWORD, POSTGRES_PASSWORD, DB_NAME, POSTGRES_DB
  } = process.env;
  const client = new Client({
    host: DB_HOST || POSTGRES_HOST || 'db',
    port: Number(DB_PORT || POSTGRES_PORT || 5432),
    user: DB_USER || POSTGRES_USER || 'root',
    password: DB_PASSWORD || POSTGRES_PASSWORD || 'root-password',
    database: DB_NAME || POSTGRES_DB || 'studio-lite'
  });

  await client.connect();
  return client;
}

/**
 * The vocabularies the profiles of the specs name, as their hosts answer them: `<address>index.jsonld`, or the
 * address itself where it names a `.json` file, with `id` set to the address as the API stores it (#2424). They are
 * written before every spec, so the API serves them from the database at once, and a host that keeps the API
 * waiting, as skohub.io does under load, fails no spec (#2428). A copy that has aged does no harm: the API's refresh
 * in the background replaces it as soon as the host answers. To refresh the file, fetch every address in it again.
 */
const metadataVocabularies = readFileSync(join(__dirname, 'src/fixtures/metadata-vocabularies.json'), 'utf8');

/**
 * Empties what a spec builds: users, workspace groups with all they hold, resource packages and the
 * defaults naming them. Modules, other settings and metadata profiles stay; the vocabularies of the
 * test profiles are written where missing ({@link metadataVocabularies}).
 */
async function resetDatabase(): Promise<null> {
  const client = await connectDatabase();
  try {
    // A row already stored stays: the API may have refreshed it from its host
    await client.query(
      'INSERT INTO "public"."metadata_vocabulary" ' +
      '("id", "type", "title", "description", "hasTopConcept", "@context") ' +
      'SELECT "id", "type", "title", "description", "hasTopConcept", "@context" ' +
      'FROM jsonb_to_recordset($1::jsonb) AS v(' +
      '"id" VARCHAR, "type" VARCHAR, "title" JSONB, "description" JSONB, "hasTopConcept" JSONB, "@context" JSONB) ' +
      'ON CONFLICT ("id") DO NOTHING;',
      [metadataVocabularies]
    );
    await client.query(
      'TRUNCATE TABLE  "public"."resource_package" RESTART IDENTITY;'
    );
    // The defaults name packages, which are gone now; a setting kept would point at nothing,
    // or at the package of the same name the next spec installs (#1358).
    await client.query(
      'DELETE FROM "public"."setting" WHERE "key" = \'resource-package-defaults\';'
    );
    await client.query(
      'TRUNCATE TABLE  "public"."user" RESTART IDENTITY CASCADE;'
    );
    await client.query(
      'TRUNCATE TABLE  "public"."workspace_group" RESTART IDENTITY CASCADE;'
    );
  } finally {
    await client.end();
  }

  return null;
}

/**
 * Moves a session's last activity back by the given minutes, as if its user had left the browser
 * alone: a spec cannot wait for a session to become inactive (#2383). Answers how many sessions it moved.
 */
async function idleSession({ sessionId, minutes }: { sessionId: string; minutes: number }): Promise<number> {
  const client = await connectDatabase();
  try {
    const result = await client.query(
      'UPDATE "public"."user_session" SET "last_activity" = NOW() - make_interval(mins => $2) ' +
      'WHERE "session_id" = $1;',
      [sessionId, minutes]
    );
    return result.rowCount ?? 0;
  } finally {
    await client.end();
  }
}

let outsideHost: Server | undefined;
let outsideAnswer: unknown = null;

/**
 * The name under which the API reaches the machine Cypress runs on. Unset, the API runs on the same machine, as in
 * the pipeline of a pull request; in a container of its own, as in the release pipeline, the compose file names the
 * Cypress container here. Destructured, as in connectDatabase (#1590).
 */
const { E2E_OUTSIDE_HOST_NAME: outsideHostName } = process.env;

/**
 * A host outside the studio for the API to fetch profiles and vocabularies from, on the machine Cypress runs on: it
 * answers every request with the JSON given, or without one keeps every request waiting, as skohub.io sometimes
 * does (#2426). The setting holds for the requests that come after it. Answers the host's address, ending in a slash.
 */
async function outsideHostAnswering({ answer }: { answer: unknown }): Promise<string> {
  outsideAnswer = answer;
  if (!outsideHost) {
    const host = createServer((request, response) => {
      if (outsideAnswer == null) return;
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(outsideAnswer));
    });
    // reached from another container, on every address of this one
    await new Promise<void>(resolve => { host.listen(0, outsideHostName ? undefined : '127.0.0.1', resolve); });
    outsideHost = host;
  }
  return `http://${outsideHostName || '127.0.0.1'}:${(outsideHost.address() as AddressInfo).port}/`;
}

/**
 * The text of one file in a zip the API sent, which a spec holds as a binary string: the files inside are
 * compressed, only their names can be read from the zip itself. Empty if the zip has no such file.
 */
function zipEntryText({ zip, name }: { zip: string; name: string }): string {
  return new AdmZip(Buffer.from(zip, 'binary')).readAsText(name);
}

/**
 * Puts a screenshot of the help's scenes, named `help/<language>/<name>`, where the help's build takes it from
 * (#2524). Only with `--env.helpScreenshots=1`, as `npm run help-screenshots` passes it.
 */
function keepHelpScreenshot(details: Cypress.ScreenshotDetails): void {
  const [, language, name] = /^help\/([a-z]+)\/([a-z0-9-]+)$/.exec(details.name ?? '') ?? [];
  if (!language) return;
  const directory = join(__dirname, '../frontend/help/img', language);
  mkdirSync(directory, { recursive: true });
  copyFileSync(details.path, join(directory, `${name}.png`));
}

export default defineConfig({
  allowCypressEnv: false,
  env: {
    codeCoverage: {
      quiet: true
    }
  },
  expose: {
    username: 'fadmin',
    password: '4445',
    locale: 'de',
    version: packageJson.version
  },
  e2e: {
    ...nxE2EPreset(__dirname),
    ...cypressJsonConfig,
    viewportWidth: 1600,
    viewportHeight: 900,
    watchForFileChanges: false,
    defaultCommandTimeout: 10000,
    /**
     * TODO(@nx/cypress): In Cypress v12,the testIsolation option is turned on by default.
     * This can cause tests to start breaking where not indended.
     * You should consider enabling this once you verify tests do not depend on each other
     * More Info: https://docs.cypress.io/guides/references/migration-guide#Test-Isolation
     * */
    testIsolation: false,
    // Please ensure you use `cy.origin()` when navigating between domains and remove this option.
    // See https://docs.cypress.io/app/references/migration-guide#Changes-to-cyorigin
    injectDocumentDomain: true,
    // Frees renderer memory between tests; long UI specs with player/editor
    // iframes otherwise crash the Chrome renderer (out of memory).
    experimentalMemoryManagement: true,
    setupNodeEvents(on, config) {
      config.env = config.env || {};
      coverageTask(on, config);
      // destructured, as in connectDatabase (#1590)
      const { helpScreenshots } = config.env;
      on('before:browser:launch', (browser, launchOptions) => {
        if (browser.family === 'chromium' && browser.name !== 'electron') {
          // /dev/shm is only 64MB in CI job containers; without this flag
          // Chrome places shared memory there and the renderer crashes.
          launchOptions.args.push('--disable-dev-shm-usage');
          // Sharp on the screens the help is read on. The window is made large enough for the viewport and the
          // runner's bar above it: in the 1280x720 of a headless browser the page would be cut off while the
          // screenshot is taken, and a dialog would be centred in what is left of it.
          if (helpScreenshots) launchOptions.args.push('--force-device-scale-factor=2', '--window-size=1920,1200');
        }
        return launchOptions;
      });
      if (helpScreenshots) on('after:screenshot', keepHelpScreenshot);
      on('task', {
        resetDatabase, idleSession, zipEntryText, outsideHostAnswering
      });
      // Before each spec the hook in support/e2e.ts resets (#2028), so the last spec's data would
      // stay after the run. `cypress open` does not fire this event: there the state stays to be
      // looked at, and the next spec resets it anyway. A failed reset is only reported, as the tests
      // have run by then. Cypress keeps one handler per event: a plugin that registers `after:run`
      // as well replaces this one, or is replaced by it, without a warning.
      on('after:run', async () => {
        await resetDatabase().catch(error => {
          // the plugin process has no other way to the terminal of the run
          // eslint-disable-next-line no-console
          console.warn('The database could not be reset after the run:', error);
        });
      });

      return config;
    }
  }
});
