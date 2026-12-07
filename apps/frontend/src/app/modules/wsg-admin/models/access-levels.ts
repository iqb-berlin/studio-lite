import { AccessLevel } from '@studio-lite/shared-code';

/**
 * The access levels a workspace membership can be given, in the order both access-rights panels
 * and the roles table render them. They are three steps of the five on the ladder: the ladder
 * leaves `Maintainer` free on purpose, so nothing is offered for it. Each level's label is the
 * i18n key `access-rights.access-level-<n>`.
 */
export const ACCESS_LEVELS = [AccessLevel.Commenter, AccessLevel.Developer, AccessLevel.Super] as const;

export type OfferedAccessLevel = typeof ACCESS_LEVELS[number];

/** The icon each offered level stands under in the panels' header and in the roles table. */
export const ACCESS_LEVEL_ICONS: Record<OfferedAccessLevel, string> = {
  [AccessLevel.Commenter]: 'forum',
  [AccessLevel.Developer]: 'edit',
  [AccessLevel.Super]: 'supervisor_account'
};
