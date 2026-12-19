import { aiAvailability, analyze } from '@/lib/ai';
import { mountHost, renderCard, shouldShow, unmount, type AiStatus, type CardState } from '@/lib/card';
import { looksLikeCheckout } from '@/lib/detect';
import { extractPageText } from '@/lib/extract';
import { findQuoteElement, flash } from '@/lib/highlight';
import { mergeFindings } from '@/lib/merge';
import type { AiReadReply, Message } from '@/lib/messages';
import { runDomRules, runRules } from '@/lib/rules';
import type { AiTerms } from '@/lib/schema';
import { isSiteMuted, muteSite } from '@/lib/storage';
import { findingsFromAi } from '@/lib/verify';

declare global {
  // Set by the popup's "Scan this page" just before it injects this script.
  // eslint-disable-next-line no-var
  var __wtcForce: boolean | undefined;
}

export default defineContentScript({
  // Registered at runtime by the background, and only after the user grants site access
  // in onboarding (auto-scan). The popup's "Scan this page" injects it via activeTab.
  registration: 'runtime',
  async main() {
    const manual = globalThis.__wtcForce === true;
    globalThis.__wtcForce = false;

    if (!manual) {
      if (!looksLikeCheckout(location.href, document)) return;
      if (await isSiteMuted(location.hostname)) return;
      // Give single-page checkouts a moment to render their price and terms.
      await new Promise((r) => setTimeout(r, 1500));
    }
    unmount(document);

    const { fullText, focusText } = extractPageText(document);
    const ruleFindings = [...runRules(focusText), ...runDomRules(document)];
    const state: CardState = { findings: mergeFindings(ruleFindings, []), ai: 'checking', manual };
    draw(state);

    const { status, terms } = await readWithAi(focusText);
    state.ai = status;
    if (terms) state.findings = mergeFindings(ruleFindings, findingsFromAi(terms, fullText));
    draw(state);
  },
});

function draw(state: CardState) {
  const muteAndClose = async () => {
    await muteSite(location.hostname);
    unmount(document);
  };
  if (shouldShow(state)) {
    renderCard(mountHost(document), state, {
      onShow: (f) => {
        const el = findQuoteElement(document, f.quote);
        if (el) flash(el);
      },
      onClose: () => unmount(document),
      onMuteSite: () => void muteAndClose(),
    });
  } else {
    unmount(document);
  }
  const count = state.findings.filter((f) => f.severity !== 'info').length;
  const msg: Message = { type: 'scan-result', findings: state.findings };
  void browser.runtime.sendMessage(msg).catch(() => undefined);
  console.info("[What's the Catch]", state.ai, `${count} catch(es)`, state.findings);
}

/**
 * Run Gemini Nano in this page context if Chrome exposes it here; otherwise ask the
 * background, which runs in the extension's own context.
 */
async function readWithAi(text: string): Promise<{ status: AiStatus; terms: AiTerms | null }> {
  try {
    if ((await aiAvailability()) === 'available') {
      console.info("[What's the Catch] AI context: content script");
      const terms = await analyze(text);
      return { status: terms ? 'done' : 'error', terms };
    }
    const msg: Message = { type: 'ai-read', text };
    const reply = (await browser.runtime.sendMessage(msg)) as AiReadReply | undefined;
    if (!reply || reply.availability !== 'available') return { status: 'unavailable', terms: null };
    console.info("[What's the Catch] AI context: background");
    return { status: reply.terms ? 'done' : 'error', terms: reply.terms };
  } catch (e) {
    console.warn("[What's the Catch] AI check failed", e);
    return { status: 'error', terms: null };
  }
}
