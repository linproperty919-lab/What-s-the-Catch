import { CARD_FIELD_SELECTOR, URL_WORD_SOURCE } from './detect';
import { AMBER, EYE, HOOK_PATH } from './icon-path';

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

/** Draw the "lit" toolbar icon: the amber hook mark (same drawing as public/icon/*.png). */
export function drawLitIcon(size: number): ImageData {
  const c = new OffscreenCanvas(size, size);
  const g = c.getContext('2d')!;
  g.scale(size / 128, size / 128);
  g.fillStyle = AMBER;
  g.strokeStyle = AMBER;
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(8, 8, 112, 112, 26);
  g.fill();
  g.stroke();
  g.strokeStyle = '#FFFFFF';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 13;
  g.stroke(new Path2D(HOOK_PATH));
  g.lineWidth = 7;
  g.beginPath();
  g.arc(EYE.x, EYE.y, EYE.r, 0, Math.PI * 2);
  g.stroke();
  return g.getImageData(0, 0, size, size);
}
