/**
 * Wrapper over chrome.storage. Local only in v1: nothing here ever leaves the device.
 * sync = settings (none yet), local = per-device state such as muted sites.
 */
const MUTED = 'mutedSites';

export async function isSiteMuted(host: string): Promise<boolean> {
  const { [MUTED]: list = [] } = await browser.storage.local.get(MUTED);
  return (list as string[]).includes(host);
}

export async function muteSite(host: string): Promise<void> {
  const { [MUTED]: list = [] } = await browser.storage.local.get(MUTED);
  const next = new Set(list as string[]);
  next.add(host);
  await browser.storage.local.set({ [MUTED]: [...next] });
}

export async function unmuteSite(host: string): Promise<void> {
  const { [MUTED]: list = [] } = await browser.storage.local.get(MUTED);
  await browser.storage.local.set({ [MUTED]: (list as string[]).filter((h) => h !== host) });
}
