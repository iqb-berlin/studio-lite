import { AccessLevel } from '@studio-lite/shared-code';
import {
  addFirstUser,
  clearFormControl,
  clearUserFilter,
  clickIndexTabAdmin,
  clickIndexTabWsgAdmin,
  createGroup,
  createNewUser,
  deleteGroup,
  deleteUser,
  editInput,
  filterUsers,
  goToAdminUsers,
  makeAdminOfGroup,
  renameGroup,
  saveUserEdit,
  selectUserRow,
  waitForSuccess
} from '../../../support/helpers';
import { addState } from '../../../support/helpers/group-admin';
import { selectProfileForGroupFromAdmin } from '../../../support/metadata/metadata-util';
import { IqbProfile } from '../../../support/metadata/iqbProfile';
import { secondaryUser, standardUser, UserData } from '../../../support/testData';

describe('Admin User Management', () => {
  const editTarget = secondaryUser;

  before(() => {
    cy.clearLocalStorage();
    cy.clearCookies();
    addFirstUser();
  });

  // ─── Users tab: component visibility ─────────────────────────────────────────

  describe('Users tab', () => {
    beforeEach(() => {
      goToAdminUsers();
    });

    it('shows the users and users-menu components', () => {
      cy.get('studio-lite-users').should('exist');
      cy.get('studio-lite-users-menu').should('exist');
    });

    it('opens the add-user form via the users-menu button', () => {
      cy.get('[data-cy="admin-users-menu-add-user"]').click();
      cy.get('[data-cy="admin-edit-user-username"]').should('be.visible');
    });

    it('disables submit when username is empty', () => {
      cy.get('[data-cy="admin-users-menu-add-user"]').click();
      cy.get('[data-cy="admin-edit-user-username"]').clear();
      cy.get('[data-cy="admin-edit-user-button"]').should('be.disabled');
    });

    it('filters the user list and clears it again', () => {
      createNewUser(editTarget);
      filterUsers(editTarget.username);
      cy.contains('mat-row', editTarget.username).should('be.visible');
      cy.contains('mat-row', Cypress.expose('username')).should('not.exist');

      clearUserFilter();
      cy.contains('mat-row', Cypress.expose('username')).should('be.visible');
      cy.contains('mat-row', editTarget.username).should('be.visible');

      deleteUser(editTarget.username);
    });

    // The API refuses to delete the own account (#1949), so its row offers no delete button.
    it('offers no delete button in the row of the logged-in admin (#1949)', () => {
      cy.window().then(win => {
        const token = win.localStorage.getItem('id_token') || '';
        // a user no other test here creates, so that a failure leaves nothing in their way
        cy.createUserAPI(standardUser, token).then(user => {
          expect(user.status, standardUser.username).to.equal(201);
          goToAdminUsers();
          cy.contains('mat-row', Cypress.expose('username'))
            .find('[data-cy="admin-users-delete-user"]')
            .should('not.exist');
          cy.contains('mat-row', standardUser.username)
            .find('[data-cy="admin-users-delete-user"]')
            .should('exist');
          cy.deleteUsersAPI([String(user.body)], token).its('status').should('equal', 200);
        });
      });
    });

    // Which accounts are left without a workspace, and may be deleted after asking (#942)
    it('shows the workspaces of an account with the role in each (#942)', () => {
      // a user, group and workspaces no other test here creates, so that a failure leaves nothing in their way
      const assignedUser: UserData = { username: 'arbeitsbereiche942', password: '5678', isAdmin: false };
      cy.window().then(win => {
        const token = win.localStorage.getItem('id_token') || '';
        cy.createUserAPI(assignedUser, token).then(user => {
          expect(user.status, assignedUser.username).to.equal(201);
          cy.createGroupAPI({ id: '', name: 'Gruppe #942' }, token).then(group => {
            expect(group.status, 'group').to.equal(201);
            ['Bereich A', 'Bereich B'].forEach(name => {
              cy.createWsAPI(String(group.body), { id: '', name }, token).then(ws => {
                expect(ws.status, name).to.equal(201);
                cy.setUsersOfWsAPI(String(ws.body), [{ id: String(user.body), access: AccessLevel.Developer }], token)
                  .its('status').should('equal', 200);
              });
            });
            goToAdminUsers();
            // the column "Zugriffe" shows the number on the button (#2441)
            cy.translate(Cypress.expose('locale')).then(json => {
              cy.contains('mat-header-cell', json.user['workspace-access']).should('be.visible');
            });
            cy.contains('mat-row', assignedUser.username)
              .find('[data-cy="admin-users-workspaces"]')
              .invoke('text')
              .invoke('trim')
              .should('equal', '2');
            cy.contains('mat-row', Cypress.expose('username'))
              .find('[data-cy="admin-users-workspaces"]')
              .invoke('text')
              .invoke('trim')
              .should('equal', '0');
            cy.contains('mat-row', assignedUser.username)
              .find('[data-cy="admin-users-workspaces"]')
              .click();
            cy.get('[data-cy="user-workspaces-row"]').should('have.length', 2);
            cy.get('[data-cy="user-workspaces-row"]').then(rows => {
              expect(Array.from(rows).map(row => Array.from(row.children).map(cell => cell.textContent?.trim())))
                .to.deep.equal([
                  ['Gruppe #942', 'Bereich A', 'Entwickler:in'],
                  ['Gruppe #942', 'Bereich B', 'Entwickler:in']
                ]);
            });
            cy.get('mat-dialog-container button[mat-dialog-close]').click();
            // the own account: an administrator, but assigned to none of them
            cy.contains('mat-row', Cypress.expose('username'))
              .find('[data-cy="admin-users-workspaces"]')
              .click();
            cy.get('[data-cy="user-workspaces-none"]').should('be.visible');
            cy.get('mat-dialog-container button[mat-dialog-close]').click();
            cy.deleteGroupsAPI([String(group.body)], token).its('status').should('equal', 200);
          });
          cy.deleteUsersAPI([String(user.body)], token).its('status').should('equal', 200);
        });
      });
    });

    // One session ends, one in use included: a lost device, a computer someone forgot to log out of (#2508)
    it('ends a session of an account after warning that someone may be working in it (#2508)', () => {
      // a user no other test here creates, so that a failure leaves nothing in their way
      const loggedInUser: UserData = { username: 'sessions2508', password: '5678', isAdmin: false };
      cy.window().then(win => {
        const token = win.localStorage.getItem('id_token') || '';
        cy.createUserAPI(loggedInUser, token).then(user => {
          expect(user.status, loggedInUser.username).to.equal(201);
          cy.loginAPI(loggedInUser.username, loggedInUser.password).then(session => {
            expect(session.status, 'login').to.equal(201);
            goToAdminUsers();
            cy.translate(Cypress.expose('locale')).then(json => {
              // the session the administrator works in is named, not offered
              cy.contains('mat-row', Cypress.expose('username'))
                .find('[data-cy="admin-users-sessions"]')
                .click();
              cy.get('[data-cy="user-sessions-own"]').should('have.length', 1);
              cy.get('mat-dialog-container button[mat-dialog-close]').click();

              cy.contains('mat-row', loggedInUser.username)
                .find('[data-cy="admin-users-sessions"]')
                .click();
              cy.get('[data-cy="user-sessions-row"]').should('have.length', 1);
              cy.get('[data-cy="user-sessions-end"]').click();
              const warning = json.admin['end-active-session'].split(' (')[0].replace('{{minutes}}', '30');
              cy.get('tc-confirm-dialog').contains(warning).should('be.visible');
              cy.contains('tc-confirm-dialog button', json.user['end-session']).click();
              cy.get('[data-cy="user-sessions-none"]').should('be.visible');
            });
            // logged out with the next request (#2115)
            cy.getUserIdAPI(session.body.accessToken).its('status').should('equal', 401);
            cy.get('mat-dialog-container button[mat-dialog-close]').click();
            cy.contains('mat-row', loggedInUser.username)
              .find('[data-cy="admin-users-sessions"]')
              .should('not.exist');
          });
          cy.deleteUsersAPI([String(user.body)], token).its('status').should('equal', 200);
        });
      });
    });

    it('sorts the table by username column', () => {
      cy.get('mat-header-cell').contains('Name', { matchCase: false }).click();
      cy.get('mat-header-cell.mat-sort-header-sorted, [aria-sort]').should('exist');
    });
  });

  // ─── Edit-user: CRUD flows ────────────────────────────────────────────────────

  describe('Edit user', () => {
    before(() => {
      createNewUser(editTarget);
    });

    after(() => {
      deleteUser(editTarget.username);
    });

    beforeEach(() => {
      goToAdminUsers();
      selectUserRow(editTarget.username);
      cy.get('[data-cy="admin-users-menu-edit-user"]').click();
    });

    it('opens the edit form pre-filled with current data', () => {
      cy.get('[data-cy="admin-edit-user-username"]')
        .should('be.visible')
        .and('have.value', editTarget.username);
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.clickDialogButton(json.cancel);
      });
    });

    it('updates the email address', () => {
      editInput('admin-edit-user-email', 'updated@example.com');
      saveUserEdit('updateEmail');
    });

    it('changes the password', () => {
      editInput('admin-edit-user-password', 'NewSecret99!');
      saveUserEdit('changePassword');
    });

    it('toggles the admin flag on and then off', () => {
      cy.get('[formcontrolname="isAdmin"]').click({ force: true });
      saveUserEdit('toggleAdmin');

      // Reopen the row and revert
      goToAdminUsers();
      selectUserRow(editTarget.username);
      cy.get('[data-cy="admin-users-menu-edit-user"]').click();
      cy.get('[formcontrolname="isAdmin"]').click({ force: true });
      saveUserEdit('revertAdmin');
    });

    it('clears and restores the email field (form-validation coverage)', () => {
      clearFormControl('email');
      cy.get('[data-cy="admin-edit-user-button"]').should('exist');
      editInput('admin-edit-user-email', 'restored@example.com');
      saveUserEdit('restoreEmail');
    });

    // The field turned red only once it had been left, with no word on why saving was held back, and
    // blanks around an address held it back as well (#2147).
    it('names the e-mail field that holds saving back and saves an address without its blanks (#2147)', () => {
      clearFormControl('email');
      editInput('admin-edit-user-email', 'no-address');
      cy.focused().should('have.attr', 'data-cy', 'admin-edit-user-email');
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains('mat-error', json.user['invalid-email']).should('be.visible');
      });
      cy.get('[data-cy="admin-edit-user-button"]').should('be.disabled');

      clearFormControl('email');
      cy.get('[data-cy="admin-edit-user-email"]').type(' trimmed@example.com ', { force: true });
      cy.intercept('PATCH', '/api/users/*').as('saveTrimmed');
      cy.get('[data-cy="admin-edit-user-button"]').click();
      cy.wait('@saveTrimmed').then(({ request, response }) => {
        expect(response?.statusCode).to.equal(200);
        expect(request.body.email).to.equal('trimmed@example.com');
      });
    });
  });

  // ─── Own account ──────────────────────────────────────────────────────────────

  describe('Own account', () => {
    // The API refuses it (#1950), so the dialog of the own account keeps the checkbox out of reach.
    it('offers no way to take away the own administrator right (#1950)', () => {
      goToAdminUsers();
      selectUserRow(Cypress.expose('username'));
      cy.get('[data-cy="admin-users-menu-edit-user"]').click();
      cy.get('[formcontrolname="isAdmin"] input[type="checkbox"]').should('be.disabled');
      cy.translate(Cypress.expose('locale')).then(json => {
        cy.contains(json.admin['own-admin-hint']).should('be.visible');
        cy.clickDialogButton(json.cancel);
      });
    });
  });

  // ─── Workspace groups: rename and assign admin ────────────────────────────────

  describe('Workspace Groups menu', () => {
    beforeEach(() => {
      cy.visit('/');
      cy.findAdminSettings().click();
      clickIndexTabAdmin('workspace-groups');
    });

    it('shows workspace-groups and workspace-groups-menu components', () => {
      cy.get('studio-lite-workspace-groups').should('exist');
      cy.get('studio-lite-workspace-groups-menu').should('exist');
    });

    it('renames a group', () => {
      createGroup('Rename Test Group');
      renameGroup('Rename Test Group', 'Umbenennte Gruppe');
      deleteGroup('Umbenennte Gruppe');
    });

    // Renaming a group and choosing its profiles sent settings along that were laid over the
    // stored ones: renaming wiped the profiles, choosing profiles wiped the states (#1960).
    it('keeps the profiles and the states of a group when it is renamed and given profiles', () => {
      // neither name contains the other, so that no selector finds both rows
      const group = 'Gruppe mit Profilen';
      const renamed = 'Umbenannt mit Status';
      createGroup(group);
      makeAdminOfGroup(group, [Cypress.expose('username')]);
      cy.findAdminGroupSettings(group).click();
      clickIndexTabWsgAdmin('settings');
      addState('Geprüft');

      selectProfileForGroupFromAdmin(group, IqbProfile.DEu);
      renameGroup(group, renamed);
      selectProfileForGroupFromAdmin(renamed, IqbProfile.MAu);

      // a page of its own, so that the list reloaded after saving cannot drop the selected row
      cy.visit('/');
      cy.findAdminSettings().click();
      clickIndexTabAdmin('workspace-groups');
      cy.contains('mat-row', renamed).click();
      cy.get('mat-icon').contains('settings').click();
      [IqbProfile.DEu, IqbProfile.MAu].forEach(profile => {
        cy.get('[data-cy="shared-profiles-select-profile"]')
          .filter(`:contains(${profile})`)
          .find('input')
          .should('be.checked');
      });
      cy.findAdminGroupSettings(renamed).click();
      clickIndexTabWsgAdmin('settings');
      cy.get('studio-lite-states .state .text-form-field input').should($inputs => {
        expect([...$inputs].map(input => (input as HTMLInputElement).value)).to.include('Geprüft');
      });
      deleteGroup(renamed);
    });

    // A profile checked before the stored ones arrived was unchecked again by them and not saved
    // (#2121). The stored ones are held back until the check, so that without the fix it comes
    // first. With the fix there is nothing to check until they are in: the dialog shows its own
    // spinner instead, and that lets them through.
    it('keeps a profile checked while the stored ones load (#2121)', () => {
      const group = 'Profil vor Antwort';
      const deutsch = 'https://w3id.org/iqb/p12/unit/';
      const mathematik = 'https://w3id.org/iqb/p11/unit/';
      // The dialog may show its spinner before the response has reached the intercept.
      let released = false;
      let letThrough: () => void = () => undefined;
      const release = () => {
        released = true;
        letThrough();
      };
      cy.window().then(win => {
        const token = win.localStorage.getItem('id_token') || '';
        cy.createGroupAPI({ id: '', name: group }, token, { profiles: [{ id: deutsch, label: IqbProfile.DEu }] })
          .then(created => {
            expect(created.status).to.equal(201);
            const groupId = String(created.body);
            cy.visit('/');
            cy.findAdminSettings().click();
            clickIndexTabAdmin('workspace-groups');
            cy.contains('mat-row', group).click();
            cy.intercept('GET', new RegExp(`/api/workspace-groups/${groupId}$`), req => {
              req.on('response', () => (released ? undefined : new Promise<void>(resolve => {
                letThrough = resolve;
              })));
            }).as('storedProfiles');
            cy.get('mat-icon').contains('settings').click();
            cy.get('mat-dialog-content.profiles', { timeout: 30000 })
              .should($content => {
                expect($content.children('.spinner').length +
                  $content.find('[data-cy="shared-profiles-select-profile"]').length).to.be.greaterThan(0);
              })
              .then($content => {
                if ($content.children('.spinner').length) release();
              });
            cy.get('[data-cy="shared-profiles-select-profile"]', { timeout: 30000 })
              .filter(`:contains(${IqbProfile.MAu})`, { timeout: 30000 })
              .click()
              .then(() => release());
            // Without the intercept on the dialog's request there is no race, and the test would pass anyway.
            cy.wait('@storedProfiles');
            cy.intercept('PATCH', `/api/workspace-groups/${groupId}`).as('saveProfiles');
            cy.get('[data-cy="admin-edit-workspace-group-settings-save-button"]').click();
            waitForSuccess('@saveProfiles');
            cy.getGroupPropertiesAPI(groupId, token)
              .its('body.settings.profiles')
              .then((profiles: { id: string }[]) => {
                expect(profiles.map(profile => profile.id)).to.include.members([deutsch, mathematik]);
              });
          });
      });
    });

    it('assigns a user as group admin', () => {
      createNewUser(editTarget);
      createGroup('Admin Rights Group');
      makeAdminOfGroup('Admin Rights Group', [editTarget.username]);
      deleteGroup('Admin Rights Group');
      deleteUser(editTarget.username);
    });
  });

  // ─── Group admins: no check lost while they load ──────────────────────────────

  // A check set before the admins of a group, or the groups of a user, arrived was reset by them
  // (#2056). The answer is held back, so that the lock can be seen while it lasts.
  describe('Group admins while they load', () => {
    const group = 'Gruppe mit später Antwort';
    const holdBack = (url: string, alias: string): void => {
      cy.intercept('GET', url, req => {
        req.on('response', res => { res.setDelay(1500); });
      }).as(alias);
    };

    before(() => {
      cy.window().then(win => {
        cy.createGroupAPI({ id: '', name: group }, win.localStorage.getItem('id_token') || '')
          .its('status').should('equal', 201);
      });
    });

    it('locks the checks while the admins of the selected group load (#2056)', () => {
      cy.visit('/');
      cy.findAdminSettings().click();
      clickIndexTabAdmin('workspace-groups');
      holdBack('/api/workspace-groups/*/admins', 'groupAdmins');
      cy.contains('mat-row', group).click();
      cy.contains('mat-checkbox', `(${Cypress.expose('username')})`)
        .find('input[type="checkbox"]')
        .should('be.disabled');
      cy.wait('@groupAdmins');
      cy.contains('mat-checkbox', `(${Cypress.expose('username')})`)
        .find('input[type="checkbox"]')
        .should('be.enabled');
    });

    it('locks the checks while the groups of the selected user load (#2056)', () => {
      goToAdminUsers();
      holdBack('/api/users/*/administered-groups', 'userGroups');
      selectUserRow(Cypress.expose('username'));
      cy.contains('mat-checkbox', group)
        .find('input[type="checkbox"]')
        .should('be.disabled');
      cy.wait('@userGroups');
      cy.contains('mat-checkbox', group)
        .find('input[type="checkbox"]')
        .should('be.enabled');
    });
  });
});
