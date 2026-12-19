import { CARD_FIELD_SELECTOR, URL_WORD_SOURCE } from './detect';

/**
 * Toolbar-icon hint. Chrome's declarativeContent matches page URLs and CSS for us, so the
 * icon can light up on likely checkout pages without the extension reading any page and
 * without any permission warning.
 */

/** RE2 pattern (declarativeContent syntax) for checkout-ish words in the path or query. */
export const HINT_URL_REGEX = `(?i)^https?://[^/]+/.*(${URL_WORD_SOURCE})`;

/** CSS that marks a payment form. Chrome checks it exists; we never see the page. */
export const HINT_CSS = [CARD_FIELD_SELECTOR];

/** Same test in JavaScript, for unit tests (JS has no inline (?i) flag). */
export function hintMatchesUrl(url: string): boolean {
  return new RegExp(HINT_URL_REGEX.replace('(?i)', ''), 'i').test(url);
}

/** Draw the "lit" toolbar icon: an amber disc with an exclamation mark. */
export function drawLitIcon(size: number): ImageData {
  const c = new OffscreenCanvas(size, size);
  const g = c.getContext('2d')!;
  g.fillStyle = '#B45309';
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#FFFFFF';
  const w = Math.max(2, Math.round(size / 7));
  g.fillRect((size - w) / 2, size * 0.2, w, size * 0.4);
  g.fillRect((size - w) / 2, size * 0.68, w, w);
  return g.getImageData(0, 0, size, size);
}
