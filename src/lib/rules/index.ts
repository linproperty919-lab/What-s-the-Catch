import type { Finding, Terms } from '../types';
import { feesRule } from './fees';
import { introPriceRule } from './intro-price';
import { precheckedRule } from './prechecked';
import { renewalRule } from './renewal';
import { trialDays, trialRule } from './trial';

/** Every text rule. Add new rules here; each lives in its own file with a test. */
const RULES: ((text: string) => Finding[])[] = [trialRule, introPriceRule, renewalRule, feesRule];

/** Rules that need the page structure, not just its text. */
const DOM_RULES: ((doc: Document) => Finding[])[] = [precheckedRule];

export function runRules(text: string): Finding[] {
  return RULES.flatMap((rule) => rule(text));
}

export function runDomRules(doc: Document): Finding[] {
  return DOM_RULES.flatMap((rule) => rule(doc));
}

/** The structured facts the rules found, for scoring against fixtures. */
export function termsFromFindings(findings: Finding[]): Terms {
  return {
    trialDays: trialDays(findings),
    renews: findings.some((f) => f.id === 'auto-renewal'),
  };
}
