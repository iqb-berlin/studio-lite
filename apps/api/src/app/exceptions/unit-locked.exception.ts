import { HttpException, HttpStatus } from '@nestjs/common';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/**
 * Another session is editing the unit (#87). Answered with 423 Locked, so that the frontend can tell
 * this refusal from any other and name who holds the unit: the lock travels under `custom`.
 */
export class UnitLockedException extends HttpException {
  constructor(lock: UnitLockDto) {
    super({ ...lock, description: `Unit ${lock.unitId} is being edited in another session` }, HttpStatus.LOCKED);
  }
}
