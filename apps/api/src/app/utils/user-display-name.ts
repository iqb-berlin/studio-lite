import User from '../entities/user.entity';

/**
 * How the studio names a user: "last name, first name", with the login name where no last name is given.
 * Kept out of UnitService (#2359): UsersService needs it as well, and importing UnitService for it closed an
 * import cycle through every service that UnitService uses and that uses UsersService.
 */
export function userDisplayName(user: User): string {
  const displayName = user.lastName && user.lastName.trim() ? user.lastName.trim() : user.name.trim();
  return user.firstName && user.firstName.trim() ? `${displayName}, ${user.firstName.trim()}` : displayName;
}
