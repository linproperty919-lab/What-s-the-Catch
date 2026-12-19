import type { Finding } from '../types';
import { normalize, sentenceAt } from '../text';

const FEE_NAMES =
  '(service|processing|booking|convenience|facility|handling|admin(?:istrative)?|setup|set-up|activation|maintenance|resort|cleaning|delivery|order processing|early termination|cancellation|late)';

// "Service fee $12.40", "Order processing fee: $5.95", "early termination fee of $150", "$49 maintenance fee"
// The gap may cross a line break: in a price table the amount sits in the next cell.
const NAME_THEN_AMOUNT = new RegExp(`\\b${FEE_NAMES} (fee|charge)s?\\b[^$€£]{0,25}?([$€£]\\s?\\d+(?:[.,]\\d{2})?)`, 'gi');
const AMOUNT_THEN_NAME = new RegExp(`([$€£]\\s?\\d+(?:[.,]\\d{2})?)\\s+(?:\\w+\\s+)?${FEE_NAMES} (fee|charge)s?\\b`, 'gi');

const OPTIONAL_DELIVERY = /\b(?:two-hour|same-day|next-day|express|expedited|rush|priority|one-hour)\b/i;

/** Finds named extra fees with an amount. One finding per fee name, at most 4. */
export function feesRule(text: string): Finding[] {
  const found = new Map<string, Finding>();
  const add = (name: string, kind: string, amount: string, index: number, match: string) => {
    // A faster-delivery upgrade is a choice the shopper makes, not a hidden fee.
    if (/delivery/i.test(name) && OPTIONAL_DELIVERY.test(text.slice(Math.max(0, index - 30), index + match.length))) return;
    const label = `${cap(name)} ${kind.toLowerCase()}`;
    if (found.has(label.toLowerCase()) || /^[$€£]\s?0+(?:[.,]0+)?$/.test(amount)) return;
    found.set(label.toLowerCase(), {
      id: 'fee',
      source: 'rules',
      severity: /termination|cancellation/i.test(name) ? 'alert' : 'warn',
      title: `${label}: ${amount.replace(/\s/g, '')}`,
      quote: quoteFor(text, index, match, amount),
    });
  };
  for (const m of text.matchAll(NAME_THEN_AMOUNT)) add(m[1]!, m[2]!, m[3]!, m.index, m[0]);
  for (const m of text.matchAll(AMOUNT_THEN_NAME)) add(m[2]!, m[3]!, m[1]!, m.index, m[0]);
  return [...found.values()].slice(0, 4);
}

/** The sentence around the fee, or the match itself when the amount sits in another cell. */
function quoteFor(text: string, index: number, match: string, amount: string): string {
  const sentence = sentenceAt(text, index);
  return sentence.includes(amount.trim()) ? sentence : normalize(match);
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}
