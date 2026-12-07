import { HttpException, HttpStatus } from '@nestjs/common';
import { UnitLockDto } from '@studio-lite-lib/api-dto';

/**
 * A change the edit lock of the unit refuses (#87): another session is editing the unit, or the session
 * that sends the change holds no lock of it. Answered with 423 Locked, so that the frontend can tell this
 * refusal from any other. Under `custom` travels the lock of the session that holds the unit, or only the
 * unit's id when no session holds it.
 */
export class UnitLockedException extends HttpException {
  constructor(lock: UnitLockDto | Pick<UnitLockDto, 'unitId'>) {
    super({
      ...lock,
      description: 'userName' in lock ?
        `Unit ${lock.unitId} is being edited in another session` :
        `Unit ${lock.unitId} is not being edited in this session`
    }, HttpStatus.LOCKED);
  }
}
