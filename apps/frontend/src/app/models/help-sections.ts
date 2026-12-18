/** The texts of the band below the header about the edit lock, as keys of the translations. */
export type UnitLockNoticeText =
  'unit-lock.read-only-open' | 'unit-lock.held-open' | 'unit-lock.other-tab-open' |
  'unit-lock.lost-notice' | 'unit-lock.lost-notice-held' |
  'unit-lock.held-change' | 'unit-lock.read-only-change' | 'unit-lock.read-only-change-left' |
  'unit-lock.other-tab-change' | 'unit-lock.no-access-level-change';

/**
 * The section of the help chapter on the edit lock that tells more about what the band says, by the band's text
 * (#2525): a new text of the band does not compile without one. The ids are the same in every language of the help;
 * help-files.spec.ts checks that each one exists.
 */
export const UNIT_LOCK_NOTICE_HELP: Readonly<Record<UnitLockNoticeText, string>> = {
  'unit-lock.read-only-open': 'unit-lock.html#read-only',
  'unit-lock.held-open': 'unit-lock.html#held',
  'unit-lock.other-tab-open': 'unit-lock.html#one-browser',
  'unit-lock.lost-notice': 'unit-lock.html#revoke',
  'unit-lock.lost-notice-held': 'unit-lock.html#taken',
  'unit-lock.held-change': 'unit-lock.html#not-saved',
  'unit-lock.read-only-change': 'unit-lock.html#not-saved',
  'unit-lock.read-only-change-left': 'unit-lock.html#not-saved',
  'unit-lock.other-tab-change': 'unit-lock.html#not-saved',
  'unit-lock.no-access-level-change': 'unit-lock.html#not-saved'
};

/**
 * The chapter, and its section, that the help button opens on a page of the studio (#2524). Which one applies,
 * `helpPageFor` tells; a page without one of its own opens the help's start page.
 */
export const HELP_PAGE_BY_PLACE = {
  /** the start page, before the login */
  loggedOut: 'account.html#login',
  /** the start page, logged in with an account */
  home: 'start-page.html',
  /** the start page, logged in by the link of a review */
  homeByReviewLink: 'start-page.html#reviews',
  /** imprint and privacy */
  about: 'overview.html',
  /** a workspace without a unit open */
  workspace: 'workspace.html',
  /** the same, to whoever may only read and comment there */
  workspaceToComment: 'workspace.html#commenting',
  /** a review, where the window shows this chapter alone */
  review: 'review.html',
  /** the workspace group administration on its tab *Nutzer:innen*, which also an address it does not know shows */
  groupAdmin: 'group-admin.html',
  /** the administration on its tab *Nutzer:innen*, likewise */
  admin: 'admin-users.html'
} as const;

/** The chapter, and its section, that the help button opens on a tab of a unit, by the tab's part of the address. */
export const HELP_PAGE_BY_TAB: ReadonlyMap<string, string> = new Map([
  ['properties', 'unit-properties.html'],
  ['metadata', 'metadata.html'],
  ['editor', 'modules.html#editor'],
  ['preview', 'modules.html#preview'],
  ['schemer', 'modules.html#coding'],
  ['comments', 'comments.html'],
  ['notes', 'rich-notes.html']
]);

/**
 * The same on a tab of the workspace itself, by its address within the workspace; its other tabs open the chapter on
 * the workspace.
 */
export const HELP_PAGE_BY_WORKSPACE_TAB: ReadonlyMap<string, string> = new Map([
  ['reports/metadata', 'reports.html'],
  ['reports/coding', 'reports.html#coding'],
  ['reports/codebook', 'reports.html#codebook'],
  ['reviews', 'reviews.html'],
  ['groups', 'unit-groups.html'],
  ['settings', 'workspace-settings.html']
]);

/**
 * The chapter, and its section, that the help button opens on the other tabs of the workspace group administration, by
 * the tab's part of the address.
 */
export const HELP_PAGE_BY_GROUP_ADMIN_TAB: ReadonlyMap<string, string> = new Map([
  ['workspaces', 'group-workspaces.html'],
  ['units', 'group-units.html'],
  ['unit-items', 'group-units.html#items'],
  ['settings', 'group-settings.html']
]);

/** The same for the other tabs of the administration. */
export const HELP_PAGE_BY_ADMIN_TAB: ReadonlyMap<string, string> = new Map([
  ['workspace-groups', 'admin-groups.html'],
  ['workspaces', 'admin-groups.html#workspaces'],
  ['units', 'admin-groups.html#units'],
  ['unit-items', 'admin-groups.html#items'],
  ['v-modules', 'admin-modules.html'],
  ['widgets', 'admin-modules.html#widgets'],
  ['packages', 'admin-modules.html#packages'],
  ['settings', 'admin-settings.html']
]);

/** The chapter that *Mehr dazu* on the card *Technische Validierung* opens. */
export const UNIT_CHECK_HELP = 'unit-check.html';

/** Every page of the help the studio opens, with its section. */
export const HELP_PAGES_OPENED: readonly string[] = [
  ...new Set([
    ...Object.values(UNIT_LOCK_NOTICE_HELP),
    ...Object.values(HELP_PAGE_BY_PLACE),
    ...Array.from(HELP_PAGE_BY_TAB.values()),
    ...Array.from(HELP_PAGE_BY_WORKSPACE_TAB.values()),
    ...Array.from(HELP_PAGE_BY_GROUP_ADMIN_TAB.values()),
    ...Array.from(HELP_PAGE_BY_ADMIN_TAB.values()),
    UNIT_CHECK_HELP
  ])
];
