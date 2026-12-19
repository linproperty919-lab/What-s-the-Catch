import type { Finding } from '../types';
import { sentenceAt } from '../text';

const MONEY = String.raw`\$\s?(\d+(?:\.\d{2})?)`;
const UNIT = String.raw`(?:\s*(?:\/|per |a )\s*(?:mo|month|wk|week|yr|year)\b)?`;
const COUNT = '(?:first|\\d+|one|two|three|four|six|twelve)';
const PERIOD = '(?:months?|years?|weeks?|box(?:es)?|orders?|deliver(?:y|ies))';

/**
 * "$3.49/mo for 3 months … $12.99/mo after", "$4 every 4 weeks for your first year, then $30".
 * Only the low price and its period are consumed; the later price is read by a lookahead so
 * overlapping offers on one page are all seen.
 */
const LOW_THEN_HIGH = new RegExp(
  String.raw`${MONEY}${UNIT}(?:[^$\n]{0,40}?)\bfor (?:just |only )?(?:your |the )?${COUNT}\s?(?:\w+ )?${PERIOD}\b` +
    String.raw`(?=([^$]{0,120}?)${MONEY}([^$]{0,40}))`,
  'gi',
);

/** "$99.99 $69.99/first year", "$59.94 $29.97 for your first box": a struck-through regular price. */
const STRUCK_PAIR = new RegExp(
  String.raw`${MONEY}\s+${MONEY}\s*(?:\/\s*|for (?:your |the )?)first ${PERIOD}`,
  'gi',
);

const LATER = /\b(then|after|thereafter|regular|standard|renews?)\b/i;

/** Flags a low introductory price that later rises. Free intros ($0) are left to the trial rule. */
export function introPriceRule(text: string): Finding[] {
  for (const m of text.matchAll(LOW_THEN_HIGH)) {
    const low = Number(m[1]);
    const high = Number(m[3]);
    if (!(low > 0) || !(high > low)) continue;
    // The word that ties the prices together sits between them ("…, then $30") or right
    // after the later one ("$12.99/mo after"), not in a following clause.
    const tail = (m[4] ?? '').split(/[.\n]| for /)[0];
    if (!LATER.test(`${m[2]} ${tail}`)) continue;
    return [finding(text, m.index, `$${m[1]}`, `$${m[3]}`)];
  }
  for (const m of text.matchAll(STRUCK_PAIR)) {
    const regular = Number(m[1]);
    const low = Number(m[2]);
    if (low > 0 && regular > low) return [finding(text, m.index, `$${m[2]}`, `$${m[1]}`)];
  }
  return [];
}

function finding(text: string, index: number, low: string, high: string): Finding {
  return {
    id: 'intro-price',
    source: 'rules',
    severity: 'warn',
    title: `Intro price ${low}, then ${high}`,
    quote: sentenceAt(text, index),
  };
}
