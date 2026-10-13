import { defineConfig } from 'cypress';
import { nxE2EPreset } from '@nx/cypress/plugins/cypress-preset';
import { Client } from 'pg';
import AdmZip from 'adm-zip';
import coverageTask from '@cypress/code-coverage/task';
// The release version, sent as the `app-version` header the API compares against (#1643)
import packageJson from '../../package.json';

/**
 * The specs that need the gateway (iqb-gate) in front of the studio, with its check on. They count
 * only when the run says so (IQB_GATE_E2E=on, as `make dev-test-e2e-gate` sets it); every other run,
 * against the frontend without a gateway, leaves them out.
 */
function gateSpecs(): string[] {
  const { IQB_GATE_E2E } = process.env;
  return IQB_GATE_E2E?.trim().toLowerCase() === 'on' ? [] : ['src/e2e/iqb-gate/**'];
}

const cypressJsonConfig = {
  fileServerFolder: '.',
  fixturesFolder: './src/fixtures',
  video: true,
  videosFolder: '../../dist/cypress/apps/frontend-e2e/videos',
  screenshotsFolder: '../../dist/cypress/apps/frontend-e2e/screenshots',
  chromeWebSecurity: false,
  specPattern: 'src/e2e/**/*.cy.{js,jsx,ts,tsx}',
  // Cypress's own default, kept beside the one addition
  excludeSpecPattern: ['*.hot-update.js', ...gateSpecs()],
  supportFile: 'src/support/e2e.ts'
};

/** The password of the gateway's audit page (IQB_GATE_AUDIT_KEY), for the gateway's spec. */
function gateAuditKey(): string {
  const { IQB_GATE_AUDIT_KEY } = process.env;
  return IQB_GATE_AUDIT_KEY ?? '';
}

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
 * Empties what a spec builds: users, workspace groups with all they hold, resource packages and the
 * defaults naming them. Modules, other settings and metadata profiles stay.
 */
async function resetDatabase(): Promise<null> {
  const client = await connectDatabase();
  try {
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

/**
 * The text of one file in a zip the API sent, which a spec holds as a binary string: the files inside are
 * compressed, only their names can be read from the zip itself. Empty if the zip has no such file.
 */
function zipEntryText({ zip, name }: { zip: string; name: string }): string {
  return new AdmZip(Buffer.from(zip, 'binary')).readAsText(name);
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
    version: packageJson.version,
    // The password of the gateway's audit page, for the gateway's spec
    gateAuditKey: gateAuditKey()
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
      on('before:browser:launch', (browser, launchOptions) => {
        if (browser.family === 'chromium' && browser.name !== 'electron') {
          // /dev/shm is only 64MB in CI job containers; without this flag
          // Chrome places shared memory there and the renderer crashes.
          launchOptions.args.push('--disable-dev-shm-usage');
        }
        return launchOptions;
      });
      on('task', {
        resetDatabase,
        idleSession,
        zipEntryText,
        // Only for the gateway's spec: there, creating a group and a workspace is a save of the
        // administration, which Cypress itself is not allowed to make
        async createWorkspaceFor({ userName, workspaceName }: { userName: string; workspaceName: string }) {
          const client = await connectDatabase();
          try {
            const group = await client.query(
              'INSERT INTO "public"."workspace_group" ("name") VALUES ($1) RETURNING "id";',
              [`${workspaceName} group`]
            );
            const workspace = await client.query(
              'INSERT INTO "public"."workspace" ("name", "group_id") VALUES ($1, $2) RETURNING "id";',
              [workspaceName, group.rows[0].id]
            );
            await client.query(
              'INSERT INTO "public"."workspace_user" ("workspace_id", "user_id", "access_level") ' +
              'SELECT $1, "id", 4 FROM "public"."user" WHERE "name" = $2;',
              [workspace.rows[0].id, userName]
            );
            return workspace.rows[0].id as number;
          } finally {
            await client.end();
          }
        }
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
