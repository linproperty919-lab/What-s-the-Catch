import type { Finding } from '../types';
import { sentenceAt } from '../text';

const MONEY = String.raw`\$\s?(\d+(?:\.\d{2})?)`;
const UNIT = String.raw`(?:\s*(?:\/|per |a )\s*(?:mo|month|wk|week|yr|year)\b)?`;
const COUNT = '(?:first|\\d+|one|two|three|four|six|twelve)';
const PERIOD = '(?:months?|years?|weeks?|box(?:es)?|orders?|deliver(?:y|ies))';

/**
 * "$3.49/mo for 3 months … $12.99/mo after", "$4 every 4 weeks for your first year, then $30".
 * Matches the low price and its period; later prices are looked for in the text that follows.
 */
const LOW_FOR_PERIOD = new RegExp(
  String.raw`${MONEY}${UNIT}(?:[^$\n]{0,40}?)\bfor (?:just |only )?(?:your |the )?${COUNT}\s?(?:\w+ )?${PERIOD}\b`,
  'gi',
);
const LATER_PRICE = new RegExp(String.raw`${MONEY}([^$]{0,40})`, 'g');

/** "$99.99 $69.99/first year", "$59.94 $29.97 for your first box": a struck-through regular price. */
const STRUCK_PAIR = new RegExp(
  String.raw`${MONEY}\s+${MONEY}\s*(?:\/\s*|for (?:your |the )?)first ${PERIOD}`,
  'gi',
);

const LATER = /\b(then|after|thereafter|regular|standard|renews?)\b/i;

/** Flags a low introductory price that later rises. Free intros ($0) are left to the trial rule. */
export function introPriceRule(text: string): Finding[] {
  for (const m of text.matchAll(LOW_FOR_PERIOD)) {
    const low = Number(m[1]);
    if (!(low > 0)) continue;
    const start = m.index + m[0].length;
    const after = text.slice(start, start + 160);
    // Check up to three later prices: a bonus or another plan can sit in between (Audible).
    let seen = 0;
    for (const p of after.matchAll(LATER_PRICE)) {
      if (++seen > 3) break;
      const high = Number(p[1]);
      if (!(high > low)) continue;
      // The word tying the prices together sits just before the later price ("…, then $30")
      // or right after it ("$12.99/mo after"), not in a following clause.
      const before = after.slice(Math.max(0, p.index - 40), p.index).split(/\.\s|\n/).pop() ?? '';
      const tail = (p[2] ?? '').split(/\.\s|\n| for /)[0];
      if (LATER.test(`${before} ${tail}`)) {
        const lowUnit = unitAt(text.slice(m.index + m[0].indexOf(m[1]!) + m[1]!.length));
        // Read the later price's unit from the full text: it can run past the window.
        const highUnit = unitAt(text.slice(start + p.index).replace(/^\$\s?[\d.]+/, ''));
        return [finding(text, m.index, `$${m[1]}${lowUnit}`, `$${p[1]}${highUnit}`)];
      }
    }
  }
  for (const m of text.matchAll(STRUCK_PAIR)) {
    const regular = Number(m[1]);
    const low = Number(m[2]);
    if (low > 0 && regular > low) return [finding(text, m.index, `$${m[2]}`, `$${m[1]}`)];
  }
  return [];
}

const UNIT_AT = /^\s*(\/\s*(?:mo|month|wk|week|yr|year)\b|(?:per|a) (?:month|week|year)\b|every (?:\w+ )?(?:weeks?|months?|years?)\b)/i;

/** The billing unit written right after a price ("/mo", " a week", " every 4 weeks"), so the
 * title compares like with like: "$1 a week, then $25 every 4 weeks". */
function unitAt(after: string): string {
  const m = UNIT_AT.exec(after);
  if (!m) return '';
  return m[1]!.startsWith('/') ? m[1]!.replace(/\s+/g, '') : ` ${m[1]}`;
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
