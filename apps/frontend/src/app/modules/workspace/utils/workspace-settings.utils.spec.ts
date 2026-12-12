import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { workspaceSettingsChanges } from './workspace-settings.utils';

describe('workspaceSettingsChanges', () => {
  const stored = {
    defaultEditor: 'editor1', defaultPlayer: 'player1', defaultSchemer: 'schemer1', hiddenRoutes: ['notes']
  } as WorkspaceSettingsDto;

  it.each<[string, Partial<WorkspaceSettingsDto>, Partial<WorkspaceSettingsDto>]>([
    ['nothing changed', {}, {}],
    ['another editor', { defaultEditor: 'editor2' }, { defaultEditor: 'editor2' }],
    ['another route hidden', { hiddenRoutes: ['notes', 'comments'] }, { hiddenRoutes: ['notes', 'comments'] }],
    ['a profile chosen', { unitMDProfile: 'profile1' }, { unitMDProfile: 'profile1' }],
    ['a missing profile removed', { unitMDProfile: null as unknown as string }, {}]
  ])('should tell %s', (_, edit, changes) => {
    expect(workspaceSettingsChanges(stored, { ...stored, ...edit })).toEqual(changes);
  });

  it('should take a route hidden and shown again for no change', () => {
    const withoutRoutes = { defaultEditor: 'editor1' } as WorkspaceSettingsDto;

    expect(workspaceSettingsChanges(withoutRoutes, { ...withoutRoutes, hiddenRoutes: [] })).toEqual({});
  });

  // null, not undefined: JSON drops an undefined key, and the server keeps the stored profile
  it('should tell a profile removed as null', () => {
    const withProfile = { ...stored, itemMDProfile: 'profile1' };

    expect(workspaceSettingsChanges(withProfile, { ...withProfile, itemMDProfile: undefined }))
      .toEqual({ itemMDProfile: null });
  });
});
