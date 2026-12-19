import { aiAvailability } from '@/lib/ai';
import { AUTO_SCAN_ORIGINS } from '@/lib/messages';
import { isSiteMuted, unmuteSite } from '@/lib/storage';

const $ = (id: string) => document.getElementById(id)!;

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

async function showAuto() {
  const on = await browser.permissions.contains({ origins: AUTO_SCAN_ORIGINS });
  const el = $('auto');
  el.replaceChildren();
  if (on) {
    el.textContent = 'On';
    return;
  }
  const btn = document.createElement('button');
  btn.className = 'secondary';
  btn.textContent = 'Turn on';
  btn.addEventListener('click', async () => {
    await browser.permissions.request({ origins: AUTO_SCAN_ORIGINS }).catch(() => false);
    await showAuto();
  });
  el.append(btn);
}

async function showSite() {
  const tab = await activeTab();
  const host = tab?.url ? new URL(tab.url).hostname : '';
  if (!host || !(await isSiteMuted(host))) return;
  $('site-row').hidden = false;
  $('site').textContent = `Muted on ${host}`;
  const btn = $('unmute');
  btn.hidden = false;
  btn.addEventListener('click', async () => {
    await unmuteSite(host);
    $('site').textContent = `Will check ${host} again`;
    btn.hidden = true;
  });
}

const open = (path: '/lab.html' | '/onboarding.html') => () => void browser.tabs.create({ url: browser.runtime.getURL(path) });
$('lab').addEventListener('click', open('/lab.html'));
$('setup').addEventListener('click', open('/onboarding.html'));

void aiAvailability().then((a) => ($('ai').textContent = a));
void showAuto();
void showSite();
