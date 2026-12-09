import { createMock } from '@golevelup/ts-jest';
import { UnitLockHolderPipe } from './unit-lock-holder.pipe';
import { I18nService } from '../services/i18n.service';

describe('UnitLockHolderPipe', () => {
  it('should name the holder and the time the lock was taken in the date format of the studio', () => {
    const i18nService = createMock<I18nService>({ dateTimeFormat: 'dd.MM.yyyy HH:mm', timeZone: undefined });
    const pipe = new UnitLockHolderPipe('en-US', i18nService);

    expect(pipe.transform({
      unitId: 7, userId: 2, userName: 'kim', acquiredAt: new Date(2026, 11, 7, 12, 5), ownSession: false
    })).toEqual({ name: 'kim', since: '07.12.2026 12:05' });
  });
});
