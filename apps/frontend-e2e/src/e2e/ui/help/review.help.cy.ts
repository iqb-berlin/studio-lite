import { AccessLevel } from '@studio-lite/shared-code';
import { UserData } from '../../../support/testData';
import { createGroupAdminBaseAPI, deleteTestBaseAPI } from '../../../support/helpers/test-base';
import {
  atSceneTime, nameFirstUser, openIn, shoot
} from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Eine Aufgabenfolge durchsehen" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the first unit of a review in the aspect player, with its description and the
// comment of someone else beside it and the button for commenting at the top. The browser is logged in as the first
// user, who has the Admin role in the workspace. Workspaces, units, the review and the comment are invented.
describe('The help chapter on looking through a review', () => {
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    units: { key: string; name: string }[];
    review: string;
    question: string;
    description: string;
    comment: string;
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      units: [{ key: 'BRUCH01', name: 'Brüche vergleichen' }, { key: 'BRUCH02', name: 'Brüche kürzen' }],
      review: 'Brüche',
      question: 'Welcher Bruch ist am größten?',
      description: 'Drei Stammbrüche werden der Größe nach verglichen.',
      comment: 'Vielleicht noch 1/5 als vierte Antwort?'
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      units: [{ key: 'FRAC01', name: 'Comparing fractions' }, { key: 'FRAC02', name: 'Reducing fractions' }],
      review: 'Fractions',
      question: 'Which fraction is the largest?',
      description: 'Three unit fractions are compared by size.',
      comment: 'Maybe add 1/5 as a fourth answer?'
    }
  ];
  const player = 'iqb-player-aspect@3.1';
  // who commented on the unit before, with the Commenter role
  const reviewer: UserData = {
    username: 'lhoffmann', password: '5678', firstName: 'Lea', lastName: 'Hoffmann'
  };
  const ids: Record<string, string> = {};

  // one page with one section holding a single-choice question, its settings taken from a unit of the fixtures
  const definitionOf = (question: string): string => JSON.stringify({
    type: 'aspect-unit-definition',
    version: '4.11.0',
    stateVariables: [],
    enableSectionNumbering: false,
    sectionNumberingPosition: 'left',
    showUnitNavNext: false,
    pages: [{
      hasMaxWidth: true,
      maxWidth: 750,
      margin: 30,
      backgroundColor: '#ffffff',
      alwaysVisible: false,
      alwaysVisiblePagePosition: 'left',
      alwaysVisibleAspectRatio: 50,
      sections: [{
        elements: [{
          isRelevantForPresentationComplete: true,
          id: 'radio_1',
          alias: 'radio_1',
          dimensions: {
            width: 180,
            height: 100,
            isWidthFixed: false,
            isHeightFixed: false,
            minWidth: null,
            maxWidth: null,
            minHeight: null,
            maxHeight: null
          },
          position: {
            xPosition: 0,
            yPosition: 0,
            gridColumn: 1,
            gridColumnRange: 1,
            gridRow: 1,
            gridRowRange: 1,
            marginLeft: { value: 0, unit: 'px' },
            marginRight: { value: 0, unit: 'px' },
            marginTop: { value: 0, unit: 'px' },
            marginBottom: { value: 0, unit: 'px' },
            zIndex: 0
          },
          styling: {
            backgroundColor: 'transparent',
            fontColor: '#000000',
            font: 'NunitoSans',
            fontSize: 20,
            bold: false,
            italic: false,
            underline: false,
            lineHeight: 135
          },
          label: question,
          value: null,
          required: false,
          requiredWarnMessage: '',
          readOnly: false,
          type: 'radio',
          options: [{ text: '1/2' }, { text: '1/3' }, { text: '1/4' }],
          alignment: 'column',
          strikeOtherOptions: false
        }],
        height: 400,
        backgroundColor: '#ffffff',
        dynamicPositioning: true,
        autoColumnSize: true,
        autoRowSize: true,
        gridColumnSizes: [{ value: 1, unit: 'fr' }],
        gridRowSizes: [{ value: 1, unit: 'fr' }],
        visibilityDelay: 0,
        animatedVisibility: false,
        enableReHide: false,
        logicalConnectiveOfRules: 'disjunction',
        visibilityRules: [],
        ignoreNumbering: false
      }]
    }]
  });

  beforeEach(() => {
    cy.viewport(1280, 720);
    atSceneTime();
  });

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: reviewer, access: AccessLevel.Commenter }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      const { token } = base;
      nameFirstUser(token);
      cy.addModuleAPI('iqb-player-aspect-3.1.0.html', token).its('status').should('equal', 201);
      cy.loginAPI(reviewer.username, reviewer.password).then(session => {
        expect(session.status, 'login of the reviewer').to.equal(201);
        const reviewerToken: string = session.body.accessToken;
        cy.getUserIdAPI(reviewerToken).then(me => {
          [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
            const scene = scenes[i];
            const unitIds: number[] = [];
            cy.renameWsAPI(wsId, scene.workspace, token).its('status').should('equal', 200);
            scene.units.forEach(unit => {
              cy.requestWorkspaceAPI('POST', `${wsId}/units`, token, { key: unit.key, name: unit.name, player })
                .then(created => {
                  expect(created.status, unit.key).to.equal(201);
                  unitIds.push(Number(created.body));
                });
            });
            cy.then(() => {
              const [first] = unitIds;
              cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${first}/properties`, token, {
                id: first, description: scene.description
              }).its('status').should('equal', 200);
              cy.requestWorkspaceAPI('PATCH', `${wsId}/units/${first}/definition`, token, {
                definition: definitionOf(scene.question),
                variables: [{
                  id: 'radio_1',
                  alias: 'radio_1',
                  type: 'integer',
                  format: '',
                  nullable: false,
                  multiple: false,
                  values: ['1/2', '1/3', '1/4'].map((label, v) => ({ label, value: String(v + 1) })),
                  valuePositionLabels: [],
                  valuesComplete: true
                }]
              }).its('status').should('equal', 200);
              cy.postCommentAPI(wsId, String(first), {
                body: `<p>${scene.comment}</p>`,
                userName: 'Hoffmann, Lea',
                userId: me.body.userId,
                unitId: first
              }, reviewerToken).its('status').should('equal', 201);
              cy.addReviewAPI(wsId, scene.review, token).then(added => {
                expect(added.status, scene.review).to.equal(201);
                ids[scene.language] = String(added.body);
                cy.requestWorkspaceAPI('PATCH', `${wsId}/reviews/${added.body}`, token, {
                  id: Number(added.body),
                  name: scene.review,
                  settings: {
                    reviewConfig: {
                      showMetadata: true, showCoding: false, canComment: true, showOthersComments: true
                    },
                    bookletConfig: {}
                  },
                  units: unitIds
                }).its('status').should('equal', 200);
              });
            });
          });
        });
      });
    });
  });

  after(() => {
    deleteTestBaseAPI();
  });

  scenes.forEach(({
    language, prefix, units, question, comment
  }) => {
    describe(language, () => {
      it('shows a unit in the review', () => {
        cy.intercept('GET', '/api/reviews/*/units/*/definition').as('loadDefinition');
        openIn(prefix, `/review/${ids[language]}`);
        cy.get('.continue-button a', { timeout: 30000 }).click();
        cy.wait('@loadDefinition');
        // Only the text shown is read: the body also holds the player's scripts (~2 MB), and a failed check on all
        // of it hangs the browser until the CI job times out (#2591).
        cy.get('studio-lite-unit-player iframe', { timeout: 30000 })
          .its('0.contentDocument.body.innerText', { timeout: 30000 })
          .should('contain', question);
        cy.get('studio-lite-unit-info .infoPanel', { timeout: 15000 })
          .should('be.visible')
          .and('contain.text', units[0].key)
          .and('contain.text', comment);
        cy.get('studio-lite-add-comment-button button').should('be.enabled');
        // the whole window: the header with the buttons of the review, the unit, and the panel beside it
        shoot(cy.get('app-root'), language, 'review', root => {
          const view = root.ownerDocument.documentElement;
          return {
            x: 0, y: 0, width: view.clientWidth, height: view.clientHeight
          };
        });
      });
    });
  });
});
