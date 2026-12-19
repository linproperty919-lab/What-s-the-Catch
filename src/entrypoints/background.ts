import { aiAvailability, analyze } from '@/lib/ai';
import { AUTO_SCAN_ID, AUTO_SCAN_ORIGINS, type AiReadReply, type Message } from '@/lib/messages';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') void browser.tabs.create({ url: browser.runtime.getURL('/onboarding.html') });
    void syncAutoScan();
  });
  browser.runtime.onStartup.addListener(() => void syncAutoScan());
  browser.permissions.onAdded.addListener(() => void syncAutoScan());
  browser.permissions.onRemoved.addListener(() => void syncAutoScan());

  browser.runtime.onMessage.addListener((msg: Message, sender, sendResponse) => {
    if (msg?.type === 'scan-result' && sender.tab?.id) {
      const count = msg.findings.filter((f) => f.severity !== 'info').length;
      void browser.action.setBadgeText({ tabId: sender.tab.id, text: count ? String(count) : '' });
      void browser.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: '#B45309' });
      return;
    }
    if (msg?.type === 'ai-read') {
      void readInBackground(msg.text).then(sendResponse);
      return true; // keep the channel open for the async reply
    }
  });
});

async function readInBackground(text: string): Promise<AiReadReply> {
  const availability = await aiAvailability();
  if (availability !== 'available') return { availability, terms: null };
  try {
    return { availability, terms: await analyze(text) };
  } catch (e) {
    return { availability, terms: null, error: String(e) };
  }
}

/** Auto-scan is on exactly when the user has granted site access. */
async function syncAutoScan(): Promise<void> {
  const granted = await browser.permissions.contains({ origins: AUTO_SCAN_ORIGINS });
  const registered = await browser.scripting.getRegisteredContentScripts({ ids: [AUTO_SCAN_ID] });
  if (granted && registered.length === 0) {
    await browser.scripting.registerContentScripts([
      {
        id: AUTO_SCAN_ID,
        js: ['/content-scripts/content.js'],
        matches: AUTO_SCAN_ORIGINS,
        runAt: 'document_idle',
        persistAcrossSessions: true,
      },
    ]);
  } else if (!granted && registered.length > 0) {
    await browser.scripting.unregisterContentScripts({ ids: [AUTO_SCAN_ID] });
  }
}
