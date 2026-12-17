import { AccessLevel } from '@studio-lite/shared-code';
import { UnitData, UserData } from '../../../support/testData';
import { loginWithUser } from '../../../support/helpers';
import { createGroupAdminBaseAPI } from '../../../support/helpers/test-base';
import { openIn, shoot } from '../../../support/helpers/help-scenes';

// The scene of the help chapter "Startseite" (#2524), in every language of the help (see
// support/helpers/help-scenes.ts): the home page of a person with two workspace groups, one of which they manage,
// and a review. The home page shows every group of its person at once, so each language has a person of its own.
// People, groups, workspaces, units and reviews are invented.
describe('The help chapter on the home page', () => {
  interface Scene {
    language: string;
    prefix: string;
    person: UserData;
    groups: { name: string; managed: boolean; workspaces: string[] }[];
    review: { name: string; unit: UnitData };
  }
  const scenes: Scene[] = [
    {
      language: 'de',
      prefix: '',
      person: {
        username: 'mklein', password: '5678', firstName: 'Mara', lastName: 'Klein'
      },
      groups: [
        { name: 'Mathematik', managed: true, workspaces: ['Mathematik 4', 'Mathematik 6'] },
        { name: 'Deutsch', managed: false, workspaces: ['Lesen 3'] }
      ],
      review: { name: 'Durchsicht Brüche', unit: { shortname: 'BRUCH01', name: 'Brüche vergleichen', group: '' } }
    },
    {
      language: 'en',
      prefix: '/en',
      person: {
        username: 'staylor', password: '5678', firstName: 'Sam', lastName: 'Taylor'
      },
      groups: [
        { name: 'Mathematics', managed: true, workspaces: ['Mathematics 4', 'Mathematics 6'] },
        { name: 'English', managed: false, workspaces: ['Reading 3'] }
      ],
      review: { name: 'Fractions check', unit: { shortname: 'FRAC01', name: 'Comparing fractions', group: '' } }
    }
  ];

  // the review in the first workspace of the first group, with its one unit
  const addReview = (wsId: string, { name, unit }: Scene['review'], token: string) => {
    cy.createUnitAPI(wsId, unit, token).then(created => {
      expect(created.status, unit.shortname).to.equal(201);
      const unitId = Number(created.body);
      cy.addReviewAPI(wsId, name, token).then(added => {
        expect(added.status, name).to.equal(201);
        const id = Number(added.body);
        cy.getReviewAPI(wsId, String(id), token).then(read => {
          expect(read.status, `${name} read`).to.equal(200);
          cy.updateReviewAPI(wsId, {
            id, name, link: read.body.link, units: [unitId]
          }, token).its('status').should('equal', 200);
        });
      });
    });
  };

  before(() => {
    createGroupAdminBaseAPI({ users: [] }).then(({ token }) => cy.getUserIdAPI(token).then(me => {
      // the review is created by the first user, with the role it needs there
      const firstUser = { id: String(me.body.userId), access: AccessLevel.Super };
      scenes.forEach(({ person, groups, review }) => {
        cy.createUserAPI(person, token).then(createdPerson => {
          expect(createdPerson.status, person.username).to.equal(201);
          const personId = String(createdPerson.body);
          groups.forEach(({ name, managed, workspaces }, g) => {
            cy.createGroupAPI({ id: '', name }, token).then(group => {
              expect(group.status, name).to.equal(201);
              const groupId = String(group.body);
              if (managed) cy.setAdminsOfGroupAPI([personId], groupId, token).its('status').should('equal', 200);
              workspaces.forEach((workspace, w) => {
                cy.createWsAPI(groupId, { id: '', name: workspace }, token).then(ws => {
                  expect(ws.status, workspace).to.equal(201);
                  const wsId = String(ws.body);
                  const withReview = g === 0 && w === 0;
                  cy.setUsersOfWsAPI(wsId, [
                    { id: personId, access: AccessLevel.Developer },
                    ...(withReview ? [firstUser] : [])
                  ], token).its('status').should('equal', 200);
                  if (withReview) addReview(wsId, review, token);
                });
              });
            });
          });
        });
      });
    }));
  });

  beforeEach(() => {
    // as high as the cards: the page below them stays empty
    cy.viewport(1000, 500);
  });

  scenes.forEach(({
    language, prefix, person, review
  }) => {
    it(`shows the home page of a person with two workspace groups and a review (${language})`, () => {
      loginWithUser(person.username, person.password);
      openIn(prefix, '/home');
      cy.contains('a.review-link', review.name).should('be.visible');
      cy.get('[data-cy^="home-group-settings-"]').should('have.length', 1);
      shoot(cy.get('studio-lite-home .home-body'), language, 'start-page');
    });
  });
});
