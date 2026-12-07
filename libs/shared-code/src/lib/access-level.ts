/**
 * What a user may do in a workspace, as a step on a ladder: each step includes the ones below it.
 * Being assigned to a workspace at all is the read permission (`Guest`); the steps above add
 * commenting, writing, managing, and at the top deleting.
 *
 * The ladder has more steps than the studio uses: the access-rights panels offer `Commenter`,
 * `Developer` and `Super` only, and `Maintainer` is left free on purpose, so that a later role has
 * its place without moving the others (#1658). The values are what the database stores, and the
 * names are the roles a Verona editor or schemer is started with.
 */
export enum AccessLevel {
  Guest = 0,
  Commenter = 1,
  Developer = 2,
  Maintainer = 3,
  Super = 4
}
