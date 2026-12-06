import User from '../entities/user.entity';
import { userDisplayName } from './user-display-name';

describe('userDisplayName', () => {
  it('should format name', () => {
    const user = { firstName: 'John', lastName: 'Doe', name: 'user' } as User;
    expect(userDisplayName(user)).toBe('Doe, John');
  });
});
