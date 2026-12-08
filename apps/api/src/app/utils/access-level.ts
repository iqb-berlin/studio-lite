import { BadRequestException } from '@nestjs/common';
import { AccessLevel } from '@studio-lite/shared-code';

const LADDER: unknown[] = Object.values(AccessLevel).filter(step => typeof step === 'number');

/**
 * Whether a value from a request is a step of the access ladder: every whole number from `Guest` to `Super`,
 * including `Maintainer`, which no panel offers. The type stops nothing at runtime: `99` was stored and opened the
 * workspace with a level nobody knows, `null` was stored and the workspace refused its user (#2380).
 */
export function isAccessLevel(value: unknown): value is AccessLevel {
  return LADDER.includes(value);
}

/**
 * Refuses rights to grant of which one is no step of the ladder. Asked before anything is written: both routes
 * delete the rights they replace first.
 */
export function assertAccessLevels(access: { accessLevel: unknown }[]): void {
  if (!access.every(entry => isAccessLevel(entry.accessLevel))) {
    throw new BadRequestException('An access level is a whole number from 0 to 4.');
  }
}
