import { aiAvailability, analyze } from '@/lib/ai';
import { drawLitIcon, HINT_CSS, HINT_URL_REGEX } from '@/lib/hint';
import { AUTO_SCAN_ID, type AiReadReply, type Message } from '@/lib/messages';
import { autoScanMatches } from '@/lib/sites';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') void browser.tabs.create({ url: browser.runtime.getURL('/onboarding.html') });
    void syncAutoScan();
    void installIconHint();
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

/**
 * Auto-scan runs only on the sites the user opted into (or every site, if they turned that
 * on in settings). Re-registers whenever the granted origins change.
 */
async function syncAutoScan(): Promise<void> {
  const { origins = [] } = await browser.permissions.getAll();
  const matches = autoScanMatches(origins);
  const registered = await browser.scripting.getRegisteredContentScripts({ ids: [AUTO_SCAN_ID] });
  if (registered.length > 0) await browser.scripting.unregisterContentScripts({ ids: [AUTO_SCAN_ID] });
  if (matches.length === 0) return;
  await browser.scripting.registerContentScripts([
    {
      id: AUTO_SCAN_ID,
      js: ['/content-scripts/content.js'],
      matches,
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);
}

/** Light up the toolbar icon on likely checkout pages. Needs no site access. */
async function installIconHint(): Promise<void> {
  const dc = browser.declarativeContent;
  if (!dc) return;
  await new Promise<void>((done) => dc.onPageChanged.removeRules(undefined, () => done()));
  const conditions = [
    new dc.PageStateMatcher({ pageUrl: { urlMatches: HINT_URL_REGEX } }),
    new dc.PageStateMatcher({ css: HINT_CSS }),
  ];
  let actions: unknown[];
  try {
    actions = [new dc.SetIcon({ imageData: { 16: drawLitIcon(16), 32: drawLitIcon(32) } })];
  } catch {
    actions = [new dc.ShowAction()];
  }
  dc.onPageChanged.addRules([{ id: 'checkout-hint', conditions, actions: actions as never }]);
}
