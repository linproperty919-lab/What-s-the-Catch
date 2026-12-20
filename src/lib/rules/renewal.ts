import type { Finding } from '../types';
import { sentenceAt } from '../text';

const PATTERNS = [
  /\bauto(?:matically)?[- ]?renew(?:s|ed|al|ing)?\b/i,
  /\brenews? (?:automatically|at|each|every|annually|monthly|yearly)\b/i,
  /\b(?:recurring|continuous) (?:billing|charges?|payments?|subscription)\b/i,
  /\b(?:until|unless) you (?:\w+ or )?cancel\b/i,
  /\bbilled (?:monthly|annually|yearly|every (?:month|year))\b/i,
  /\bbilled\b.{0,40}?\bevery (?:\d+ )?(?:week|month|year)s?\b/i,
  /\b(?:weekly|monthly|annual|yearly) (?:subscription|membership)\b/i,
  /\bcharged? (?:you )?(?:each|every) (?:month|year|week)\b/i,
  // A recurring price that starts later: "then $12.99 per month", "After, Prime is just $14.99 per month"
  /\b(?:then|after(?: that| the trial| your trial)?,?)\s[^.$\n]{0,30}?\$\s?\d+(?:\.\d{2})?\s*(?:\/|per |a )\s*(?:mo|month|week|year)\b/i,
  /\$\s?\d+(?:\.\d{2})?\s*(?:\/|per )\s*(?:mo|month|week|year)\w*\s+after (?:the |your )?(?:free )?trial\b/i,
];

/** "Doesn't automatically renew", "does not auto-renew": the opposite of a catch. */
const NEGATED = /\b(?:doesn[’']?t|does not|don[’']?t|won[’']?t|will not|never|not|no)\s*$/i;

/** Flags language saying the purchase renews and keeps charging. */
export function renewalRule(text: string): Finding[] {
  for (const re of PATTERNS) {
    const all = new RegExp(re.source, 'gi');
    for (const m of text.matchAll(all)) {
      if (NEGATED.test(text.slice(Math.max(0, m.index - 20), m.index))) continue;
      return [
        {
          id: 'auto-renewal',
          source: 'rules',
          severity: 'warn',
          title: 'Renews automatically until you cancel',
          quote: sentenceAt(text, m.index),
        },
      ];
    }
  }
  return [];
}
