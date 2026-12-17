import {
  clearFormControl,
  goToSettings,
  saveAndExpect,
  setFormControl,
  logout,
  login,
  clickIndexTabAdmin
} from '../../../support/helpers';
import { baseGroup } from '../../../support/testData';
import { getAppTitle } from '../../../support/app.po';

describe('Admin Settings Tab Configuration', () => {
  before(() => {
    cy.addFirstUserAPI(Cypress.expose('username'), Cypress.expose('password'))
      .its('status').should('equal', 201);
    login(Cypress.expose('username'), Cypress.expose('password'));
  });

  // -------------------------------------------------------------------------
  describe('App Config – Texts card', () => {
    it('saves a start-page warning message', () => {
      goToSettings();
      setFormControl('globalWarningText', 'System-Wartung am 01.01.2026');
      saveAndExpect('PATCH', '/api/settings/config', 'saveConfig', 0);
    });

    it('saves application title and HTML content', () => {
      goToSettings();
      setFormControl('appTitle', 'IQB Studio Test');
      setFormControl('introHtml', '<p>Willkommen im Testsystem</p>');
      setFormControl('imprintHtml', '<p>Impressum Test</p>');
      saveAndExpect('PATCH', '/api/settings/config', 'saveConfigFull', 0);
    });

    it('sets a warning expiration time to a day after today', () => {
      goToSettings();
      setFormControl('globalWarningText', 'System-Wartung am 01.01.2026');

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const day = String(tomorrow.getDate()).padStart(2, '0');
      const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
      const year = tomorrow.getFullYear();

      setFormControl('globalWarningExpiredDay', `${day}.${month}.${year}`);
      saveAndExpect(
        'PATCH',
        '/api/settings/config',
        'saveConfigWithDate',
        0
      );
    });

    it('displays the warning on the start page after logout', () => {
      logout();
      cy.visit('/');
      cy.get('studio-lite-warning').should(
        'contain.text',
        'System-Wartung am 01.01.2026'
      );

      // Log back in so that subsequent tests (which require admin access) can pass
      login(Cypress.expose('username'), Cypress.expose('password'));
    });

    // An administrator writes each text once per language; one missing in a language is the German one.
    // The English page is loaded as a page of its own, since the language is fixed when it loads (#2186).
    it('shows each text in the language of the interface, or the German one where it has none', () => {
      goToSettings();
      setFormControl('appTitle', 'Studio Deutsch');
      setFormControl('introHtml', '<p>Willkommen im Studio</p>');
      cy.get('[data-cy="admin-app-config-language-en"]').click();
      clearFormControl('appTitle');
      setFormControl('introHtml', '<p>Welcome to the studio</p>');
      saveAndExpect('PATCH', '/api/settings/config', 'saveConfigPerLanguage', 0);
      cy.get('@saveConfigPerLanguage').its('request.body').should('deep.include', {
        appTitle: { de: 'Studio Deutsch', en: '' },
        introHtml: { de: '<p>Willkommen im Studio</p>', en: '<p>Welcome to the studio</p>' }
      });

      cy.visit('/index.html#/en/home');
      cy.get('html').should('have.attr', 'lang', 'en');
      cy.get('studio-lite-app-info').should('contain.text', 'Welcome to the studio');
      getAppTitle().should('contain.text', 'Studio Deutsch');

      // back to German through the menu: the address stays in the language the page was loaded in
      cy.get('[data-cy="language-menu"]').click();
      cy.get('[data-cy="language-de"]').click();
      cy.location('hash').should('eq', '#/home');
      cy.get('html').should('have.attr', 'lang', 'de');
      cy.get('studio-lite-app-info').should('contain.text', 'Willkommen im Studio');
    });

    // #2557: the card offered today as the end of a warning without one, and saving any other text ended it
    it('keeps a warning without an end on the start page when another text is saved', () => {
      cy.window().then(win => cy.patchSettingConfigAPI({
        appTitle: { de: 'IQB-Studio' },
        introHtml: {},
        imprintHtml: {},
        globalWarningText: { de: 'Wartung ohne Ende' },
        hasUsers: true
      }, win.localStorage.getItem('id_token') || '').its('status').should('equal', 200));
      goToSettings();
      setFormControl('appTitle', 'Studio mit Warnung');
      saveAndExpect('PATCH', '/api/settings/config', 'saveConfigWithoutEnd', 0);

      // the start page of the logged-in admin: a failure here leaves the later tests logged in
      cy.visit('/');
      cy.reload();
      cy.get('studio-lite-warning').should('contain.text', 'Wartung ohne Ende');
      cy.get('@saveConfigWithoutEnd').its('request.body').then(body => {
        expect(body.globalWarningExpiredDay ?? null, 'end of the warning').to.equal(null);
      });
      goToSettings();
      cy.get('[formcontrolname="globalWarningExpiredDay"]').should('have.value', '');
    });

    it('clears the warning message and restores defaults', () => {
      goToSettings();
      clearFormControl('globalWarningText');
      // The settings outlast the reset before each spec. An emptied title stays empty (#1964), and
      // core/app.cy.ts, which looks for the title, saw it only while the config was still loading.
      setFormControl('appTitle', 'IQB-Studio');
      clearFormControl('introHtml');
      clearFormControl('imprintHtml');
      // the English texts as well, where an empty field shows the German one (#2186)
      cy.get('[data-cy="admin-app-config-language-en"]').click();
      clearFormControl('globalWarningText');
      clearFormControl('appTitle');
      clearFormControl('introHtml');
      clearFormControl('imprintHtml');
      saveAndExpect(
        'PATCH',
        '/api/settings/config',
        'saveConfigClean',
        0
      );
    });
  });

  // -------------------------------------------------------------------------
  describe('Email Template card', () => {
    it('saves a custom email template', () => {
      goToSettings();
      setFormControl('emailSubject', 'Welcome to Studio Lite!');
      cy.get('[formcontrolname="emailBody"]')
        .should('exist')
        .clear({ force: true })
        .type('Dear {{user}},\n\nWelcome to Studio Lite.', { force: true, parseSpecialCharSequences: false });
      saveAndExpect(
        'PATCH',
        '/api/settings/email-template',
        'saveEmailTemplate',
        1
      );
    });

    it('clears the email template fields', () => {
      goToSettings();
      clearFormControl('emailSubject');
      clearFormControl('emailBody');
      saveAndExpect(
        'PATCH',
        '/api/settings/email-template',
        'clearEmailTemplate',
        1
      );
    });

    // What is typed while the save is under way was not sent: it stays unsaved, and the button stays locked
    // until the answer, so that no second save overtakes the first (#2094)
    it('keeps what was typed while saving unsaved and sends it with the next save', () => {
      const saveButton = () => cy.get('[data-cy="admin-email-template-save-button"]');
      goToSettings();
      // the answer to the first save is held back until the test has typed on
      let release = (): void => undefined;
      const held = new Promise<void>(resolve => { release = resolve; });
      let saves = 0;
      cy.intercept('PATCH', '/api/settings/email-template', req => {
        saves += 1;
        if (saves === 1) req.on('response', () => held);
      }).as('saveEmailTemplateSlowly');

      setFormControl('emailSubject', 'Vorher');
      saveButton().click();
      cy.get('[formcontrolname="emailSubject"]').type(' danach', { force: true });
      // within the 10 s the held answer may wait, so that a missing lock fails here and says so
      cy.get('[data-cy="admin-email-template-save-button"]', { timeout: 2000 }).should('be.disabled');
      cy.then(() => release());
      cy.wait('@saveEmailTemplateSlowly').its('request.body.emailSubject.de').should('equal', 'Vorher');

      saveButton().should('be.enabled').click();
      cy.wait('@saveEmailTemplateSlowly').its('request.body.emailSubject.de').should('equal', 'Vorher danach');
      saveButton().should('be.disabled');
    });
  });

  // -------------------------------------------------------------------------
  describe('Logo and Colors card', () => {
    // Saving the empty form shown after a failed load would replace the stored logo (#1969).
    it('offers no saving of logo and colors that could not be loaded', () => {
      cy.intercept('GET', '/api/settings/app-logo', { statusCode: 500 });
      goToSettings();
      cy.get('[data-cy="admin-app-logo-not-loaded"]').should('exist');
      cy.get('[formcontrolname="bodyBackground"]').should('not.exist');
    });

    it('replaces the red to black logo', () => {
      goToSettings();
      cy.loadModule('iqb-logo-black.png');
      saveAndExpect('PATCH', '/api/settings/app-logo', 'saveLogo', 2);
    });

    it('saves a custom application background color', () => {
      goToSettings();
      setFormControl('bodyBackground', '#f0f4f8');
      saveAndExpect(
        'PATCH',
        '/api/settings/app-logo',
        'saveBackground',
        2
      );
      cy.reload();
      cy.window().should(win => {
        const bodyBg = win
          .getComputedStyle(win.document.documentElement)
          .getPropertyValue('--st-body-background')
          .trim();
        expect(bodyBg).to.eq('#f0f4f8');
      });
    });

    it('saves a custom box background color', () => {
      goToSettings();
      setFormControl('boxBackground', '#ffffff');
      saveAndExpect(
        'PATCH',
        '/api/settings/app-logo',
        'saveBoxBackground',
        2
      );
      cy.reload();
      cy.window().should(win => {
        const boxBg = win
          .getComputedStyle(win.document.documentElement)
          .getPropertyValue('--st-box-background')
          .trim();
        expect(boxBg).to.eq('#ffffff');
      });
    });

    it('clears the color settings', () => {
      goToSettings();
      clearFormControl('bodyBackground');
      clearFormControl('boxBackground');
      saveAndExpect(
        'PATCH',
        '/api/settings/app-logo',
        'originalBackground',
        2
      );
      cy.reload();
      cy.window().should(win => {
        const bodyBg = win
          .getComputedStyle(win.document.documentElement)
          .getPropertyValue('--st-body-background')
          .trim();
        expect(bodyBg).not.be.eq('#f0f4f8');
      });
    });
  });

  describe('Unit Export Config card', () => {
    const unitXsdUrl =
      'https://w3id.org/iqb/spec/unit-xml/17.6';
    const bookletXsdUrl =
      'https://w3id.org/iqb/spec/testcenter-booklet-xml/18.0';
    const testTakersXsdUrl =
      'https://w3id.org/iqb/spec/testcenter-testtaker-xml/18.0';

    it('clears the XSD URL fields', () => {
      goToSettings();
      clearFormControl('unitXsdUrl');
      clearFormControl('bookletXsdUrl');
      clearFormControl('testTakersXsdUrl');
      saveAndExpect(
        'PATCH',
        '/api/settings/unit-export-config',
        'clearUnitExport',
        4
      );
    });

    it('saves the three XSD URL parameters', () => {
      goToSettings();
      setFormControl('unitXsdUrl', unitXsdUrl);
      setFormControl('bookletXsdUrl', bookletXsdUrl);
      setFormControl('testTakersXsdUrl', testTakersXsdUrl);
      saveAndExpect(
        'PATCH',
        '/api/settings/unit-export-config',
        'saveUnitExport',
        4
      );
    });
  });

  // -------------------------------------------------------------------------
  describe('Profiles Registry card', () => {
    const testUrl =
      'https://raw.githubusercontent.com/iqb-vocabs/profile-registry/refs/heads/master/metadata-registry-test.csv';
    // Must stay in sync with ProfilesRegistryDto.csvUrl: the last test in this
    // block writes it back, so a stale value here would pin the environment to
    // the retired registry and undo the 19.0.0 migration (#1570). Spelled without
    // the `www.` alias, which is the one form the 19.0.0 changesets write.
    const originalUrl = 'https://w3id.org/iqb/metadata-registry';
    // The group dialog shows one checkbox per profile of the registry (#1549). The registries are
    // live files that iqb-vocabs edits on its own, so the expected count is not written down here
    // (#2292). It is taken from the answer the dialog itself got, not from the file: the API serves
    // its cached copy of the file and leaves out an entry whose profile it could not fetch.
    const expectOneCheckboxPerProfile = () => {
      cy.intercept('GET', '/api/metadata/registry').as('registry');
      clickIndexTabAdmin('workspace-groups');
      cy.get('mat-table').contains(baseGroup).click();
      cy.get('[data-cy="workspaces-groups-menu-edit"]').click();
      cy.wait('@registry')
        .its('response.body')
        .then((registry: unknown[]) => {
          const profiles = registry.filter(Boolean).length;
          expect(profiles, 'profiles the registry served').to.be.greaterThan(0);
          cy.get('studio-lite-profiles')
            .find('[data-cy="shared-profiles-select-profile"]')
            .should('have.length', profiles);
        });
    };

    // The group is only there for its dialog: creating one through the interface is checked in the
    // admin specs, and the reset before the next spec removes it (#2295).
    before(() => {
      cy.loginAPI(Cypress.expose('username'), Cypress.expose('password')).then(session => {
        cy.createGroupAPI({ id: '', name: baseGroup }, session.body.accessToken)
          .its('status').should('equal', 201);
      });
    });

    it('clears the profiles registry URL', () => {
      goToSettings();
      clearFormControl('csvUrl');
      saveAndExpect(
        'PATCH',
        '/api/settings/profiles-registry',
        'clearRegistry',
        5
      );
    });

    it('saves a profiles registry CSV URL', () => {
      goToSettings();
      setFormControl('csvUrl', testUrl);
      saveAndExpect(
        'PATCH',
        '/api/settings/profiles-registry',
        'saveRegistry',
        5
      );
    });

    it('shows one checkbox per profile of the test registry', () => {
      expectOneCheckboxPerProfile();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('button', json.cancel).click();
      });
    });

    it('restores the original profile registry CSV URL', () => {
      goToSettings();
      setFormControl('csvUrl', originalUrl);
      saveAndExpect(
        'PATCH',
        '/api/settings/profiles-registry',
        'saveRegistry',
        5
      );

      expectOneCheckboxPerProfile();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('button', json.cancel).click();
      });
    });
  });

  // -------------------------------------------------------------------------
  describe('Missings Profiles card', () => {
    const validJson =
      '[{"id":"missing_by_intention","label":"missing by intention","description":"","code":-99}]';

    it('sets the original valid IQB-standard missings profile JSON', () => {
      goToSettings();
      clearFormControl('iqbStandardMissings');
      cy.get('[formcontrolname="iqbStandardMissings"]')
        .type(validJson, { parseSpecialCharSequences: false, delay: 0 });
      saveAndExpect(
        'PATCH',
        '/api/settings/missings-profiles',
        'saveMissings',
        6
      );
    });

    it('sets an empty missings profile', () => {
      goToSettings();
      setFormControl('iqbStandardMissings', '[]');
      saveAndExpect(
        'PATCH',
        '/api/settings/missings-profiles',
        'clearMissings',
        6
      );
    });
  });

  // -------------------------------------------------------------------------
  describe('Unit Rich Note Tags Config card', () => {
    it('sets a new valid rich note tags JSON', () => {
      goToSettings();
      cy.get('studio-lite-unit-rich-note-tags-config input').last()
        .clear({ force: true })
        .type('https://w3id.org/iqb/v06/t1/index.json', { force: true });
      saveAndExpect('PATCH', '/api/settings/unit-rich-note-tags-config', 'saveRichNoteTags', 7);
    });

    it('deletes the second rich note tags JSON and set again the default', () => {
      goToSettings();
      cy.get('studio-lite-unit-rich-note-tags-config .delete-button').last().click();
      saveAndExpect('PATCH', '/api/settings/unit-rich-note-tags-config', 'deleteRichNoteTags', 7);
    });

    it('resets the default JSON', () => {
      goToSettings();
      cy.get('studio-lite-unit-rich-note-tags-config input')
        .last()
        .clear({ force: true })
        .type('https://w3id.org/iqb/v05/r1/index.json', { force: true });
      saveAndExpect('PATCH', '/api/settings/unit-rich-note-tags-config', 'resetRichNoteTags', 7);
    });
  });

  // -------------------------------------------------------------------------
  describe('Unit validation card', () => {
    const defaults = { sizeLevels: { mediumFromKb: 200, largeFromKb: 1024, veryLargeFromKb: 5120 } };

    // the settings outlast the reset before each spec: the next one starts with the defaults
    after(() => {
      cy.loginAPI(Cypress.expose('username'), Cypress.expose('password')).then(session => {
        cy.patchSettingUnitValidationAPI(defaults, session.body.accessToken).its('status').should('equal', 200);
      });
    });

    // where the levels of a unit's size begin (#2229)
    it('saves where the size levels of the units begin', () => {
      goToSettings();
      cy.get('[data-cy="admin-unit-validation-medium-from"]').should('not.be.disabled').clear().type('150');
      cy.intercept('PATCH', '/api/settings/unit-validation').as('saveUnitValidation');
      cy.get('[data-cy="admin-unit-validation-save-button"]').click();
      cy.wait('@saveUnitValidation').its('response.statusCode').should('equal', 200);
      cy.loginAPI(Cypress.expose('username'), Cypress.expose('password')).then(session => {
        cy.getSettingUnitValidationAPI(session.body.accessToken)
          .its('body.sizeLevels.mediumFromKb').should('equal', 150);
      });
    });
  });
});
