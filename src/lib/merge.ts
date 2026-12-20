import type { Finding } from './types';
import { normalize } from './text';

const SEVERITY_ORDER = { alert: 0, warn: 1, info: 2 } as const;

/** Findings that should appear at most once per page. */
const SINGLE = new Set(['trial-length', 'intro-price', 'auto-renewal', 'cancel-method']);

/** Where the rule is more exact: trial length (numbers) and intro price (names both prices). */
const RULE_FIRST = new Set(['trial-length', 'intro-price']);

/** Red-flag titles that only repeat a single finding we already show. */
const REPEATS: [RegExp, string][] = [
  [/renew/i, 'auto-renewal'],
  [/cancel/i, 'cancel-method'],
  [/(intro|price increase|after the first)/i, 'intro-price'],
  [/trial/i, 'trial-length'],
];

/**
 * Combine rule and AI findings into one short list for the card.
 * - Trial length and intro price: the rule wins (regexes read numbers more reliably, and the
 *   intro rule names both prices).
 * - Other single findings: the AI wins when present (it adds the price), else the rule.
 * - Fees: one per amount. Red flags: dropped if they repeat a single finding or a quote.
 * - Sorted alert first, capped at `max`.
 */
export function mergeFindings(rules: Finding[], ai: Finding[], max = 6): Finding[] {
  const out: Finding[] = [];
  const byId = (list: Finding[], id: string) => list.find((f) => f.id === id);

  for (const id of SINGLE) {
    const r = byId(rules, id);
    const a = byId(ai, id);
    const pick = RULE_FIRST.has(id) ? (r ?? a) : (a ?? r);
    if (pick) out.push(pick);
  }

  const seenQuotes = new Set(out.map((f) => key(f.quote)));
  const seenAmounts = new Set<string>();
  const others = [...rules, ...ai].filter((f) => !SINGLE.has(f.id));
  for (const f of others) {
    if (seenQuotes.has(key(f.quote))) continue;
    if (f.id === 'fee') {
      const amount = f.title.match(/\d+(?:\.\d+)?/)?.[0] ?? f.title;
      if (seenAmounts.has(amount)) continue;
      seenAmounts.add(amount);
    }
    if (f.id === 'red-flag' && REPEATS.some(([re, id]) => re.test(f.title) && out.some((o) => o.id === id))) continue;
    out.push(f);
    seenQuotes.add(key(f.quote));
  }

  return out
    .map((f, i) => ({ f, i }))
    .sort((a, b) => SEVERITY_ORDER[a.f.severity] - SEVERITY_ORDER[b.f.severity] || a.i - b.i)
    .slice(0, max)
    .map(({ f }) => f);
}

function key(quote: string): string {
  return normalize(quote).toLowerCase().replace(/[.!?]+$/, '');
}
