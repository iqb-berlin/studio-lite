import { PRIMARY_OUTLET, Router } from '@angular/router';
import { AccessLevel } from '@studio-lite/shared-code';
import {
  HELP_PAGE_BY_ADMIN_TAB, HELP_PAGE_BY_GROUP_ADMIN_TAB, HELP_PAGE_BY_PLACE, HELP_PAGE_BY_TAB
} from '../models/help-sections';

/** Who asks for the help: logged in with an account, by the link of a review, or not at all. */
export interface HelpAsker {
  /** 0 before the login, and for a login by the link of a review */
  userId: number;
  /** the reviews the login may open */
  reviewCount: number;
  /** in the workspace open last; `Guest` while its rights are not loaded */
  workspaceAccessLevel: AccessLevel;
}

/**
 * The page of the help, with its section, that the help button opens (#2524). The place is the first part of the
 * studio's address, without the language's prefix: `home`, `about`, `a` for a workspace, and so on; the tab is its
 * last part on the primary outlet, as `shownTab` reads it: `editor` for a unit open on its editor.
 *
 * The page decides the chapter, and the role the section, where the same page is not the same for every role: to
 * whoever may only comment in a workspace, its chapter opens at reading and commenting. A unit open on a tab opens the
 * chapter on that tab, for every role, whatever tab is pinned beside it. In the two administrations the tab decides
 * the chapter; an address they do not know shows their tab *Nutzer:innen*, and opens its chapter. Pages without a
 * chapter of their own open the help's start page.
 */
export function helpPageFor(place: string, tab: string, asker: HelpAsker, startPage: string): string {
  switch (place) {
    case 'home':
      if (asker.userId) return HELP_PAGE_BY_PLACE.home;
      return asker.reviewCount ? HELP_PAGE_BY_PLACE.homeByReviewLink : HELP_PAGE_BY_PLACE.loggedOut;
    case 'about':
      return HELP_PAGE_BY_PLACE.about;
    case 'review':
      return HELP_PAGE_BY_PLACE.review;
    case 'a': {
      const onTab = HELP_PAGE_BY_TAB.get(tab);
      if (onTab) return onTab;
      // only the role that is assigned, not a level that stands for rights not loaded yet
      return asker.workspaceAccessLevel === AccessLevel.Commenter ?
        HELP_PAGE_BY_PLACE.workspaceToComment : HELP_PAGE_BY_PLACE.workspace;
    }
    case 'wsg-admin':
      return HELP_PAGE_BY_GROUP_ADMIN_TAB.get(tab) ?? HELP_PAGE_BY_PLACE.groupAdmin;
    case 'admin':
      return HELP_PAGE_BY_ADMIN_TAB.get(tab) ?? HELP_PAGE_BY_PLACE.admin;
    default:
      return startPage;
  }
}

/**
 * Whether the address, as `Location.path()` reads it from the browser, is the help in a tab of its own (#2588), in any
 * language. The browser's address, not `Router.url`: that is `/` until the first navigation has ended, and the help's
 * page is loaded only then.
 */
export function onHelpTab(address: string, router: Router): boolean {
  return router.parseUrl(address).root.children[PRIMARY_OUTLET]?.segments[0]?.path === 'help';
}

/**
 * Where a tab is loaded anew once its login has ended, as `LanguageService.reloadAt` takes it: the start page, `home`.
 * The help in a tab of its own shows nothing of an account and stays where it is (#2588).
 */
export function addressAfterLogout(address: string, router: Router, home: string): string {
  return onHelpTab(address, router) ? `/#${address}` : home;
}
