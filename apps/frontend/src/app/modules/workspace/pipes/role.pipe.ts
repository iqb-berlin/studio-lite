import { Pipe, PipeTransform } from '@angular/core';
import { AccessLevel } from '@studio-lite/shared-code';

/**
 * The Verona role a module is started with for each step of the ladder. A record rather than a
 * list, so that a new step cannot be added without a role.
 */
const ROLES: Record<AccessLevel, string> = {
  [AccessLevel.Guest]: 'guest',
  [AccessLevel.Commenter]: 'commenter',
  [AccessLevel.Developer]: 'developer',
  [AccessLevel.Maintainer]: 'maintainer',
  [AccessLevel.Super]: 'super'
};

/**
 * The name of an access level: guest, commenter, developer, maintainer, super -- the same ladder
 * the API's guards ask about.
 */
@Pipe({
  name: 'role',
  standalone: true
})
export class RolePipe implements PipeTransform {
  // eslint-disable-next-line class-methods-use-this
  transform(accessLevel: AccessLevel): string {
    return ROLES[accessLevel];
  }
}
