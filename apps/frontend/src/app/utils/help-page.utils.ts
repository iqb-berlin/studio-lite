import { AccessLevel } from '@studio-lite/shared-code';
import {
  HELP_PAGE_BY_ADMIN_TAB, HELP_PAGE_BY_GROUP_ADMIN_TAB, HELP_PAGE_BY_PLACE, HELP_PAGE_BY_TAB, HELP_PAGE_BY_WORKSPACE_TAB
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
 * last part on the primary outlet, as `shownTab` reads it: `editor` for a unit open on its editor. Within a workspace
 * the whole address there counts, as `addressInWorkspace` reads it: `reports/metadata` is a report, not the metadata
 * of a unit.
 *
 * The page decides the chapter, and the role the section, where the same page is not the same for every role: to
 * whoever may only comment in a workspace, its chapter opens at reading and commenting. A unit open on a tab opens the
 * chapter on that tab, for every role, whatever tab is pinned beside it, and so does a tab of the workspace. In the
 * two administrations the tab decides the chapter; an address they do not know shows their tab *Nutzer:innen*, and
 * opens its chapter. Pages without a chapter of their own open the help's start page.
 */
export function helpPageFor(
  place: string, tab: string, asker: HelpAsker, startPage: string, inWorkspace = ''
): string {
  switch (place) {
    case 'home':
      if (asker.userId) return HELP_PAGE_BY_PLACE.home;
      return asker.reviewCount ? HELP_PAGE_BY_PLACE.homeByReviewLink : HELP_PAGE_BY_PLACE.loggedOut;
    case 'about':
      return HELP_PAGE_BY_PLACE.about;
    case 'review':
      return HELP_PAGE_BY_PLACE.review;
    case 'a': {
      const onTab = HELP_PAGE_BY_WORKSPACE_TAB.get(inWorkspace) ?? HELP_PAGE_BY_TAB.get(tab);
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
