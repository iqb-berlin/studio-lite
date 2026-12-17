/** The longest address of a module's help that is stored. */
export const MODULE_HELP_ADDRESS_MAX_LENGTH = 2000;

const PLACEHOLDERS = /\{(version|lang)\}/g;

/**
 * The address of a Verona module's help (#2526) for a version of the module and a language of the interface. It is
 * stored as a template in which `{version}` stands for the version and `{lang}` for the language; both are put in
 * URL-encoded.
 *
 * Only an `https:` address is one: the help is a page of someone else, shown in a sandboxed frame of the studio. An
 * address of another scheme would load over a connection anyone on the way can change (`http:`), or run script in the
 * studio's own origin (`javascript:`). `null` for a template that gives no such address.
 */
export function moduleHelpAddress(template: string, version: string, language: string): string | null {
  const trimmed = template.trim();
  if (!trimmed || trimmed.length > MODULE_HELP_ADDRESS_MAX_LENGTH) return null;
  const values: Record<string, string> = { version, lang: language };
  const address = trimmed.replace(PLACEHOLDERS, (_, name: string) => encodeURIComponent(values[name]));
  try {
    const url = new URL(address);
    return url.protocol === 'https:' && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

/** Whether a template gives the address of a module's help, whatever version and language are put in. */
export function isModuleHelpAddress(template: string): boolean {
  return moduleHelpAddress(template, '1.0.0', 'de') !== null;
}
