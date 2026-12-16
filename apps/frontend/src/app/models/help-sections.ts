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

/** Every page of the help the studio opens, with its section. */
export const HELP_PAGES_OPENED: readonly string[] = [...new Set(Object.values(UNIT_LOCK_NOTICE_HELP))];
