import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData, UserData } from '../../../support/testData';
import { FIRST_WORKSPACE_REQUEST_TIMEOUT } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import {
  atSceneTime, nameFirstUser, openIn, shoot
} from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Kommentare" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): a thread in which another person asks, the first user answers and agrees. The
// browser is logged in as the first user; both write through the API. People, workspaces and units are invented.
describe('The help chapter on comments', () => {
  const otherPerson: UserData = {
    username: 'mklein', password: '5678', firstName: 'Mara', lastName: 'Klein'
  };
  interface Scene {
    language: string;
    prefix: string;
    workspace: string;
    unit: UnitData;
    question: string;
    answer: string;
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      workspace: 'Mathematik 4',
      unit: { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: 'Brüche' },
      question: 'Sollen die Brüche in der zweiten Teilaufgabe gekürzt angegeben werden?',
      answer: 'Ja, ich ergänze das im Aufgabentext.'
    },
    {
      language: 'en',
      prefix: '/en',
      workspace: 'Mathematics 4',
      unit: { shortname: 'FRAC01', name: 'Comparing fractions', group: 'Fractions' },
      question: 'Should the fractions in the second part be given in lowest terms?',
      answer: 'Yes, I will add that to the task text.'
    }
  ];
  const ids: Record<string, { wsId: string; unitId: string }> = {};
  let firstUser = { id: 0, name: '' };

  beforeEach(() => {
    cy.viewport(1000, 720);
    atSceneTime();
  });

  before(() => {
    createGroupAdminBaseAPI({
      users: [{ user: otherPerson, access: AccessLevel.Developer }],
      firstUserAccess: AccessLevel.Super
    }).then(base => {
      const { token } = base;
      nameFirstUser(token);
      cy.getUserIdAPI(token).then(me => {
        firstUser = { id: me.body.userId, name: me.body.userLongName || me.body.userName };
      });
      [base.wsId, base.secondaryWsId].forEach((wsId, i) => {
        const { language, workspace, unit } = scenes[i];
        cy.renameWsAPI(wsId, workspace, token).its('status').should('equal', 200);
        cy.createUnitAPI(wsId, unit, token).then(created => {
          expect(created.status, unit.shortname).to.equal(201);
          ids[language] = { wsId, unitId: String(created.body) };
        });
      });
      cy.loginAPI(otherPerson.username, otherPerson.password).then(session => {
        expect(session.status, 'login of the other person').to.equal(201);
        const otherToken: string = session.body.accessToken;
        cy.getUserIdAPI(otherToken).then(other => {
          scenes.forEach(({ language, question, answer }) => {
            const { wsId, unitId } = ids[language];
            cy.postCommentAPI(wsId, unitId, {
              body: `<p>${question}</p>`,
              userName: `${otherPerson.firstName} ${otherPerson.lastName}`,
              userId: other.body.userId,
              unitId: Number(unitId)
            }, otherToken).then(asked => {
              expect(asked.status, 'question').to.equal(201);
              const questionId = String(asked.body);
              cy.postCommentAPI(wsId, unitId, {
                body: `<p>${answer}</p>`,
                userName: firstUser.name,
                userId: firstUser.id,
                unitId: Number(unitId),
                parentId: Number(questionId)
              }, token).its('status').should('equal', 201);
              cy.voteCommentAPI(wsId, unitId, questionId, 'up', token).its('status').should('be.oneOf', [200, 201]);
            });
          });
        });
      });
    });
  });

  scenes.forEach(({ language, prefix, answer }) => {
    describe(language, () => {
      it('shows a thread with a reply and an upvote', () => {
        const { wsId, unitId } = ids[language];
        cy.intercept('GET', `/api/workspaces/${wsId}/units/${unitId}/comments`).as('loadComments');
        openIn(prefix, `/a/${wsId}/${unitId}/comments`);
        cy.wait('@loadComments', { requestTimeout: FIRST_WORKSPACE_REQUEST_TIMEOUT });
        cy.contains('studio-lite-comment', answer).should('be.visible');
        cy.get('[data-cy="comment-vote-up"]').first().should('be.visible');
        // the tab's component has no selector of its own: the discussion's container is its root
        shoot(cy.get('studio-lite-comments').parent(), language, 'comments');
      });
    });
  });
});
