import { Interception } from 'cypress/types/net-stubbing';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  baseGroup,
  standardUser,
  reviewTestNames,
  primaryWorkspace,
  importedUnit
} from '../../../support/testData';

import {
  clickIndexTabWorkspace,
  clickIndexTabWsgAdmin,
  login,
  loginWithUser,
  logout,
  createReview,
  openReview,
  verifyReviewStartPage,
  startReview,
  exportReview,
  printReview,
  deleteReview,
  modifyReviewUnits,
  goToReviewAdmin,
  saveReviewConfig,
  selectReviewInAdmin,
  waitForSuccess,
  setReviewPassword,
  copyReviewLink,
  loginToReviewLink,
  logoutFromReviewLink,
  enableReviewComments,
  workspaceOfPage,
  selectUnit
} from '../../../support/helpers';
import { grantRemovePrivilegeAtWs } from '../../../support/helpers/group-admin';
import { createTestBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';

describe('Unit Reviews', () => {
  before(() => {
    createTestBaseAPI({ zip: 'test_studio_units_download.zip' });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  const review: string = reviewTestNames.reviewName;
  // The unit the comment written in the review went to, for the workspace to show it
  let reviewCommentUnitId = '';

  it('allows an admin to create a new review with specific unit selection and configuration', () => {
    cy.visitWs(primaryWorkspace);
    goToReviewAdmin();
    createReview(review, ['M6_AK0011', 'M6_AK0012']);

    // Re-configure to set booklet and review settings
    goToReviewAdmin();
    selectReviewInAdmin(review);

    enableReviewComments();
    cy.translate(Cypress.expose('locale')).then(json => {
      // Set Booklet Configuration
      cy.get('mat-expansion-panel-header').contains(json.workspace['booklet-settings']).click();

      // Paging Mode
      cy.get('mat-form-field').contains(json['booklet-config'].pagingMode.label).click();
      cy.get('mat-option').contains(json['booklet-config'].pagingMode.buttons).click();

      // Page Navigation Buttons
      cy.get('mat-form-field').contains(json['booklet-config'].pageNaviButtons.label).click();
      cy.get('mat-option').contains(json['booklet-config'].pageNaviButtons.SEPARATE_BOTTOM).click();

      // Unit Navigation Buttons
      cy.get('mat-form-field').contains(json['booklet-config'].unitNaviButtons.label).click();
      cy.get('mat-option').contains(json['booklet-config'].unitNaviButtons.FULL).click();

      // Controller Design
      cy.get('mat-form-field').contains(json['booklet-config'].controllerDesign.label).click();
      cy.get('mat-option').contains(json['booklet-config'].controllerDesign['2018']).click();

      // Unit Screen Header
      cy.get('mat-form-field').contains(json['booklet-config'].unitScreenHeader.label).click();
      cy.get('mat-option').contains(json['booklet-config'].unitScreenHeader.WITH_UNIT_TITLE).click();

      // Unit Title
      cy.get('mat-form-field').contains(json['booklet-config'].unitTitle.label).click();
      cy.get('mat-option').contains(json['booklet-config'].unitTitle.ON).click();

      saveReviewConfig();
      cy.get('[data-cy="workspace-review-close"]').click();
    });
  });

  it('opens the review successfully and displays the unit navigation list', () => {
    cy.visit('/');
    openReview(review);
    cy.get('.start-data').should('exist');
    cy.get('studio-lite-unit-nav').within(() => {
      cy.get('i:contains("chevron_left")').should('exist');
      cy.get('i:contains("chevron_right")').should('exist');
      cy.get('.mat-mdc-list-item:contains("1")').should('exist');
    });
  });

  it('permits users with basic access to view and enter the review', () => {
    cy.findAdminGroupSettings(baseGroup).click();
    clickIndexTabWsgAdmin('workspaces');
    grantRemovePrivilegeAtWs([standardUser.username], primaryWorkspace, [AccessLevel.Commenter]);
    logout();
    login(standardUser.username, standardUser.password);
    cy.get('studio-lite-user-reviews-area').within(() => {
      cy.get(`a:contains("${review}")`).should('exist');
    });
    logout();
    login(Cypress.expose('username'), Cypress.expose('password'));
  });

  it('exports the units of the review via the admin menu', () => {
    cy.visitWs(primaryWorkspace);
    goToReviewAdmin();
    cy.intercept('POST', '/api/workspaces/*/download-units').as('reviewDownload');
    exportReview(review);
    waitForSuccess('@reviewDownload');
    cy.get('[data-cy="workspace-review-close"]').click();
  });

  it('opens the print view of the review units via the admin menu', () => {
    cy.visitWs(primaryWorkspace);
    goToReviewAdmin();
    cy.window().then(win => {
      cy.stub(win, 'open').as('windowOpen');
    });
    printReview(review);
    cy.get('@windowOpen').should('have.been.calledWithMatch', /^#\/print\?.*unitIds=/);
    cy.get('[data-cy="workspace-review-close"]').click();
  });

  it('allows modifying the unit selection for an existing review', () => {
    cy.visitWs(primaryWorkspace);
    goToReviewAdmin();
    modifyReviewUnits(review, ['M6_AK0013']);
  });

  it('reflects the updated unit count when the review is opened', () => {
    cy.intercept('GET', '/api/reviews/*').as('getReview');
    cy.visit('/');
    openReview(review);
    waitForSuccess('@getReview');
    cy.get('studio-lite-unit-nav', { timeout: 15000 }).within(() => {
      cy.get('.mat-mdc-list-item:contains("3")', { timeout: 10000 }).should('exist');
    });
  });

  it('verifies metadata, booklet settings, and review player navigation', () => {
    cy.visit('/');

    openReview(review);
    verifyReviewStartPage(review, primaryWorkspace);

    // Check BookletConfigShowComponent
    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('mat-expansion-panel-header').click();
      cy.get('studio-lite-booklet-config-show').should('be.visible');
      // Verify the configuration we set earlier
      cy.get('studio-lite-booklet-config-show').within(() => {
        cy.contains(json['booklet-config'].pagingMode.label).should('exist');
        cy.contains(json['booklet-config'].pagingMode.buttons).should('exist');

        cy.contains(json['booklet-config'].pageNaviButtons.label).should('exist');
        cy.contains(json['booklet-config'].pageNaviButtons.SEPARATE_BOTTOM).should('exist');

        cy.contains(json['booklet-config'].unitNaviButtons.label).should('exist');
        cy.contains(json['booklet-config'].unitNaviButtons.FULL).should('exist');

        cy.contains(json['booklet-config'].controllerDesign.label).should('exist');
        cy.contains(json['booklet-config'].controllerDesign['2018']).should('exist');

        cy.contains(json['booklet-config'].unitScreenHeader.label).should('exist');
        cy.contains(json['booklet-config'].unitScreenHeader.WITH_UNIT_TITLE).should('exist');

        cy.contains(json['booklet-config'].unitTitle.label).should('exist');
        cy.contains(json['booklet-config'].unitTitle.ON).should('exist');
      });
    });

    startReview();
  });

  it('loads the unit player and allows navigation through the review sequence', () => {
    cy.visit('/');
    openReview(review);
    startReview();
    cy.url().should('include', '/u/0');

    // Check UnitNavComponent in the header
    cy.get('studio-lite-unit-nav').should('be.visible');
    cy.get('studio-lite-unit-nav').within(() => {
      cy.get('i:contains("chevron_left")').should('exist');
      cy.get('i:contains("chevron_right")').should('exist');
    });

    // Check UnitPlayerComponent (iframe)
    cy.get('studio-lite-unit-player iframe').should('be.visible');

    // Navigate to next unit
    cy.get('studio-lite-unit-nav').within(() => {
      cy.get('i:contains("chevron_right")').click({ force: true });
    });
    cy.url().should('include', '/u/1');
  });

  it('allows users to submit and view comments on units during the review', () => {
    cy.intercept('GET', '/api/reviews/*').as('getReview');
    cy.intercept('GET', '/api/reviews/*/units/*/definition').as('getUnitDefinition');
    cy.intercept('POST', '/api/reviews/*/units/*/comments').as('postReviewComment');

    cy.visit('/');
    openReview(review);
    waitForSuccess('@getReview');
    startReview();
    waitForSuccess('@getUnitDefinition');

    cy.get('studio-lite-add-comment-button', { timeout: 15000 }).should('be.visible');
    cy.get('studio-lite-add-comment-button button').click();

    // Check CommentDialogComponent
    cy.get('mat-dialog-container').should('be.visible');
    cy.get('mat-dialog-container').within(() => {
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains(json.review.comment).should('exist');
        cy.get('tiptap-editor').type('Test comment from Review');
        cy.contains('button', 'send').click({ force: true });
        waitForSuccess('@postReviewComment');
        cy.get('button').contains(json.dialogs.close).should('exist').click({ force: true });
      });
    });
    cy.get('mat-dialog-container').should('not.exist');
    cy.get<Interception>('@postReviewComment').then(({ request }) => {
      // `/api/reviews/<review>/units/<unit>/comments`
      reviewCommentUnitId = new URL(request.url).pathname.split('/')[5];
    });
  });

  // The comment button lay over the language menu at the right edge of the header (#2256). Cypress
  // clicks only an element that no other one covers, so no `force` here.
  it('keeps the language menu beside the comment button', () => {
    cy.intercept('GET', '/api/reviews/*/units/*/definition').as('getUnitDefinition');
    cy.visit('/');
    openReview(review);
    startReview();
    waitForSuccess('@getUnitDefinition');
    cy.get('studio-lite-add-comment-button button').should('be.visible');
    cy.get('[data-cy="language-menu"]').click();
    cy.get('[data-cy="language-en"]').should('be.visible');
    cy.get('body').type('{esc}');
  });

  it('displays unit technical details in the expandable info panel', () => {
    cy.visit('/');
    openReview(review);
    startReview();
    cy.get('studio-lite-unit-info', { timeout: 15000 }).should('be.visible');

    // Open info panel
    cy.get('studio-lite-unit-info').within(() => {
      cy.contains('button', 'chevron_right').click();
      cy.get('.infoPanel').should('not.be.visible');
      cy.contains('button', 'chevron_left').click();
      cy.get('.infoPanel').should('be.visible');
      cy.get('.infoPanel h2').should('not.be.empty');
    });

    // The panel ends above the page navigation, which lay over its last lines (#2257)
    cy.get('studio-lite-unit-player .page-navigation').then(navigation => {
      const navigationTop = navigation[0].getBoundingClientRect().top;
      cy.get('studio-lite-unit-info').then(info => {
        expect(Math.round(info[0].getBoundingClientRect().bottom), 'bottom of the info panel')
          .to.be.at.most(Math.round(navigationTop));
      });
    });
  });

  it('shows the finish page upon completion and allows returning to the review', () => {
    cy.intercept('GET', '/api/reviews/*').as('getReview');
    cy.visit('/');
    openReview(review);
    waitForSuccess('@getReview');
    startReview();

    // Navigate to the end (click the finish page option container at the end of the unit nav list)
    cy.get('studio-lite-unit-nav').within(() => {
      cy.get('.unit-list > div').last().click({ force: true });
    });

    // Should be in FinishComponent (end page)
    cy.get('.finish-page', { timeout: 15000 }).should('be.visible');
    cy.url().should('include', '/end');
    cy.get('.finish-data h1').should('contain', review);

    // Backwards button
    cy.get('.backwards-button a').click();
    cy.url().should('include', '/u/2');
  });

  it('shows no dot for comments inserted by himself in the workspace unit list', () => {
    cy.visitWs(primaryWorkspace);
    workspaceOfPage()
      .then(({ wsId, token }) => cy.getUnitsByWsAPI(wsId, token))
      .then(units => {
        const [unit] = (units.body as { id: number; key: string }[])
          .filter(listed => String(listed.id) === reviewCommentUnitId);
        expect(unit?.key, 'unit of the review comment').to.be.a('string');
        cy.get('mat-row').contains(unit.key).parents('mat-row').within(() => {
          cy.get('.new-comments').should('have.css', 'opacity', '0');
        });

        cy.get('mat-row').contains(unit.key).click();
        clickIndexTabWorkspace('comments');
        cy.contains('studio-lite-comment', 'Test comment from Review', { timeout: 10000 }).should('exist');
        clickIndexTabWorkspace('properties');
      });
  });

  it('clears the new comment dot after viewing comments as different users', () => {
    // Ensure an unread comment from another user (fadmin) exists on the unit
    cy.visitWs(primaryWorkspace);
    cy.get('mat-row').contains('M6_AK0012').click();
    clickIndexTabWorkspace('comments');
    cy.intercept('POST', '/api/workspaces/*/units/*/comments').as('createWorkspaceComment');
    cy.get('tiptap-editor').type('Unread comment for dot test');
    cy.contains('button', 'send').click();
    waitForSuccess('@createWorkspaceComment');
    clickIndexTabWorkspace('properties');

    loginWithUser(standardUser.username, standardUser.password);
    cy.visitWs(primaryWorkspace);
    cy.intercept('PATCH', '/api/workspaces/*/units/*/comments').as('markCommentsSeen');
    cy.get('mat-row').contains('M6_AK0012').parents('mat-row').within(() => {
      cy.get('.new-comments').should('have.css', 'opacity', '1');
    });
    // Wait on the request that actually stores the seen-state instead of a
    // fixed 100ms: under CI load the PATCH regularly took longer, the tab
    // switch happened first, and the dot legitimately stayed on (#1597).
    cy.get('mat-row').contains('M6_AK0012').click();
    clickIndexTabWorkspace('comments');
    cy.get('studio-lite-comments', { timeout: 15000 }).should('be.visible');
    waitForSuccess('@markCommentsSeen');
    clickIndexTabWorkspace('properties');
    cy.get('mat-row').contains('M6_AK0012').parents('mat-row').within(() => {
      cy.get('.new-comments', { timeout: 15000 }).should('have.css', 'opacity', '0');
    });
  });

  const codingReviewName = 'CodingReviewTest';

  it('creates a review with coding (Kodierung) enabled', () => {
    loginWithUser(Cypress.expose('username'), Cypress.expose('password'));
    cy.visitWs(primaryWorkspace);
    goToReviewAdmin();
    createReview(codingReviewName, ['M6_AK0011', 'M6_AK0012']);

    goToReviewAdmin();
    selectReviewInAdmin(codingReviewName);

    cy.translate(Cypress.expose('locale')).then(json => {
      cy.get('studio-lite-review-config').within(() => {
        cy.contains('mat-checkbox', json.workspace['review-show-codes'])
          .find('input')
          .check({ force: true });
      });

      saveReviewConfig();
      cy.get('[data-cy="workspace-review-close"]').click();
    });
  });

  it('opens the coding review, and click the continue button, and wait until the content with coding', () => {
    cy.visit('/');
    openReview(codingReviewName);
    cy.get('.start-data').should('exist');
    cy.get('studio-lite-unit-nav').within(() => {
      cy.get('i:contains("chevron_left")').should('exist');
      cy.get('i:contains("chevron_right")').should('exist');
      cy.get('.mat-mdc-list-item:contains("1")').should('exist');
    });
    // Click continue button
    cy.get('studio-lite-start').within(() => {
      cy.get('i:contains("chevron_right")').click({ force: true });
    });
    cy.get('studio-lite-unit-print-coding').should('exist');
  });

  it('allows an admin to permanently delete a review', () => {
    loginWithUser(Cypress.expose('username'), Cypress.expose('password'));
    cy.visitWs(primaryWorkspace);
    goToReviewAdmin();
    deleteReview(review);
    // while the review admin is open: once closed, it has no rows left to check
    cy.contains('mat-row', review).should('not.exist');
    cy.get('[data-cy="workspace-review-close"]').click();
  });

  // Externals reach a review through the link the copy button hands out, with the review's password
  // and without an account of their own. Mocha runs this block after the tests above, with a review
  // of its own (#1726); its tests build on each other.
  describe('#1783 the review link for external visitors', () => {
    const externalReview = 'ExternalReview';
    const password = 'ext-1234';
    const visitorName = 'Externe Person';
    const commentText = 'Kommentar von extern';
    let copiedLink = '';
    // The unit the visitor's comment went to, where the workspace is to show it
    let commentUnitId = '';

    /** Opens the first unit of the review and its comment dialog, as the external visitor */
    const openCommentDialog = (): void => {
      cy.intercept('GET', '/api/reviews/*/units/*/definition').as('getExternalUnitDefinition');
      cy.visit('/');
      openReview(externalReview);
      startReview();
      waitForSuccess('@getExternalUnitDefinition');
      cy.get('studio-lite-add-comment-button button').should('be.enabled').click();
      cy.get('mat-dialog-container').should('be.visible');
    };

    // A review of one unit that may be commented on, made with updateReviewAPI: it allows comments
    // and shows those of others, but also shows coding and metadata, which a review made in the
    // review admin leaves off. The password stays unset: the first test sees the link locked without one.
    before(() => {
      cy.visitWs(primaryWorkspace);
      // the token of the admin, not of whoever the tests before left logged in
      cy.loginAPI(Cypress.expose('username'), Cypress.expose('password')).then(session => {
        expect(session.status, 'login').to.equal(201);
        const token: string = session.body.accessToken;
        return workspaceOfPage().then(({ wsId }) => ({ wsId, token }));
      }).then(({ wsId, token }) => {
        cy.getUnitsByWsAPI(wsId, token).then(units => {
          expect(units.status, 'units').to.equal(200);
          const [unit] = (units.body as { id: number; key: string }[])
            .filter(listed => listed.key === importedUnit.shortname);
          expect(unit?.id, `id of ${importedUnit.shortname}`).to.be.a('number');
          cy.addReviewAPI(wsId, externalReview, token).then(created => {
            expect(created.status, externalReview).to.equal(201);
            cy.getReviewAPI(wsId, String(created.body), token).then(stored => {
              expect(stored.status, 'link of the review').to.equal(200);
              cy.updateReviewAPI(wsId, {
                id: created.body, link: stored.body.link, name: externalReview, units: [unit.id]
              }, token).its('status').should('equal', 200);
            });
          });
        });
      });
    });

    after(() => {
      // Whatever state a failed test left: back to the admin, as the tests after this block expect
      cy.window().then(win => {
        win.localStorage.removeItem('id_token');
        win.localStorage.removeItem('refresh_token');
        win.localStorage.removeItem('iqb-studio-user-name-for-review-comments');
      });
      login(Cypress.expose('username'), Cypress.expose('password'));
    });

    it('keeps the link locked until a password of at least 4 characters is saved', () => {
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      selectReviewInAdmin(externalReview);
      cy.translate(Cypress.expose('locale')).then(json => {
        // The review data has to be in place first: without its units the button is locked for
        // another reason
        cy.get(`input[placeholder="${json.workspace['review-name']}"]`).should('have.value', externalReview);
        cy.get('[data-cy="workspace-review-menu-copy-review-link-button"] button').should('be.disabled');

        setReviewPassword('abc');
        cy.contains(json.workspace['review-password-info']).should('be.visible');
        cy.get('[data-cy="workspace-review-menu-copy-review-link-button"] button').should('be.disabled');
      });
      cy.get('[data-cy="workspace-review-close"]').click();
    });

    it('copies the link of the review once its password is saved', () => {
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      selectReviewInAdmin(externalReview).then(({ link }) => {
        setReviewPassword(password);
        copyReviewLink().then(copied => {
          cy.location('origin').then(origin => {
            expect(copied).to.equal(`${origin}/#/${link}`);
          });
          copiedLink = copied;
        });
      });
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains(json.workspace['link-copied']).should('be.visible');
      });
      cy.get('[data-cy="workspace-review-close"]').click();
      logout();
    });

    it('logs an external visitor in through the copied link, to this review alone', () => {
      loginToReviewLink(copiedLink, password);
      cy.get('studio-lite-user-reviews-area').within(() => {
        cy.get('mat-row.review-row').should('have.length', 1);
        cy.contains('a.review-link', externalReview).should('exist');
      });
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains(json.home['logged-in-for-review']).should('be.visible');
      });
      cy.get('studio-lite-user-workspaces-area').should('not.exist');
      cy.get('[data-cy="goto-user-menu"]').should('not.exist');
    });

    it('sends an external visitor back home from workspaces and the administration', () => {
      ['/#/a/1', '/#/admin'].forEach(url => {
        cy.visit(url);
        cy.url().should('include', '/home');
        cy.get('studio-lite-user-reviews-area').should('be.visible');
        cy.get('studio-lite-user-workspaces-area').should('not.exist');
      });
    });

    it('lets an external visitor comment once a name is given', () => {
      cy.intercept('POST', '/api/reviews/*/units/*/comments').as('postExternalComment');
      openCommentDialog();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.get('mat-dialog-container').within(() => {
          // Without a user, a comment needs a name: it can be written at once, but sent only under a
          // name (#1797). The name field has the focus; the editor once took it and got the rest of the
          // name (#1785).
          cy.get(`input[placeholder="${json.review['enter-comment-name']}"]`).should('be.focused');
          cy.get('tiptap-editor').should('be.visible').type(commentText);
          cy.get('.new-comment .submit-button').should('be.disabled');
          cy.get(`input[placeholder="${json.review['enter-comment-name']}"]`).type(visitorName);
          cy.get('.new-comment .submit-button').should('be.enabled').click({ force: true });
        });
      });
      waitForSuccess('@postExternalComment');
      cy.get<Interception>('@postExternalComment').then(({ request }) => {
        // `/api/reviews/<review>/units/<unit>/comments`
        commentUnitId = new URL(request.url).pathname.split('/')[5];
      });
      cy.contains('studio-lite-comment', commentText).within(() => {
        cy.get('.comment-meta').should('contain', visitorName);
        cy.get('.comment-html').should('have.text', commentText);
      });
    });

    it('lets an external visitor neither change, delete, hide nor vote on the comment', () => {
      openCommentDialog();
      cy.contains('studio-lite-comment', commentText).within(() => {
        cy.contains('.comment-action', 'edit').should('not.exist');
        cy.get('.delete-action').should('not.exist');
        // Hiding hides the comment from everyone; a visitor without an account may not (#1784)
        cy.contains('.comment-action', 'visibility_off').should('not.exist');
        cy.contains('.comment-action', 'reply').should('be.enabled');
        cy.get('[data-cy="comment-vote-up"]').should('be.disabled');
        cy.get('[data-cy="comment-vote-down"]').should('be.disabled');
        cy.get('.vote-button-host').first().trigger('mouseenter');
      });
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.get('.mat-mdc-tooltip').should(
          'contain',
          json.comment['vote-needs-account']
        );
        cy.get('mat-dialog-container').within(() => {
          cy.contains('button', json.dialogs.close).click();
        });
      });
      cy.get('mat-dialog-container').should('not.exist');
    });

    it('keeps the comment begun while the name is cleared and typed anew', () => {
      const newName = 'Andere Person';
      const draft = 'Begonnener Kommentar';
      openCommentDialog();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.get('mat-dialog-container').within(() => {
          // With the name kept, the editor is ready at once and has the focus
          cy.focused().should('have.class', 'ProseMirror').type(draft);
          // Cleared, the name locks sending; the comment stays and is not sent under no name (#1797).
          // Typed anew, the name stays in its field and does not go into the comment (#1785).
          cy.get(`input[placeholder="${json.review['enter-comment-name']}"]`).clear();
          cy.get('tiptap-editor .ProseMirror').should('have.text', draft);
          cy.get('.new-comment .submit-button').should('be.disabled');
          cy.get(`input[placeholder="${json.review['enter-comment-name']}"]`)
            .type(newName)
            .should('have.value', newName);
          cy.get('tiptap-editor .ProseMirror').should('have.text', draft);
          cy.get('.new-comment .submit-button').should('be.enabled');
          cy.contains('button', json.dialogs.close).click();
        });
      });
      cy.get('mat-dialog-container').should('not.exist');
    });

    it('keeps a reply from being sent while the name is missing', () => {
      const reply = 'Begonnene Antwort';
      openCommentDialog();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.get(`input[placeholder="${json.review['enter-comment-name']}"]`).clear();
        cy.contains('studio-lite-comment', commentText).within(() => {
          cy.contains('.comment-action', 'reply').click();
          cy.get('tiptap-editor .ProseMirror').type(reply);
          cy.get('.submit-button').should('be.disabled');
        });
        cy.get(`input[placeholder="${json.review['enter-comment-name']}"]`).type(visitorName);
        cy.contains('studio-lite-comment', commentText).within(() => {
          cy.get('tiptap-editor .ProseMirror').should('have.text', reply);
          cy.get('.submit-button').should('be.enabled');
        });
        cy.get('mat-dialog-container').within(() => {
          cy.contains('button', json.dialogs.close).click();
        });
      });
      cy.get('mat-dialog-container').should('not.exist');
    });

    it('logs an external visitor out through the reviews area', () => {
      logoutFromReviewLink();
      cy.get('studio-lite-user-reviews-area').should('not.exist');
    });

    it('shows the comment of the external visitor to the workspace, under the given name', () => {
      login(Cypress.expose('username'), Cypress.expose('password'));
      cy.visitWs(primaryWorkspace);
      // The comment is on the review's first unit; which one that is, the request it was sent with
      // says. The unit is opened through its route, on the tab with its comments.
      cy.location('hash').then(hash => {
        const workspaceId = hash.split('/')[2];
        cy.intercept('GET', `/api/workspaces/${workspaceId}/units/${commentUnitId}/comments`)
          .as('getWorkspaceComments');
        cy.visit(`/#/a/${workspaceId}/${commentUnitId}/comments`);
      });
      waitForSuccess('@getWorkspaceComments');
      cy.contains('studio-lite-comment', commentText).within(() => {
        cy.get('.comment-meta').should('contain', visitorName);
        cy.get('.comment-html').should('have.text', commentText);
      });
    });
  });

  // A review whose booklet settings were never touched: pageNaviButtons then means its default,
  // SEPARATE_BOTTOM, and the player shows its pages one by one without buttons of its own. Without
  // the studio's navigation the pages after the first could not be reached (#1800).
  describe('#1800 the page navigation of a review without booklet settings', () => {
    const defaultsReview = 'DefaultsReview';

    it('creates a review with a unit of three pages and leaves the booklet settings alone', () => {
      loginWithUser(Cypress.expose('username'), Cypress.expose('password'));
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      createReview(defaultsReview, ['M6_AK0011']);
    });

    // The start page names what applies, the review's own value where a setting is empty (#1803)
    it('lists the settings the review applies on its start page, marked as defaults', () => {
      cy.visit('/');
      openReview(defaultsReview);
      cy.translate(Cypress.expose('locale')).then(json => {
        const config = json['booklet-config'];
        cy.get('mat-expansion-panel-header').click();
        cy.get('[data-cy="booklet-config-show-pageNaviButtons"]')
          .should('contain.text', config.pageNaviButtons.SEPARATE_BOTTOM)
          .and('contain.text', config['is-default']);
        cy.get('[data-cy="booklet-config-show-unitTitle"]')
          .should('contain.text', config.unitTitle.OFF)
          .and('contain.text', config['is-default']);
        cy.get('[data-cy^="booklet-config-show-"]').should('have.length', 6);
      });
    });

    it('shows one page button per page and turns the page with them', () => {
      cy.visit('/');
      openReview(defaultsReview);
      startReview();
      cy.get('studio-lite-unit-player [data-cy="page-navigation-page"]', { timeout: 30000 })
        .should('have.length', 3)
        .eq(1)
        .click();
      cy.get('studio-lite-unit-player [data-cy="page-navigation-page"]')
        .eq(1)
        .should('be.disabled');
    });
  });

  // Units and settings ticked while a review loads were reset by its arrival (#1786). The review
  // admin keeps them disabled until then; its answer is held back here to see that.
  describe('#1786 the review admin while a review loads', () => {
    const firstReview = 'LockedReviewOne';
    const secondReview = 'LockedReviewTwo';
    const newReview = 'LockedReviewNew';
    const unitCheckbox = '[data-cy="workspace-select-unit-list-checkbox-M6_AK0013"] input';
    const reviewName = '[data-cy="workspace-review-config-name"]';

    const holdBackReview = (): void => {
      cy.intercept('GET', '/api/workspaces/*/reviews/*', req => {
        req.on('response', res => { res.setDelay(2000); });
      }).as('heldBackReview');
    };

    const expectLocked = (locked: boolean): void => {
      const state = locked ? 'be.disabled' : 'be.enabled';
      cy.get(unitCheckbox).should(state);
      cy.get(reviewName).should(state);
    };

    it('creates two reviews', () => {
      loginWithUser(Cypress.expose('username'), Cypress.expose('password'));
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      createReview(firstReview, ['M6_AK0011']);
      goToReviewAdmin();
      createReview(secondReview, ['M6_AK0011', 'M6_AK0012']);
    });

    it('locks the units and the settings while another review loads', () => {
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      selectReviewInAdmin(firstReview);
      expectLocked(false);
      holdBackReview();
      cy.contains('mat-row', secondReview).click();
      expectLocked(true);
      cy.wait('@heldBackReview');
      expectLocked(false);
      cy.get(reviewName).should('have.value', secondReview);
      cy.get('[data-cy^="workspace-select-unit-list-checkbox-"] input:checked').should('have.length', 2);
      cy.get('[data-cy="workspace-review-close"]').click();
    });

    it('locks the units and the settings of a new review until it has loaded', () => {
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      cy.intercept('POST', '/api/workspaces/*/reviews').as('createLockedReview');
      holdBackReview();
      cy.get('[data-cy="workspace-review-menu-add-review-button"]')
        .should('be.visible')
        .click();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.get(`input[placeholder="${json.workspace['new-review-name']}"]`)
          .should('be.visible')
          .clear()
          .type(newReview);
        cy.get('.mat-mdc-dialog-component-host > .mat-mdc-dialog-actions').within(() => {
          cy.get('button').contains(json.workspace.save).click();
        });
      });
      waitForSuccess('@createLockedReview');
      expectLocked(true);
      cy.wait('@heldBackReview');
      expectLocked(false);
      cy.get(reviewName).should('have.value', newReview);
      cy.get('[data-cy="workspace-review-close"]').click();
    });

    // Until then the menu had link, units and settings of the review selected before (#1810)
    it('locks the review menu while another review loads', () => {
      const menuButtons = ['export', 'print', 'start']
        .map(button => `[data-cy="workspace-review-menu-${button}-review-button"] .mat-mdc-button-base`);
      const expectMenuLocked = (locked: boolean): void => {
        menuButtons.forEach(button => cy.get(button)
          .should(locked ? 'have.class' : 'not.have.class', 'mat-mdc-button-disabled'));
      };
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      selectReviewInAdmin(firstReview);
      expectMenuLocked(false);
      holdBackReview();
      cy.contains('mat-row', secondReview).click();
      expectMenuLocked(true);
      cy.wait('@heldBackReview');
      expectMenuLocked(false);
      cy.get('[data-cy="workspace-review-close"]').click();
    });
  });

  // What is typed while a review is saved was not sent: it stays unsaved, and the button stays locked until the
  // answer. A rename reloads the list only, since reloading the review replaced what was typed (#2094).
  describe('#2094 entries made while a review is saved', () => {
    const savingReview = 'SavingReview';
    const reviewName = '[data-cy="workspace-review-config-name"]';
    const saveButton = (timeout?: number): Cypress.Chainable<JQuery<HTMLButtonElement>> => cy
      .translate(Cypress.expose('locale'))
      .then(json => cy.get('studio-lite-save-changes')
        .contains('button', json.workspace.save, timeout === undefined ? {} : { timeout }));

    it('keeps a name typed while saving unsaved and saves it with the next save', () => {
      cy.visitWs(primaryWorkspace);
      workspaceOfPage().then(({ wsId, token }) => {
        cy.addReviewAPI(wsId, savingReview, token).its('status').should('equal', 201);
      });
      goToReviewAdmin();
      selectReviewInAdmin(savingReview);
      // the answer to the first save is held back until the test has typed on
      let release = (): void => undefined;
      const held = new Promise<void>(resolve => { release = resolve; });
      let saves = 0;
      cy.intercept('PATCH', '/api/workspaces/*/reviews/*', req => {
        saves += 1;
        if (saves === 1) req.on('response', () => held);
      }).as('saveReviewSlowly');

      cy.get(reviewName).clear().type('Vorher');
      saveButton().click();
      cy.get(reviewName).type(' danach');
      // within the 10 s the held answer may wait, so that a missing lock fails here and says so
      saveButton(2000).should('be.disabled');
      cy.then(() => release());
      cy.wait('@saveReviewSlowly').its('request.body.name').should('equal', 'Vorher');

      cy.get(reviewName).should('have.value', 'Vorher danach');
      saveButton().should('be.enabled').click();
      cy.wait('@saveReviewSlowly').its('request.body.name').should('equal', 'Vorher danach');
      saveButton().should('be.disabled');
      cy.contains('mat-row', 'Vorher danach').should('exist');
      cy.get('[data-cy="workspace-review-close"]').click();
    });
  });

  // Esc, a click beside the review admin and the browser's back closed it and dropped what was not saved (#2501)
  describe('#2501 leaving the review admin with unsaved changes', () => {
    const askingReview = 'AskingReview';
    const reviewName = '[data-cy="workspace-review-config-name"]';
    const answer = (button: 'cancel' | 'reject'): void => {
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('mat-dialog-container', json.workspace['reject-review-continue'])
          .should('be.visible')
          .within(() => {
            cy.contains('button', json.workspace[button]).click();
          });
        // until it is gone, the next question would be found in the one still closing
        cy.contains('mat-dialog-container', json.workspace['reject-review-continue']).should('not.exist');
      });
    };
    const keepChanges = (): void => {
      answer('cancel');
      cy.get(reviewName).should('have.value', `${askingReview} geändert`);
    };

    it('asks before they are dropped, and leaves the unit once they may be', () => {
      cy.visitWs(primaryWorkspace);
      workspaceOfPage().then(({ wsId, token }) => {
        cy.addReviewAPI(wsId, askingReview, token).its('status').should('equal', 201);
      });
      // opened over a unit: leaving it asks the review admin first, then the unit
      selectUnit('M6_AK0011');
      cy.location('hash').should('match', /^#\/a\/\d+\/\d+/);
      goToReviewAdmin();
      selectReviewInAdmin(askingReview);
      cy.get(reviewName).type(' geändert');

      cy.get('body').type('{esc}');
      keepChanges();
      // the question's own backdrop may still be fading out
      cy.get('.cdk-overlay-backdrop').should('have.length', 1).click({ force: true });
      keepChanges();
      cy.go('back');
      keepChanges();
      cy.location('hash').should('match', /^#\/a\/\d+\/\d+/);

      cy.go('back');
      answer('reject');
      cy.get('studio-lite-reviews').should('not.exist');
      cy.location('hash').should('not.match', /^#\/a\/\d+\/\d+/);
    });
  });

  // Asked about the unsaved changes before a review was added or deleted, the user was asked again once the list
  // was back -- though nothing was left to discard (#2517)
  describe('#2517 adding or deleting a review while another one has unsaved changes', () => {
    const deletedReview = 'DeletedReview';
    const changedReview = 'ChangedReview';
    const addedReview = 'AddedReview';
    const reviewName = '[data-cy="workspace-review-config-name"]';

    before(() => {
      cy.visitWs(primaryWorkspace);
      workspaceOfPage().then(({ wsId, token }) => {
        cy.addReviewAPI(wsId, deletedReview, token).its('status').should('equal', 201);
        cy.addReviewAPI(wsId, changedReview, token).its('status').should('equal', 201);
      });
    });

    it('asks only whether to delete a changed review', () => {
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      selectReviewInAdmin(deletedReview);
      cy.get(reviewName).type(' geändert');
      cy.intercept('DELETE', '/api/workspaces/*/reviews/*').as('deleteChangedReview');
      cy.get('[data-cy="workspace-review-menu-delete-review-button"]').click();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('mat-dialog-container', json.workspace['delete-review-continue']).within(() => {
          cy.contains('button', json.workspace.delete).click();
        });
        waitForSuccess('@deleteChangedReview');
        // the list is back and nothing is selected: the question about the changes would have come before
        cy.contains(json.workspace['select-review']).should('be.visible');
        cy.contains('mat-dialog-container', json.workspace['reject-review-continue']).should('not.exist');
      });
      cy.contains('mat-row', deletedReview).should('not.exist');
      cy.get('[data-cy="workspace-review-close"]').click();
      cy.get('studio-lite-reviews').should('not.exist');
    });

    it('asks once about the changes before another review is added', () => {
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      selectReviewInAdmin(changedReview);
      cy.get(reviewName).type(' geändert');
      cy.intercept('POST', '/api/workspaces/*/reviews').as('addAfterChanges');
      cy.get('[data-cy="workspace-review-menu-add-review-button"]').click();
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('mat-dialog-container', json.workspace['reject-review-continue']).within(() => {
          cy.contains('button', json.workspace.reject).click();
        });
        cy.get(`input[placeholder="${json.workspace['new-review-name']}"]`)
          .should('be.visible')
          .type(addedReview);
        cy.get('.mat-mdc-dialog-component-host > .mat-mdc-dialog-actions').within(() => {
          cy.get('button').contains(json.workspace.save).click();
        });
        waitForSuccess('@addAfterChanges');
        cy.get(reviewName).should('have.value', addedReview);
        cy.contains('mat-dialog-container', json.workspace['reject-review-continue']).should('not.exist');
      });
      cy.get('[data-cy="workspace-review-close"]').click();
      cy.get('studio-lite-reviews').should('not.exist');
    });
  });

  // The database returns the settings with `reviewConfig` first, the list ticks the units in its own order: compared
  // in their order, a unit ticked and unticked again left Save enabled (#2600)
  describe('#2600 a unit ticked and unticked again', () => {
    const untouchedReview = 'UntouchedReview';
    const unit = 'M6_AK0013';
    const saveButton = (): Cypress.Chainable<JQuery<HTMLElement>> => cy
      .translate(Cypress.expose('locale'))
      .then(json => cy.get('studio-lite-save-changes').contains('button', json.workspace.save));

    before(() => {
      cy.visitWs(primaryWorkspace);
      workspaceOfPage().then(({ wsId, token }) => {
        cy.getUnitsByWsAPI(wsId, token).then(units => {
          expect(units.status, 'units').to.equal(200);
          const idOf = (key: string): number => (units.body as { id: number; key: string }[])
            .find(listed => listed.key === key)?.id as number;
          cy.addReviewAPI(wsId, untouchedReview, token).then(created => {
            expect(created.status, untouchedReview).to.equal(201);
            // saved in the order the list does not tick them in, with both configs as the dialog saves them
            cy.requestWorkspaceAPI('PATCH', `${wsId}/reviews/${created.body}`, token, {
              id: Number(created.body),
              name: untouchedReview,
              settings: {
                bookletConfig: { unitTitle: 'OFF' },
                reviewConfig: {
                  canComment: true, showCoding: false, showMetadata: true, showOthersComments: false
                }
              },
              units: [idOf('M6_AK0012'), idOf('M6_AK0011')]
            }).its('status').should('equal', 200);
          });
        });
      });
    });

    it('leaves Save disabled', () => {
      cy.visitWs(primaryWorkspace);
      goToReviewAdmin();
      selectReviewInAdmin(untouchedReview);
      saveButton().should('be.disabled');
      const checkbox = `[data-cy="workspace-select-unit-list-checkbox-${unit}"] input`;

      cy.get(checkbox).check();
      saveButton().should('be.enabled');
      cy.get(checkbox).uncheck();

      saveButton().should('be.disabled');
      cy.get('[data-cy="workspace-review-close"]').click();
      cy.get('studio-lite-reviews').should('not.exist');
    });
  });
});
