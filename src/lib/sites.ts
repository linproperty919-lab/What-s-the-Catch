/**
 * Site access, one site at a time. The extension asks for no host access at install.
 * Users opt in per site ("Always check this site"), or turn on every site in settings.
 */

/** Match pattern for "every site". Only requested from the settings switch, never at setup. */
export const ALL_SITES = ['<all_urls>'];

const ALL_PATTERNS = new Set(['<all_urls>', '*://*/*', 'https://*/*']);

/** The match pattern that covers one site, e.g. https://www.netflix.com/signup → https://www.netflix.com/*. */
export function sitePattern(url: string | undefined): string | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  return `${u.protocol}//${u.hostname}/*`;
}

/** Host name to show users ("netflix.com"), without a leading www. */
export function displayHost(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function coversAllSites(origins: readonly string[]): boolean {
  return origins.some((o) => ALL_PATTERNS.has(o));
}

/**
 * Where the auto-scan content script should run, given the origins the user granted.
 * Returns [] when nothing is granted, so auto-scan is off.
 */
export function autoScanMatches(origins: readonly string[]): string[] {
  if (coversAllSites(origins)) return [...ALL_SITES];
  return [...new Set(origins.filter((o) => /^https?:\/\/[^/*]+\/\*$/.test(o)))].sort();
}
