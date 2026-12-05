import { looksLikeCheckout } from '@/lib/detect';
import { extractPageText } from '@/lib/extract';
import { runDomRules, runRules } from '@/lib/rules';
import { mergeFindings } from '@/lib/merge';
import type { ScanMessage } from './background';

export default defineContentScript({
  // Week 3: host access becomes optional and is requested during onboarding.
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  async main() {
    if (!looksLikeCheckout(location.href, document)) return;

    // Give single-page checkouts a moment to render their price and terms.
    await new Promise((r) => setTimeout(r, 1500));

    const { focusText } = extractPageText(document);
    // Week 3 adds the AI here, behind the same merge.
    const findings = mergeFindings([...runRules(focusText), ...runDomRules(document)], []);
    // Week 1: log only. The in-page card arrives in Week 3.
    console.info("[What's the Catch] findings", findings);
    const msg: ScanMessage = { type: 'scan-result', findings };
    await browser.runtime.sendMessage(msg).catch(() => undefined);
  },
});
