import { HOST_ID } from './card';
import { normalize } from './text';

/**
 * Find the smallest element whose text contains the quote, so "Show me" can point at it.
 * Matching uses the first 80 characters, ignoring case and whitespace.
 */
export function findQuoteElement(doc: Document, quote: string): HTMLElement | null {
  const needle = normalize(quote).toLowerCase().replace(/^[“"]|[”"]$/g, '').slice(0, 80);
  if (needle.length < 4) return null;
  let best: HTMLElement | null = null;
  let bestLen = Infinity;
  const all = doc.body?.querySelectorAll<HTMLElement>('*') ?? [];
  let seen = 0;
  for (const el of Array.from(all)) {
    if (++seen > 8000) break;
    if (el.id === HOST_ID || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/i.test(el.tagName)) continue;
    const text = el.textContent ?? '';
    if (text.length >= bestLen || text.length < needle.length) continue;
    if (normalize(text).toLowerCase().includes(needle)) {
      best = el;
      bestLen = text.length;
    }
  }
  return best;
}

/** Open any collapsed <details> around the element: that is often where the catch hides. */
export function reveal(el: HTMLElement): void {
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
}

/** Scroll to the element and flash a highlight on it for a few seconds, then restore its style. */
export function flash(el: HTMLElement, ms = 2500): void {
  reveal(el);
  el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  const { outline, outlineOffset, backgroundColor } = el.style;
  el.style.outline = '3px solid #f59e0b';
  el.style.outlineOffset = '2px';
  el.style.backgroundColor = 'rgba(245, 158, 11, 0.18)';
  setTimeout(() => {
    el.style.outline = outline;
    el.style.outlineOffset = outlineOffset;
    el.style.backgroundColor = backgroundColor;
  }, ms);
}
