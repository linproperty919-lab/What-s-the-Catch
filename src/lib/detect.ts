/** Words in a URL path that suggest a checkout or signup. Shared with the toolbar-icon hint. */
export const URL_WORD_SOURCE =
  'checkout|check-out|subscribe|subscription|signup|sign-up|register|trial|billing|payment|cart|order|plans?|pricing|upgrade|membership|premium';

const URL_WORDS = new RegExp(`(${URL_WORD_SOURCE})`, 'i');

/** Selector for card fields. Used only to notice that a payment form exists, never to read it. */
export const CARD_FIELD_SELECTOR = 'input[autocomplete^="cc-"]';

const BUTTON_WORDS =
  /(start (my |your )?(free )?(\d+[- ]day )?(free )?trial|try \d+ (days?|weeks?|months?) (for )?(free|\$0)|(proceed to )?check ?out|try (it )?free|subscribe|place (your )?order|complete (purchase|order)|pay now|buy now|join now|continue to payment|start membership)/i;

const LINK_WORDS = /(\btrial\b|check ?out|place (your )?order|complete (purchase|order)|pay now|continue to payment|for \$0\b|try (it )?free)/i;

/**
 * Cheap pre-filter: does this page look like a checkout or signup?
 * Runs on every page in auto-scan mode, so it must stay fast and read nothing sensitive.
 */
export function looksLikeCheckout(url: string, doc: Document): boolean {
  if (URL_WORDS.test(new URL(url).pathname + new URL(url).search)) return true;

  // A card field on the page is a strong signal. We only check it exists; we never read it.
  if (doc.querySelector(`${CARD_FIELD_SELECTOR}, iframe[src*="stripe"], iframe[name*="card" i]`)) {
    return true;
  }

  // Plain links count too: many sites style an <a> as their main call to action.
  const buttons = doc.querySelectorAll('button, input[type="submit"], input[type="button"], [role="button"], a[href]');
  for (const el of Array.from(buttons).slice(0, 500)) {
    const label = buttonLabel(el, doc);
    if (label.length > 80) continue;
    // Site headers link to "Subscribe" or "Join" on every page, so a plain link needs a stronger phrase.
    const plainLink = el.tagName === 'A' && !el.hasAttribute('role');
    if ((plainLink ? LINK_WORDS : BUTTON_WORDS).test(label)) return true;
  }
  return false;
}

/** Visible label of a button: its text, value, aria-label, or the element named by aria-labelledby. */
function buttonLabel(el: Element, doc: Document): string {
  const text = (el.textContent || (el as HTMLInputElement).value || el.getAttribute('aria-label') || '').trim();
  if (text) return text;
  const ids = el.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
  return ids.map((id) => doc.getElementById(id)?.textContent ?? '').join(' ').trim();
}
