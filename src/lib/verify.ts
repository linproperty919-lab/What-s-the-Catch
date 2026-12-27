import type { AiTerms } from './schema';
import type { Finding } from './types';
import { quoteExists } from './text';

/**
 * Turn the model's JSON into findings, dropping anything whose quote is not on the page.
 * This is our guard against hallucination: no quote, no finding.
 */
export function findingsFromAi(ai: AiTerms, pageText: string): Finding[] {
  const out: Finding[] = [];
  // A quote must be on the page AND contain words that back up the claim it is attached to.
  const on = (q: string) => quoteExists(q, pageText);
  const ok = (q: string, support?: RegExp) => on(q) && (!support || support.test(q));

  if (ai.trial_days > 0 && ok(ai.trial_quote, SUPPORT.trial)) {
    out.push({ id: 'trial-length', source: 'ai', severity: 'warn', title: `${ai.trial_days}-day trial`, quote: ai.trial_quote });
  }
  const intro = tidyMoney(ai.intro_price);
  if (intro && ok(ai.intro_quote, SUPPORT.price) && quoteHasAmount(ai.intro_quote, intro)) {
    out.push({ id: 'intro-price', source: 'ai', severity: 'warn', title: `Intro price ${intro}, then the regular rate`, quote: ai.intro_quote });
  }
  if (ai.renews && ok(ai.renewal_quote, SUPPORT.renewal)) {
    // Only name a price the quote states, and never one the quote ties to an intro period
    // ("Billed as $12 every 4 weeks for the first year" is the intro price, not the renewal).
    const renewal = tidyMoney(ai.renewal_price);
    const showPrice = renewal && quoteHasAmount(ai.renewal_quote, renewal) && !INTRO_WORDS.test(ai.renewal_quote) && renewal !== intro;
    const price = showPrice ? ` at ${renewal}` : '';
    out.push({ id: 'auto-renewal', source: 'ai', severity: 'warn', title: `Renews automatically${price}`, quote: ai.renewal_quote });
  }
  if (ai.cancel_method !== 'unknown' && ai.cancel_method !== 'online' && ok(ai.cancel_quote, SUPPORT.cancel)) {
    out.push({
      id: 'cancel-method',
      source: 'ai',
      severity: 'alert',
      title: `You may need to cancel ${ai.cancel_method === 'in_person' ? 'in person' : `by ${ai.cancel_method}`}`,
      quote: ai.cancel_quote,
    });
  }
  for (const fee of ai.fees.slice(0, 5)) {
    if (isFree(fee.amount)) continue;
    if (ok(fee.quote) && quoteHasAmount(fee.quote, fee.amount)) out.push({ id: 'fee', source: 'ai', severity: 'warn', title: `${fee.name}: ${fee.amount}`, quote: fee.quote });
  }
  for (const flag of ai.red_flags.slice(0, 5)) {
    if (!ok(flag.quote) || !sharesWord(flag.title, flag.quote)) continue;
    // We describe terms; we never call a site illegal, a scam or deceptive (that is a legal
    // judgment the extension can't make and a liability we won't take on).
    if (LEGAL_JUDGMENT.test(flag.title)) continue;
    // "Hard to cancel" hung on a quote that sends you to an online account page overclaims.
    if (/cancel/i.test(flag.title) && ONLINE_CANCEL.test(flag.quote)) continue;
    // A small model's red flags are leads, not verdicts: show them as warnings. Alerts are
    // kept for things the rules or the cancel method pin down (termination fees, phone-only).
    out.push({ id: 'red-flag', source: 'ai', severity: 'warn', title: flag.title, quote: flag.quote });
  }
  return out;
}

/** Words that turn a description into an accusation. Red flags with these are dropped. */
export const LEGAL_JUDGMENT =
  /\b(illegal|unlawful|law|laws|legal|violat\w*|scam\w*|fraud\w*|deceptive|deceiv\w*|mislead\w*|rip-?off|lie|lies|lying|predatory|shady|criminal|steal\w*|theft)\b/i;

const INTRO_WORDS = /\b(first (?:\w+ )?(?:month|year|weeks?)|intro(?:ductory)?|promo(?:tional)?|for (?:\d+|one|two|three|six|twelve) (?:months?|years?|weeks?))\b/i;
const ONLINE_CANCEL = /\b(online|website|visit|account|customer center|settings|log ?in|sign ?in)\b/i;

/** "$ 13.75" → "$13.75". */
export function tidyMoney(s: string): string {
  return s.trim().replace(/([$€£])\s+(?=\d)/g, '$1');
}

const SUPPORT = {
  trial: /\b(trial|free)\b/i,
  price: /\d/,
  renewal: /(renew|recurring|until you (\w+ or )?cancel|unless you cancel|billed|charged?|every (week|month|year))/i,
  cancel: /cancel/i,
};

/** The fee's number (e.g. "150" from "$150.00") must appear in its quote. */
export function quoteHasAmount(quote: string, amount: string): boolean {
  const digits = amount.match(/\d+(?:[.,]\d+)?/)?.[0];
  if (!digits) return false;
  const whole = digits.replace(/[.,]0+$/, '');
  return quote.includes(digits) || quote.includes(whole);
}

/**
 * A red flag's quote must share a meaningful word with its title (by 5-letter stem), so
 * "Early termination fee" cannot hang off an unrelated sentence about phone support.
 */
export function sharesWord(title: string, quote: string): boolean {
  const q = quote.toLowerCase();
  return title
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 4 && !STOP.has(w))
    .some((w) => q.includes(w.slice(0, 5)));
}
const STOP = new Set(['after', 'before', 'with', 'your', 'this', 'that', 'from', 'only', 'will', 'have', 'than', 'each']);

/** "Free", "$0", "$0.00" and empty amounts are not fees worth flagging. */
export function isFree(amount: string): boolean {
  const a = amount.trim().toLowerCase();
  return a === '' || a.includes('free') || /^[^\d]*0+(\.0+)?$/.test(a);
}

/** Parse the model's reply defensively; returns null if it is not the shape we asked for. */
export function parseAiTerms(raw: string): AiTerms | null {
  try {
    const v = JSON.parse(raw) as Partial<AiTerms>;
    if (typeof v.renews !== 'boolean' || typeof v.trial_days !== 'number') return null;
    return {
      renews: v.renews,
      renewal_quote: v.renewal_quote ?? '',
      renewal_price: v.renewal_price ?? '',
      renewal_period: v.renewal_period ?? 'unknown',
      trial_days: v.trial_days,
      trial_quote: v.trial_quote ?? '',
      intro_price: v.intro_price ?? '',
      intro_quote: v.intro_quote ?? '',
      cancel_method: v.cancel_method ?? 'unknown',
      cancel_quote: v.cancel_quote ?? '',
      fees: Array.isArray(v.fees) ? v.fees : [],
      red_flags: Array.isArray(v.red_flags) ? v.red_flags : [],
    };
  } catch {
    return null;
  }
}
