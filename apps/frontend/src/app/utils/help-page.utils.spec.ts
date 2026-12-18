import { DefaultUrlSerializer, Router } from '@angular/router';
import { createMock } from '@golevelup/ts-jest';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  addressAfterLogout, HelpAsker, helpPageFor, onHelpTab
} from './help-page.utils';

describe('helpPageFor', () => {
  const START = 'index.html';
  const withAccount: HelpAsker = { userId: 7, reviewCount: 0, workspaceAccessLevel: AccessLevel.Guest };
  const loggedOut: HelpAsker = { userId: 0, reviewCount: 0, workspaceAccessLevel: AccessLevel.Guest };
  const byReviewLink: HelpAsker = { userId: 0, reviewCount: 1, workspaceAccessLevel: AccessLevel.Guest };
  const inWorkspace = (level: AccessLevel): HelpAsker => ({ ...withAccount, workspaceAccessLevel: level });

  it.each<[string, string, HelpAsker, string]>([
    ['the start page before the login', 'home', loggedOut, 'account.html#login'],
    ['the start page with an account', 'home', withAccount, 'start-page.html'],
    ['the start page with an account that may open reviews', 'home', { ...withAccount, reviewCount: 2 },
      'start-page.html'],
    ['the start page by the link of a review', 'home', byReviewLink, 'start-page.html#reviews'],
    ['imprint and privacy', 'about', withAccount, 'overview.html'],
    ['a review by its link', 'review', byReviewLink, 'review.html'],
    ['a review with an account', 'review', withAccount, 'review.html'],
    ['a workspace to a developer', 'a', inWorkspace(AccessLevel.Developer), 'workspace.html'],
    ['a workspace to an admin', 'a', inWorkspace(AccessLevel.Super), 'workspace.html'],
    ['a workspace to a commenter', 'a', inWorkspace(AccessLevel.Commenter), 'workspace.html#commenting'],
    ['a workspace whose rights are not loaded yet', 'a', inWorkspace(AccessLevel.Guest), 'workspace.html'],
    ['a page without a chapter of its own', 'print', withAccount, START]
  ])('should open for %s', (_, place, asker, page) => {
    expect(helpPageFor(place, '', asker, START)).toBe(page);
  });

  it.each<[string, string, string]>([
    ['users', 'wsg-admin', 'group-admin.html'],
    ['workspaces', 'wsg-admin', 'group-workspaces.html'],
    ['units', 'wsg-admin', 'group-units.html'],
    ['unit-items', 'wsg-admin', 'group-units.html#items'],
    ['settings', 'wsg-admin', 'group-settings.html'],
    ['an address it does not know', 'wsg-admin', 'group-admin.html'],
    ['users', 'admin', 'admin-users.html'],
    ['workspace-groups', 'admin', 'admin-groups.html'],
    ['workspaces', 'admin', 'admin-groups.html#workspaces'],
    ['units', 'admin', 'admin-groups.html#units'],
    ['unit-items', 'admin', 'admin-groups.html#items'],
    ['v-modules', 'admin', 'admin-modules.html'],
    ['widgets', 'admin', 'admin-modules.html#widgets'],
    ['packages', 'admin', 'admin-modules.html#packages'],
    ['settings', 'admin', 'admin-settings.html'],
    ['an address it does not know', 'admin', 'admin-users.html']
  ])('should open for the tab %s of the administration %s its chapter, with its section', (tab, place, page) => {
    expect(helpPageFor(place, tab, withAccount, START)).toBe(page);
  });

  it('should open for a unit the chapter on the tab shown, with its section', () => {
    expect(helpPageFor('a', 'preview', inWorkspace(AccessLevel.Developer), START)).toBe('modules.html#preview');
  });

  it('should open for a unit the chapter on its tab to a commenter as well', () => {
    expect(helpPageFor('a', 'comments', inWorkspace(AccessLevel.Commenter), START)).toBe('comments.html');
  });

  it('should open the chapter on the workspace for its address without a unit, whatever its number', () => {
    expect(helpPageFor('a', '5', inWorkspace(AccessLevel.Developer), START)).toBe('workspace.html');
  });
});

// the help in a tab of its own shows nothing of an account and keeps the page read when the login ends (#2588)
describe('addressAfterLogout', () => {
  const router = createMock<Router>({ parseUrl: (url: string) => new DefaultUrlSerializer().parse(url) });

  it.each([
    ['/help?page=unit-lock.html', '/#/help?page=unit-lock.html'],
    ['/help', '/#/help'],
    ['/home', '/#/home'],
    ['/a/5/12/help', '/#/home'],
    ['/about?help', '/#/home']
  ])('should load %s anew at %s', (url, address) => {
    expect(onHelpTab(url, router)).toBe(address !== '/#/home');
    expect(addressAfterLogout(url, router, '/#/home')).toBe(address);
  });
});
