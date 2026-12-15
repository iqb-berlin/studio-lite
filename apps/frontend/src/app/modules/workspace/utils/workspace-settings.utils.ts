import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';
import { compareText } from '@studio-lite/shared-code';

type Settings = Record<string, unknown>;

// A key that is missing, undefined, null, empty or an empty list holds nothing, whichever of them the settings use.
// The hidden routes are a set: a route hidden and shown again comes back at the end of the list.
const valueOf = (settings: Settings, key: string): string => {
  const value = settings[key];
  if (value === '' || (Array.isArray(value) && !value.length)) return 'null';
  if (key === 'hiddenRoutes' && Array.isArray(value)) return JSON.stringify([...value].sort(compareText));
  return JSON.stringify(value ?? null);
};

/**
 * What settings edited change of those stored: the keys whose values differ, as edited. A route hidden and shown
 * again leaves an empty list where there was none, or the same routes in another order, and a profile removed is
 * null where it may have been missing or empty: none of them is a change.
 */
export function workspaceSettingsChanges(
  stored: WorkspaceSettingsDto,
  edited: WorkspaceSettingsDto
): Partial<WorkspaceSettingsDto> {
  const before = stored as unknown as Settings;
  const after = edited as unknown as Settings;
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  return Object.fromEntries(keys
    .filter(key => valueOf(before, key) !== valueOf(after, key))
    .map(key => [key, after[key] ?? null]));
}
