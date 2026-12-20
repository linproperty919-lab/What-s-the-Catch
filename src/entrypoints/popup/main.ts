import { aiAvailability } from '@/lib/ai';
import { ALL_SITES, coversAllSites, displayHost, sitePattern } from '@/lib/sites';
import { isSiteMuted, unmuteSite } from '@/lib/storage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

async function activeTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// "Scan this page" works without site access: opening the popup grants activeTab for this tab.
$('scan').addEventListener('click', async () => {
  const tab = await activeTab();
  if (!tab?.id) return;
  try {
    await browser.scripting.executeScript({ target: { tabId: tab.id }, func: () => { globalThis.__wtcForce = true; } });
    await browser.scripting.executeScript({ target: { tabId: tab.id }, files: ['/content-scripts/content.js'] });
    window.close();
  } catch {
    $('scan').textContent = "Can't scan this page";
  }
});

/** One button for this site: always check it, stop checking it, or unmute it. */
async function showSite() {
  const tab = await activeTab();
  const pattern = sitePattern(tab?.url);
  const host = displayHost(tab?.url);
  const row = $('site-row');
  const btn = $<HTMLButtonElement>('site-btn');
  if (!pattern || !host) {
    row.hidden = true;
    return;
  }
  row.hidden = false;
  btn.hidden = false;
  const { origins = [] } = await browser.permissions.getAll();
  const all = coversAllSites(origins);
  const always = all || origins.includes(pattern);
  const muted = await isSiteMuted(new URL(tab!.url!).hostname);

  if (muted) {
    $('site').textContent = `Muted on ${host}`;
    btn.textContent = 'Check again';
    btn.onclick = async () => {
      await unmuteSite(new URL(tab!.url!).hostname);
      await showSite();
    };
  } else if (all) {
    $('site').textContent = 'Checking every site automatically';
    btn.hidden = true;
  } else if (always) {
    $('site').textContent = `Checking ${host} automatically`;
    btn.textContent = 'Stop';
    btn.onclick = async () => {
      await browser.permissions.remove({ origins: [pattern] }).catch(() => false);
      await showSite();
    };
  } else {
    $('site').textContent = `Check ${host} on every visit?`;
    btn.textContent = 'Always check';
    // Must run inside the click: Chrome only shows the permission prompt for a user gesture.
    // The prompt names just this one site.
    btn.onclick = async () => {
      await browser.permissions.request({ origins: [pattern] }).catch(() => false);
      await showSite();
    };
  }
}

async function showAllSites() {
  const box = $<HTMLInputElement>('all-sites');
  box.checked = await browser.permissions.contains({ origins: ALL_SITES });
}

$<HTMLInputElement>('all-sites').addEventListener('change', async (e) => {
  const box = e.target as HTMLInputElement;
  if (box.checked) await browser.permissions.request({ origins: ALL_SITES }).catch(() => false);
  else await browser.permissions.remove({ origins: ALL_SITES }).catch(() => false);
  await showAllSites();
  await showSite();
});

// lab.html exists only in dev builds, so it is missing from WXT's typed path list in store builds.
const url = browser.runtime.getURL as (path: string) => string;
const open = (path: '/lab.html' | '/onboarding.html') => () => void browser.tabs.create({ url: url(path) });
$('lab').addEventListener('click', open('/lab.html'));
// The fixture lab is a developer tool: only dev builds include it.
if (import.meta.env.DEV) $('lab-wrap').hidden = false;
$('setup').addEventListener('click', open('/onboarding.html'));

void aiAvailability().then((a) => ($('ai').textContent = a));
void showSite();
void showAllSites();
