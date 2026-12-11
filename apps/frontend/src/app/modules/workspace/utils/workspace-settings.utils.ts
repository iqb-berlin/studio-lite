import { WorkspaceSettingsDto } from '@studio-lite-lib/api-dto';

type Settings = Record<string, unknown>;

// a key that is missing, undefined, null or an empty list holds nothing, whichever of them the settings use
const valueOf = (settings: Settings, key: string): string => {
  const value = settings[key];
  return JSON.stringify(Array.isArray(value) && !value.length ? null : value ?? null);
};

/**
 * What settings edited change of those stored: the keys whose values differ, as edited. A route hidden and shown
 * again leaves an empty list where there was none, and a profile removed is null where it may have been missing:
 * neither is a change.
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
